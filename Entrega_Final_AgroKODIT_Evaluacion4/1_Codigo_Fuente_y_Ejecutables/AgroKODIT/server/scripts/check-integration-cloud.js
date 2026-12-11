import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { pool } from "../src/config/db.js";

const name = "agrokodit_qa_" + randomBytes(6).toString("hex") + "_test";
let created = false;
try {
  if (process.env.PG_TLS !== "true") throw Error("TLS requerido");
  await pool.query('CREATE DATABASE "' + name + '"');
  created = true;
  const uri = new URL(process.env.DATABASE_URL);
  uri.pathname = "/" + name;
  const code = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["--test", "tests/integration.test.js"], {
      stdio: "inherit",
      env: { ...process.env, DATABASE_URL: uri.toString(), NODE_ENV: "test", STORAGE_DRIVER: "local" },
    });
    child.on("error", reject);
    child.on("exit", resolve);
  });
  if (code !== 0) process.exitCode = 1;
} catch (error) {
  console.error("Prueba cloud fallida:", error.code || "Revisa la conexión y los permisos de creación de bases.");
  process.exitCode = 1;
} finally {
  if (created) {
    try {
      await pool.query('DROP DATABASE "' + name + '"');
      console.log("Base temporal de ensayo eliminada.");
    } catch {
      console.error("No se pudo retirar la base temporal:", name);
      process.exitCode = 1;
    }
  }
  await pool.end();
}
