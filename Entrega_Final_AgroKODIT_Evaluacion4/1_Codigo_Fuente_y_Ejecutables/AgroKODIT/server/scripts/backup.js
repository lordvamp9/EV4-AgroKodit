import "dotenv/config";
import { spawnSync } from "node:child_process";
import { randomUUID, createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { stored } from "../src/services/storage.js";
const [mode, arg] = process.argv.slice(2);
const dir = path.resolve(".local/backups");
const url = new URL(process.env.DATABASE_URL);
const env = {
  ...process.env,
  PGHOST: url.hostname,
  PGPORT: url.port || "5432",
  PGUSER: decodeURIComponent(url.username),
  PGPASSWORD: decodeURIComponent(url.password),
  PGDATABASE: decodeURIComponent(url.pathname.slice(1)),
  PGSSLMODE: process.env.PG_TLS === "true" ? "verify-full" : "disable",
};
if (process.env.PG_CA_FILE)
  env.PGSSLROOTCERT = path.resolve(process.env.PG_CA_FILE);
function pg(program, args) {
  let executable = program, parameters = args, processEnv = env;
  if (process.env.PG_CLIENT_DRIVER === "wsl") {
    const linuxPath = (value) => value.replace(/^([A-Za-z]):[\\/]/,
      (_, drive) => "/mnt/" + drive.toLowerCase() + "/").replaceAll("\\", "/");
    executable = "wsl.exe";
    parameters = ["-d", "Ubuntu", "--exec", program, ...args.map((a) => /^[A-Za-z]:[\\/]/.test(a) ? linuxPath(a) : a)];
    const names = ["PGHOST", "PGPORT", "PGUSER", "PGPASSWORD", "PGDATABASE", "PGSSLMODE", "PGSSLROOTCERT"];
    processEnv = { ...env, PGSSLROOTCERT: env.PGSSLROOTCERT ? linuxPath(env.PGSSLROOTCERT) : "",
      WSLENV: [...(env.WSLENV || "").split(":").filter((item) => item && !names.includes(item.split("/")[0])), ...names].join(":") };
  }
  const p = spawnSync(executable, parameters, {
    env: processEnv,
    windowsHide: true,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  if (p.error || p.status !== 0) {
    let detail = String(p.error?.code || p.stderr || p.status);
    for (const secret of [env.PGPASSWORD, process.env.DATABASE_URL])
      if (secret) detail = detail.replaceAll(secret, "[credencial]");
    throw Error(
      program + " falló. " + detail,
    );
  }
  return p.stdout.trim();
}
await mkdir(dir, { recursive: true });
if (mode === "dump") {
  const name = "agrokodit-" + randomUUID() + ".dump",
    dest = path.join(dir, name);
  pg("pg_dump", ["--format=custom", "--no-owner", "--no-acl", "--file", dest]);
  const bytes = await readFile(dest),
    hash = createHash("sha256").update(bytes).digest("hex");
  await writeFile(dest + ".sha256", hash + "\n", { flag: "wx" });
  if (arg === "--b2") {
    if (process.env.STORAGE_DRIVER !== "b2")
      throw Error("Configura B2 antes de subir respaldos.");
    await stored("PUT", "respaldos/" + name, bytes);
    await stored("PUT", "respaldos/" + name + ".sha256", hash, "text/plain");
  }
  console.log(dest);
} else if (mode === "fetch") {
  if (
    process.env.STORAGE_DRIVER !== "b2" ||
    !/^agrokodit-[a-f0-9-]+\.dump$/.test(arg)
  )
    throw Error("Indica el nombre del respaldo B2.");
  const bytes = await stored("GET", "respaldos/" + arg),
    hash = (await stored("GET", "respaldos/" + arg + ".sha256"))
      .toString()
      .trim();
  if (createHash("sha256").update(bytes).digest("hex") !== hash)
    throw Error("Integridad no verificada.");
  await writeFile(path.join(dir, arg), bytes, { flag: "wx" });
  await writeFile(path.join(dir, arg) + ".sha256", hash, { flag: "wx" });
  console.log(path.join(dir, arg));
} else if (mode === "restore") {
  if (!env.PGDATABASE.endsWith("_restore") || !arg)
    throw Error(
      "Usa una base de ensayo vacía con nombre terminado en _restore.",
    );
  const dest = path.resolve(arg),
    hash = (await readFile(dest + ".sha256", "utf8")).trim();
  if (
    createHash("sha256")
      .update(await readFile(dest))
      .digest("hex") !== hash
  )
    throw Error("El respaldo no coincide con su checksum.");
  if (
    pg("psql", [
      "-Atc",
      "select count(*) from pg_tables where schemaname not in ('pg_catalog','information_schema')",
    ]) !== "0"
  )
    throw Error("La base de ensayo debe estar vacía.");
  pg("pg_restore", [
    "--single-transaction",
    "--exit-on-error",
    "--no-owner",
    "--no-acl",
    "--dbname",
    env.PGDATABASE,
    dest,
  ]);
  console.log(
    pg("psql", [
      "-Atc",
      "select count(*) || ' pesajes, ' || count(distinct folio) || ' folios' from cosecha",
    ]),
  );
} else
  throw Error("Uso: backup.js dump [--b2] | fetch NOMBRE | restore ARCHIVO");
