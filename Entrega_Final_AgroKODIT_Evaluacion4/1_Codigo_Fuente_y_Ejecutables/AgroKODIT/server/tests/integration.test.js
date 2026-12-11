import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { randomUUID, randomBytes } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import bcrypt from "bcrypt";
import { pool } from "../src/config/db.js";
import { app } from "../src/app.js";
import { insert } from "../src/models/repository.js";
import { normalizeRut } from "../src/services/domain.js";
const demoPass = randomBytes(18).toString("base64");
test("Ciclo de campo por API, persistencia, permisos y reportes", async (t) => {
  assert.equal(process.env.NODE_ENV, "test");
  assert.match(new URL(process.env.DATABASE_URL).pathname, /_test$/);
  const schema = "qa_" + randomBytes(6).toString("hex");
  const name =
    process.platform === "win32"
      ? "\\\\.\\pipe\\agrokodit-" + randomUUID()
      : "./.local-qa-" + randomUUID() + ".sock";
  const server = http.createServer(app);
  await pool.query("CREATE SCHEMA " + schema);
  try {
    // Cada conexión nueva hereda el esquema aislado mediante opciones de arranque.
    pool.options.options =
      "-c timezone=America/Santiago -c search_path=" + schema;
    await pool.query("SET search_path TO " + schema);
    const dir = new URL("../migrations/", import.meta.url);
    for (const f of (await readdir(dir))
      .filter((x) => x.endsWith(".sql"))
      .sort())
      await pool.query(await readFile(new URL(f, dir), "utf8"));
    const u = await insert(pool, "usuario", {
      nombre: "Admin QA",
      rut: "11111111-1",
      correo: "admin@qa.test",
      hash: await bcrypt.hash(demoPass, 10),
      rol: "Administrador",
    });
    await new Promise((y, n) => {
      server.once("error", n);
      server.listen(name, y);
    });
    const transport = new http.Agent({ keepAlive: true, maxSockets: 10 });
    const req = async (method, path, token, body) => {
      for (let attempt = 0; ; attempt++) {
        try {
          return await send(method, path, token, body);
        } catch (e) {
          if (!["ENOENT", "EBUSY"].includes(e.code) || attempt >= 15) throw e;
          await new Promise((r) => setTimeout(r, 10 + attempt * 5));
        }
      }
    };
    const send = (method, path, token, body) =>
      new Promise((y, n) => {
        const r = http.request(
          {
            agent: transport,
            socketPath: name,
            path: "/api" + path,
            method,
            headers: {
              "Content-Type": "application/json",
              "Content-Length": body
                ? Buffer.byteLength(JSON.stringify(body))
                : 0,
              ...(token ? { Authorization: "Bearer " + token } : {}),
            },
          },
          (res) => {
            let raw = "";
            res.setEncoding("utf8");
            res.on("data", (x) => (raw += x));
            res.on("end", () => {
              let data;
              try {
                data = JSON.parse(raw);
              } catch {
                data = raw;
              }
              y({ status: res.statusCode, data });
            });
          },
        );
        r.on("error", n);
        r.end(body ? JSON.stringify(body) : undefined);
      });
    async function call(method, path, token, body, status = 201) {
      const r = await req(method, path, token, body);
      assert.equal(
        r.status,
        status,
        path + " " + JSON.stringify(r.data).slice(0, 200),
      );
      return r.data;
    }
    const login = async (correo) =>
      (await call("POST", "/login", null, { correo, password: demoPass }, 200))
        .token;
    const admin = await login(u.correo),
      post = (path, p, status) => call("POST", path, admin, p, status);
    let head,
      worker,
      other,
      team,
      day,
      plan,
      weight,
      otherTeam,
      people = [],
      plot,
      season,
      pair;
    const today = (await pool.query("SELECT CURRENT_DATE AS d")).rows[0].d;
    await t.test(
      "RF1–RF7 · administrador, relaciones y conflictos concurrentes",
      async () => {
        await call("GET", "/panel", null, null, 401);
        for (let i = 2; i <= 8; i++) {
          let body = String(12000000 + i),
            rut = [..."0123456789K"]
              .map((v) => body + "-" + v)
              .find(normalizeRut);
          const p = {
            nombre: "Persona " + i,
            rut,
            correo: "p" + i + "@qa.test",
            password: demoPass,
            rol: [2, 7].includes(i) ? "Jefe" : "Trabajador",
          };
          const r = await post("/usuarios", p);
          people.push(r);
          if (i === 2) {
            await post("/usuarios", { ...p, correo: "qa" }, 400);
            await post("/usuarios", { ...p, correo: "otro@qa.test" }, 409);
          }
        }
        head = await login(people[0].correo);
        worker = await login(people[1].correo);
        other = await login(people[5].correo);
        await call("POST", "/colleras", head, {}, 403);
        await call("POST", "/asistencias", worker, {}, 403);
        await post("/asistencias", {}, 403);
        const p = await post("/predio", {
            nombre: "Predio QA",
            ubicacion: "Rauco",
          }),
          h = await post("/huerto", { nombre: "Huerto QA", predio: p.id }),
          crop = await post("/cultivo", { nombre: "Nogal" }),
          v = await post("/variedad", { nombre: "Chandler", cultivo: crop.id });
        const q = { nombre: "Norte", variedad: v.id, hectareas: 4.5 };
        await post("/cuartel", { ...q, huerto: 9999 }, 409);
        plot = await post("/cuartel", { ...q, huerto: h.id });
        season = await post("/temporada", {
          nombre: "QA",
          inicio: today,
          fin: today,
        });
        team = await post("/cuadrillas", {
          nombre: "Valle QA",
          jefe: people[0].id,
        });
        otherTeam = await post("/cuadrillas", {
          nombre: "Otro equipo",
          jefe: people[5].id,
        });
        await call("GET", "/panel?cuadrilla=" + team.id, other, null, 403);
        await post("/cuadrillas/" + team.id + "/activar", {}, 409);
        const b = {
          cuadrilla: team.id,
          nombre: "Pareja QA",
          trabajadores: people.slice(1, 3).map((w) => w.id),
        };
        await post("/colleras", { ...b, trabajadores: [people[1].id] }, 400);
        await post("/colleras", { ...b, trabajadores: [1, 2, 3] }, 400);
        const raced = await Promise.all(
          ["Uno", "Dos"].map((nombre) =>
            req("POST", "/colleras", admin, { ...b, nombre }),
          ),
        );
        assert.deepEqual(raced.map((x) => x.status).sort(), [201, 409]);
        pair = raced.find((x) => x.status === 201).data;
        await post("/colleras", {
          ...b,
          nombre: "Tres",
          trabajadores: people.slice(3, 5).map((w) => w.id),
        });
        await post("/cuadrillas/" + team.id + "/activar", {});
        const schedule = {
          cuadrilla: team.id,
          fecha: today,
          temporada: season.id,
          meta: 1000,
          labor: 4,
          cuartel: plot.id,
          inicio: "07:30",
          fin: "17:00",
          entrada_prevista: "07:30",
          horas_previstas: 8,
        };
        day = await post("/asignaciones", schedule);
        await post("/asignaciones", schedule, 409);
        await call("POST", "/asignaciones", other, schedule, 403);
        const extra = { ...schedule, inicio: "17:00", fin: "18:00", collera: pair.id };
        await post("/asignaciones", extra);
        const before = await call("GET", "/panel", admin, null, 200);
        const pending = before.asignaciones.find((a) => a.inicio.startsWith("17:00"));
        await call("POST", `/asignaciones/${pending.id}/cancelar`, other, { motivo: "Cambio de sector" }, 403);
        await post(`/asignaciones/${pending.id}/cancelar`, { motivo: "Cambio de sector" });
        await post("/asignaciones", extra);
        const after = await call("GET", "/panel", admin, null, 200);
        const replacement = after.asignaciones.find((a) => a.inicio.startsWith("17:00"));
        assert.notEqual(replacement.id, pending.id);
        await post(`/asignaciones/${replacement.id}/cancelar`, { motivo: "Ensayo de replanificación" });
      },
    );
    let plan2, key;
    await t.test(
      "RF8–RF12 · asistencia, firma, faenas, kilos, folios y reintentos",
      async () => {
        const hs = await call("GET", "/panel", head, null, 200);
        plan = hs.asignaciones.find((x) => x.collera === pair.id);
        plan2 = hs.asignaciones.find((x) => x.id !== plan.id);
        await call(
          "POST",
          "/jornadas/" + day.id + "/cerrar",
          head,
          { confirmar: true },
          409,
        );
        for (const w of people.slice(1, 5)) {
          const a = {
            jornada: day.id,
            trabajador: w.id,
            entrada: "07:30",
            salida: "17:00",
          };
          const r = await call("POST", "/asistencias", head, a);
          assert.equal(r.horas, 9.5);
          await call("POST", "/asistencias", head, a, 409);
        }
        await call("POST", "/jornadas/" + day.id + "/firmar", head, {
          confirmar: true,
        });
        for (const a of [plan, plan2])
          await call("POST", "/faenas", head, {
            asignacion: a.id,
            inicio: "07:30",
            fin: "17:00",
          });
        await call("POST", "/incidencias", head, {
          asignacion: plan.id,
          tipo: "Observación",
          detalle: "Inspección visual.",
        });
        await call("POST", `/asignaciones/${plan.id}/cancelar`, admin, { motivo: "No debe eliminar historial" }, 409);
        key = {
          asignacion: plan.id,
          operacion: randomUUID(),
          bruto: 420,
          merma: 4.5,
          calidad: "Clase A",
          aporte1: 200,
          aporte2: 215.5,
        };
        for (const [bruto, merma] of [
          [0, 0],
          [-4, 0],
          [4, -1],
          [4, 5],
        ])
          await call("POST", "/cosechas", head, { ...key, bruto, merma }, 400);
        const start = performance.now();
        weight = await call("POST", "/cosechas", head, key);
        t.diagnostic(
          "Registro de pesaje " + Math.round(performance.now() - start) + " ms",
        );
        assert.equal(weight.neto, 415.5);
        assert.equal(weight.jefe, people[0].id);
        assert.match(weight.folio, /^REC-/);
        assert.equal(
          (await call("POST", "/cosechas", head, key)).id,
          weight.id,
        );
        await call(
          "POST",
          "/cosechas",
          head,
          { ...key, bruto: 421, aporte2: 216.5 },
          409,
        );
        const correction = await call("POST", "/cosechas", head, {
          ...key,
          operacion: randomUUID(),
        });
        assert.notEqual(correction.folio, weight.folio);
        await call("POST", "/cosechas/" + correction.id + "/anular", head, {
          motivo: "Doble lectura de prueba",
        });
        await call("POST", "/cosechas", head, {
          asignacion: plan2.id,
          operacion: randomUUID(),
          bruto: 100,
          merma: 0,
          calidad: "Clase B",
        });
        await call("PUT", "/cosechas/" + weight.id, head, {}, 423);
        await call("DELETE", "/cosechas/" + weight.id, head, {}, 423);
        await assert.rejects(
          pool.query("UPDATE cosecha SET bruto=bruto WHERE id=$1", [weight.id]),
          (e) => e.code === "55000",
        );
        await assert.rejects(
          pool.query("DELETE FROM cosecha WHERE id=$1", [weight.id]),
          (e) => e.code === "55000",
        );
      },
    );
    await t.test(
      "RF13–RF22 · privacidad, rendimiento, cierre y exportación",
      async () => {
        const personal = await call("GET", "/panel", worker, null, 200);
        assert(
          personal.asistencias.length === 1 &&
            personal.asistencias[0].trabajador === people[1].id,
        );
        assert(!personal.usuarios);
        assert(
          personal.pesajes.every(
            (w) =>
              w.collera === pair.id && w.personal === 200 && !("aporte2" in w),
          ),
        );
        assert.equal(
          (
            await call(
              "GET",
              "/panel?desde=2000-01-01&hasta=2000-01-01",
              worker,
              null,
              200,
            )
          ).pesajes.length,
          0,
        );
        assert.equal(
          (await call("GET", "/panel", other, null, 200)).pesajes.length,
          0,
        );
        await call("GET", "/reportes/predio", worker, null, 403);
        const times = await Promise.all(
          Array.from({ length: 10 }, async () => {
            const a = performance.now();
            const panel = await call("GET", "/panel", head, null, 200);
            assert.equal(
              panel.pesajes
                .filter((w) => !w.anulado)
                .reduce((v, w) => v + w.neto, 0),
              515.5,
            );
            return Math.round(performance.now() - a);
          }),
        );
        t.diagnostic("10 consultas concurrentes (ms): " + times.join(", "));
        await call("POST", "/jornadas/" + day.id + "/cerrar", head, {
          confirmar: true,
        });
        await call(
          "POST",
          "/incidencias",
          head,
          { asignacion: plan.id, tipo: "Incidencia", detalle: "Tardía" },
          423,
        );
        await call(
          "POST",
          "/cosechas",
          head,
          { ...key, operacion: randomUUID() },
          423,
        );
        for (const tipo of [
          "predio",
          "huerto",
          "cuartel",
          "cuadrilla",
          "collera",
          "trabajador",
          "asistencia",
          "calidad",
          "trazabilidad",
          "auditoria",
        ])
          assert(
            (await call("GET", "/reportes/" + tipo, admin, null, 200)).length,
          );
        const audit = await call("GET", "/reportes/auditoria", admin, null, 200);
        assert.ok(audit[0].actor && audit[0].accion);
        assert.deepEqual(await call("GET", "/reportes/auditoria?desde=1900-01-01&hasta=1900-01-02", admin, null, 200), []);
        await call("GET", "/reportes/auditoria", head, null, 403);
        const territory = await call(
          "GET",
          "/reportes/predio",
          admin,
          null,
          200,
        );
        assert.equal(territory[0].neto, 515.5);
        assert.match(
          await call("GET", "/reportes/predio?formato=csv", admin, null, 200),
          /515.5/,
        );
        assert.match(
          await call(
            "GET",
            "/cosechas/" + weight.id + "/comprobante",
            head,
            null,
            200,
          ),
          /<svg/,
        );
        await call(
          "GET",
          "/cosechas/" + weight.id + "/comprobante",
          other,
          null,
          403,
        );
        const spare = people[6],
          spareToken = await login(spare.correo);
        await call(
          "PUT",
          "/usuarios/" + spare.id,
          admin,
          {
            nombre: spare.nombre,
            rut: spare.rut,
            correo: spare.correo,
            rol: spare.rol,
            activo: false,
          },
          200,
        );
        await call("GET", "/panel", spareToken, null, 401);
      },
    );
  } finally {
    if (server.listening) await new Promise((r) => server.close(r));
    await pool.query("DROP SCHEMA " + schema + " CASCADE");
    await pool.end();
  }
});
