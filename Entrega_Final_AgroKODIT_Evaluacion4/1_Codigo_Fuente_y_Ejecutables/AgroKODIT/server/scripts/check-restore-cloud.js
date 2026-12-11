import { pool } from "../src/config/db.js";
import pg from "pg";
import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";

const name = "agrokodit_qa_" + randomBytes(6).toString("hex") + "_restore";
let created = false,
  restored;
const run = (args, env = process.env) => {
  const p = spawnSync(process.execPath, args, {
    env,
    encoding: "utf8",
    windowsHide: true,
  });
  if (p.error || p.status !== 0) {
    let diagnostic = String(p.stderr || p.error?.code || p.status);
    const current = new URL(process.env.DATABASE_URL);
    for (const secret of [
      process.env.DATABASE_URL,
      current.password,
      decodeURIComponent(current.password),
    ])
      if (secret) diagnostic = diagnostic.replaceAll(secret, "[credencial]");
    diagnostic = diagnostic.replace(
      /postgres(?:ql)?:\/\/[^\s]+/gi,
      "[conexion]",
    );
    console.error(diagnostic.slice(0, 1500));
    throw Error(
      "Falló herramienta de respaldo/restauración. Revisa permisos y clientes nativos.",
    );
  }
  return p.stdout.trim();
};
async function fingerprints(connection) {
  const { rows } = await connection.query(
    "SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename",
  );
  const result = {};
  for (const { tablename } of rows) {
    if (!/^[a-z_]+$/.test(tablename)) throw Error("Tabla no prevista");
    const { rows: values } = await connection.query(`SELECT count(*)::int AS n,
      md5(coalesce(string_agg(row_to_json(t)::text, E'\\n' ORDER BY row_to_json(t)::text),'')) AS huella FROM public."${tablename}" t`);
    result[tablename] = values[0];
  }
  return result;
}
try {
  const before = await fingerprints(pool);
  const file = run(["scripts/backup.js", "dump"]);
  await pool.query('CREATE DATABASE "' + name + '"');
  created = true;
  const uri = new URL(process.env.DATABASE_URL);
  uri.pathname = "/" + name;
  console.log(
    run(["scripts/backup.js", "restore", file], {
      ...process.env,
      DATABASE_URL: uri.toString(),
    }),
  );
  restored = new pg.Pool({ ...pool.options, connectionString: uri.toString() });
  const after = await fingerprints(restored);
  if (JSON.stringify(before) !== JSON.stringify(after))
    throw Error("El contenido restaurado no coincide con el origen");
  console.log(
    "Respaldo SHA256 y restauración nativa aprobados. Tablas comparadas:",
    Object.keys(before).length,
  );
} catch (error) {
  console.error(
    error.message.startsWith("Falló") ||
      error.message.startsWith("El contenido")
      ? error.message
      : "Prueba de restauración fallida. Código: " +
          (error.code || "configuración"),
  );
  process.exitCode = 1;
} finally {
  if (restored) await restored.end();
  if (created) {
    await pool.query('DROP DATABASE "' + name + '"');
    console.log("Base temporal de restauración eliminada.");
  }
  await pool.end();
}
