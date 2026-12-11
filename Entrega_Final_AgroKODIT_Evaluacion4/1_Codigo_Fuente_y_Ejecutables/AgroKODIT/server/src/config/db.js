import "dotenv/config";
import pg from "pg";
import { readFileSync } from "node:fs";
pg.types.setTypeParser(1082, (value) => value);
pg.types.setTypeParser(1700, Number);
const url = process.env.DATABASE_URL;
if (!url) throw Error("Configura DATABASE_URL en server/.env.");
const tls = process.env.PG_TLS === "true";
if (process.env.NODE_ENV === "production" && !tls)
  throw Error("Producción requiere PG_TLS=true.");
if ([...new URL(url).searchParams.keys()].some((k) => k.startsWith("ssl")))
  throw Error("Configura TLS solo mediante PG_TLS y PG_CA_FILE.");
const ca = process.env.PG_CA_CERT_BASE64
  ? Buffer.from(process.env.PG_CA_CERT_BASE64, "base64").toString("utf8")
  : process.env.PG_CA_CERT
    ? process.env.PG_CA_CERT.replace(/\\n/g, "\n")
    : process.env.PG_CA_FILE
      ? readFileSync(process.env.PG_CA_FILE, "utf8")
      : undefined;
export const pool = new pg.Pool({
  connectionString: url,
  max: Number(process.env.PG_POOL_MAX || (process.env.VERCEL ? 3 : 10)),
  idleTimeoutMillis: process.env.VERCEL ? 10000 : 30000,
  connectionTimeoutMillis: process.env.VERCEL ? 10000 : 5000,
  options: "-c timezone=America/Santiago",
  ssl: tls
    ? {
        rejectUnauthorized: true,
        ...(ca ? { ca } : {}),
      }
    : false,
});
export async function transaction(fn) {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const result = await fn(c);
    await c.query("COMMIT");
    return result;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
