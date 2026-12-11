import express from "express";
import bcrypt from "bcrypt";
import { randomUUID } from "node:crypto";
import { pool, transaction } from "../config/db.js";
import { repo, insert } from "../models/repository.js";
import { workspace } from "../models/views.js";
import { permissions, ensure } from "../services/domain.js";
import { run } from "../services/operations.js";
import { report, reportTypes, csv } from "../services/reports.js";
import { receipt } from "../services/receipt.js";
import { stored } from "../services/storage.js";
import { schemas, validate, id, catalog } from "../validators/input.js";
import { auth, allowed, route, tokenFor } from "../middlewares/security.js";
export const api = express.Router();
const A = "Administrador",
  J = "Jefe";
const attempts = new Map();
const tidy = setInterval(() => {
  for (const [k, v] of attempts) if (v.end < Date.now()) attempts.delete(k);
}, 60000);
tidy.unref();
api.post(
  "/login",
  route(async (req, res) => {
    const p = validate(schemas.login, req.body),
      key = req.ip;
    const bucket = attempts.get(key) || { end: Date.now() + 60000, n: 0 };
    if (bucket.end < Date.now()) {
      bucket.end = Date.now() + 60000;
      bucket.n = 0;
    }
    attempts.set(key, bucket);
    ensure(++bucket.n <= 45, "Demasiados intentos. Espera un minuto.", 429);
    const u = await repo.email(pool, p.correo);
    ensure(
      u?.activo && (await bcrypt.compare(p.password, u.hash)),
      "Correo o contraseña incorrectos.",
      401,
    );
    res.json({
      token: tokenFor(u),
      user: { id: u.id, nombre: u.nombre, rol: u.rol },
    });
  }),
);
api.use(auth);
const filters = (q) => {
  const f = validate(schemas.filtros, q);
  ensure(
    !f.desde || !f.hasta || f.desde <= f.hasta,
    "Revisa el rango de fechas.",
    400,
  );
  return f;
};
api.get(
  "/panel",
  route(async (req, res) => {
    const f = filters(req.query);
    const state = await workspace(pool, req.user, f);
    if (f.cuadrilla)
      ensure(
        state.cuadrillas.some((t) => t.id === f.cuadrilla),
        "Cuadrilla fuera de alcance.",
        403,
      );
    res.json({
      ...state,
      permisos: req.user.rol === A ? permissions : permissions[req.user.rol],
    });
  }),
);
const writes = [
  ...Object.keys(catalog).flatMap((k) => [
    ["post", "/" + k, k, [A]],
    ["put", "/" + k + "/:id", k, [A]],
  ]),
  ["post", "/usuarios", "usuario", [A]],
  ["put", "/usuarios/:id", "editarUsuario", [A]],
  ["post", "/cuadrillas", "cuadrilla", [A]],
  ["put", "/cuadrillas/:id/jefe", "jefatura", [A]],
  ["post", "/cuadrillas/:id/activar", "activar", [A]],
  ["post", "/cuadrillas/:id/archivar", "archivar", [A]],
  ["post", "/colleras", "collera", [A]],
  ["post", "/asignaciones", "plan", [A, J]],
  ["post", "/asignaciones/:id/cancelar", "cancelarPlan", [A, J]],
  ["post", "/asistencias", "asistencia", [J]],
  ["put", "/asistencias/:id/salida", "salida", [J]],
  ["post", "/jornadas/:id/firmar", "firmar", [J]],
  ["post", "/jornadas/:id/cerrar", "cierre", [J]],
  ["post", "/faenas", "faena", [J]],
  ["post", "/cosechas", "cosecha", [J]],
  ["post", "/cosechas/:id/anular", "anular", [J]],
  ["post", "/incidencias", "incidencia", [J]],
];
for (const [method, path, action, roles] of writes)
  api[method](
    path,
    allowed(...roles),
    route(async (req, res) => {
      const key = req.params.id ? validate({ id }, req.params).id : undefined;
      const p = validate(
        schemas[action] ||
          (["firmar", "cierre"].includes(action) ? schemas.confirmar : {}),
        req.body || {},
      );
      const result = await transaction((c) => run(c, req.user, action, p, key));
      res.status(method === "post" ? 201 : 200).json(result);
    }),
  );
api.all(
  "/cosechas/:id",
  allowed(J),
  route(async (req, res) => {
    const key = validate({ id }, req.params).id;
    const w = await repo.byId(pool, "cosecha", key);
    ensure(w, "Pesaje inexistente.", 404);
    ensure(w.jefe === req.user.id, "Pesaje fuera de alcance.", 403);
    res.status(423).json({ error: "El pesaje confirmado es inmutable." });
  }),
);
api.get(
  "/cosechas/:id/comprobante",
  allowed(A, J),
  route(async (req, res) => {
    const key = validate({ id }, req.params).id,
      w = await repo.byId(pool, "cosecha", key);
    ensure(w, "Pesaje inexistente.", 404);
    ensure(
      req.user.rol === A || w.jefe === req.user.id,
      "Pesaje fuera de alcance.",
      403,
    );
    const file = "comprobantes/" + w.folio + ".html";
    const html = await transaction(async (c) => {
      await repo.lock(c);
      if (await repo.file(c, file)) return stored("GET", file);
      const doc = receipt(w);
      await stored("PUT", file, doc, "text/html");
      await insert(c, "archivo", {
        clave: file,
        tipo: "comprobante",
        usuario: req.user.id,
        cosecha: w.id,
      });
      return doc;
    });
    res
      .set(
        "Content-Security-Policy",
        "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      )
      .type("html")
      .send(html);
  }),
);
api.get(
  "/reportes/:tipo",
  allowed(A),
  route(async (req, res) => {
    ensure(reportTypes.includes(req.params.tipo), "Informe inexistente.", 404);
    const { formato, ...q } = req.query;
    ensure(!formato || formato === "csv", "Formato inválido.", 400);
    const rows = await report(pool, req.user, req.params.tipo, filters(q));
    if (!formato) return res.json(rows);
    const content = csv(rows),
      key = "reportes/" + randomUUID() + ".csv";
    await stored("PUT", key, content, "text/csv");
    await transaction(async (c) => {
      const f = await insert(c, "archivo", {
        clave: key,
        tipo: "reporte",
        usuario: req.user.id,
      });
      await repo.audit(c, req.user.id, "exportar " + req.params.tipo, f.id);
    });
    res
      .attachment("agrokodit-" + req.params.tipo + ".csv")
      .type("text/csv")
      .send(content);
  }),
);
