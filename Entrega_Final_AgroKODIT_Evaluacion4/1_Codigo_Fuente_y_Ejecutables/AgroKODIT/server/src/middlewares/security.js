import jwt from "jsonwebtoken";
import { pool } from "../config/db.js";
import { repo } from "../models/repository.js";
import { ensure, Problem } from "../services/domain.js";
const secret = process.env.JWT_SECRET;
if (!secret || Buffer.byteLength(secret) < 32)
  throw Error("Configura JWT_SECRET de al menos 32 bytes.");
export const tokenFor = (u) =>
  jwt.sign({ v: u.version }, secret, {
    algorithm: "HS256",
    expiresIn: "8h",
    subject: String(u.id),
    issuer: "AgroKODIT",
  });
export const route = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
export const auth = route(async (req, res, next) => {
  let payload;
  try {
    payload = jwt.verify(
      (req.get("authorization") || "").replace(/^Bearer /, ""),
      secret,
      { algorithms: ["HS256"], issuer: "AgroKODIT" },
    );
  } catch {
    throw new Problem(401, "Inicia sesión nuevamente.");
  }
  const user = await repo.account(pool, Number(payload.sub));
  ensure(
    user?.activo && user.version === payload.v,
    "La sesión ya no está vigente.",
    401,
  );
  req.user = user;
  next();
});
export const allowed =
  (...roles) =>
  (req, res, next) =>
    roles.includes(req.user.rol)
      ? next()
      : next(new Problem(403, "Tu rol no tiene permiso para esta operación."));
export function errors(err, req, res, next) {
  const known = {
    23505: [409, "El dato ya existe o la persona ya pertenece a una collera."],
    23503: [409, "La relación seleccionada no existe o está en uso."],
    23514: [400, "El registro incumple una regla de integridad."],
    55000: [423, "Este registro es inmutable."],
    22003: [400, "Valor fuera del rango admitido."],
    "22P02": [400, "Formato inválido."],
    ECONNREFUSED: [503, "PostgreSQL no está disponible."],
  };
  const [status, message] =
    err instanceof Problem
      ? [err.status, err.message]
      : known[err.code] || [
          err.status === 400 ? 400 : 500,
          err.status === 400
            ? "Solicitud inválida."
            : "No se pudo completar la operación.",
        ];
  if (status === 500)
    console.error("Error interno", err.code || err.name, req.path);
  res.status(status).json({ error: message });
}
