import { readdir, readFile } from "node:fs/promises";
import { pool, transaction } from "../src/config/db.js";
const dir = new URL("../migrations/", import.meta.url);
try {
  await transaction(async (c) => {
    await c.query("SELECT pg_advisory_xact_lock(821422)");
    await c.query(
      "CREATE TABLE IF NOT EXISTS migracion(nombre text PRIMARY KEY, aplicada timestamptz DEFAULT now())",
    );
    for (const f of (await readdir(dir))
      .filter((x) => x.endsWith(".sql"))
      .sort()) {
      if (
        (await c.query("SELECT 1 FROM migracion WHERE nombre=$1", [f])).rowCount
      )
        continue;
      await c.query(await readFile(new URL(f, dir), "utf8"));
      await c.query("INSERT INTO migracion(nombre) VALUES($1)", [f]);
      console.log("Aplicada", f);
    }
  });
} finally {
  await pool.end();
}
