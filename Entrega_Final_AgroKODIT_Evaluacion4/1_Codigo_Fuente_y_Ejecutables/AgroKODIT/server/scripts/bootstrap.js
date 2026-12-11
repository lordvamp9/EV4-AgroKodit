import bcrypt from "bcrypt";
import { pool, transaction } from "../src/config/db.js";
import { insert, repo } from "../src/models/repository.js";
import { run } from "../src/services/operations.js";
import { validate, schemas } from "../src/validators/input.js";
import { ensure } from "../src/services/domain.js";
const demo = process.argv[2] === "demo";
const pass = process.env[demo ? "DEMO_PASSWORD" : "ADMIN_PASSWORD"];
ensure(pass, "Define la contraseña de inicialización en el entorno.", 400);
if (demo)
  ensure(
    process.env.NODE_ENV === "development" &&
      (["127.0.0.1", "localhost", "[::1]"].includes(
        new URL(process.env.DATABASE_URL).hostname,
      ) || (process.env.AGRO_DEMO_CLOUD === "true" && process.env.PG_TLS === "true" &&
        new URL(process.env.DATABASE_URL).hostname.endsWith(".aivencloud.com"))),
    "La demo requiere desarrollo y base local, o activación explícita de demo Aiven con TLS.",
  );
try {
  await transaction(async (c) => {
    await repo.lock(c);
    ensure(
      !(await c.query("SELECT 1 FROM usuario LIMIT 1")).rowCount,
      "La inicialización requiere una base migrada sin usuarios.",
    );
    const person = validate(schemas.usuario, {
      nombre: demo ? "Administración Demo" : process.env.ADMIN_NAME,
      correo: demo ? "admin@agrokodit.test" : process.env.ADMIN_EMAIL,
      rut: demo ? "11111111-1" : process.env.ADMIN_RUT,
      rol: "Administrador",
      password: pass,
    });
    const { password, ...fields } = person;
    const admin = await insert(c, "usuario", {
      ...fields,
      hash: await bcrypt.hash(password, 10),
    });
    await repo.audit(c, admin.id, "crear primer administrador", admin.id);
    if (!demo) return;
    const members = [];
    for (let i = 2; i <= 6; i++) {
      const jefe = i === 2;
      const r = await run(
        c,
        admin,
        "usuario",
        validate(schemas.usuario, {
          nombre: jefe
            ? "Elena Soto"
            : ["Paula Reyes", "Matías Rojas", "Ana Molina", "Diego Vidal"][
                i - 3
              ],
          correo: (jefe ? "jefe" : "trabajador" + (i - 2)) + "@agrokodit.test",
          rut: String(i).repeat(8) + "-" + i,
          rol: jefe ? "Jefe" : "Trabajador",
          password: pass,
        }),
      );
      members.push(r);
    }
    const g = await run(c, admin, "cuadrilla", {
      nombre: "Los Robles · Demo",
      jefe: members[0].id,
    });
    for (let i = 0; i < 2; i++)
      await run(c, admin, "collera", {
        nombre: ["Cordillera", "Valle"][i],
        cuadrilla: g.id,
        trabajadores: [members[1 + 2 * i].id, members[2 + 2 * i].id],
      });
    await run(c, admin, "activar", {}, g.id);
    const pred = await run(c, admin, "predio", {
      nombre: "Santa Elena · Demo",
      ubicacion: "Curicó, Maule",
    });
    const h = await run(c, admin, "huerto", {
        nombre: "Los Nogales",
        predio: pred.id,
      }),
      crop = await run(c, admin, "cultivo", { nombre: "Nogal" });
    const v = await run(c, admin, "variedad", {
      nombre: "Chandler",
      cultivo: crop.id,
    });
    const q = await run(c, admin, "cuartel", {
      nombre: "Cuartel Norte",
      huerto: h.id,
      variedad: v.id,
      hectareas: 4.5,
    });
    const today = await repo.today(c),
      yr = today.slice(0, 4);
    const season = await run(c, admin, "temporada", {
      nombre: "Temporada " + yr,
      inicio: yr + "-01-01",
      fin: yr + "-12-31",
    });
    await run(c, admin, "plan", {
      cuadrilla: g.id,
      temporada: season.id,
      fecha: today,
      cuartel: q.id,
      labor: 4,
      inicio: "07:30",
      fin: "17:00",
      entrada_prevista: "07:30",
      horas_previstas: 9.5,
      meta: 2000,
    });
  });
  console.log(demo ? "Datos de demostración creados." : "Administrador creado.");
} finally {
  await pool.end();
}
