import { pool } from "../src/config/db.js";

try {
  const address = new URL(process.env.DATABASE_URL);
  if (process.env.PG_TLS !== "true" || !process.env.PG_CA_FILE)
    throw new Error("Configura PG_TLS=true y PG_CA_FILE antes de probar Aiven.");
  if (["localhost", "127.0.0.1", "::1"].includes(address.hostname))
    throw new Error("DATABASE_URL todavía apunta a una base local.");
  const start = Date.now();
  const { rows } = await pool.query(`SELECT current_database() AS base,
    current_setting('server_version') AS version,
    (SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()) AS tls`);
  if (!rows[0].tls) throw new Error("La conexión no está cifrada.");
  console.log("Conexión PostgreSQL cloud y certificado verificados.");
  console.log(JSON.stringify({ version: rows[0].version, tls: true, ms: Date.now() - start }));
} catch (error) {
  // Los errores del driver pueden incluir datos de conexión; no imprimirlos completos.
  console.error("Comprobación fallida.", error.code || "Revisa configuración, certificado y conectividad.");
  process.exitCode = 1;
} finally {
  await pool.end();
}
