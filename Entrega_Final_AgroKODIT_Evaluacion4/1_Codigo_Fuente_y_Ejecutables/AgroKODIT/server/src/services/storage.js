import "dotenv/config";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import aws4 from "aws4";
import { Problem, ensure } from "./domain.js";
export async function stored(
  method,
  key,
  body,
  mime = "application/octet-stream",
) {
  ensure(
    /^[a-z0-9_-]+\/[a-zA-Z0-9_.-]+$/.test(key),
    "Clave de archivo inválida.",
    400,
  );
  const driver = process.env.STORAGE_DRIVER;
  if (driver === "local" && process.env.NODE_ENV !== "production") {
    const dest = path.resolve(".local/files", key);
    if (method === "GET") return readFile(dest);
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, body);
    return;
  }
  ensure(
    driver === "b2",
    "Configura almacenamiento B2 o local para desarrollo.",
    503,
  );
  const {
    B2_REGION: r,
    B2_BUCKET: b,
    B2_KEY_ID: id,
    B2_APPLICATION_KEY: secret,
  } = process.env;
  ensure(
    r && b && id && secret && /^[a-z0-9-]+$/.test(r) && /^[a-z0-9-]+$/.test(b),
    "Falta configurar Backblaze B2.",
    503,
  );
  const host = "s3." + r + ".backblazeb2.com",
    p = "/" + b + "/" + key;
  const req = aws4.sign(
    {
      host,
      path: p,
      service: "s3",
      region: r,
      method,
      headers: { "Content-Type": mime },
      body,
    },
    { accessKeyId: id, secretAccessKey: secret },
  );
  let res;
  try {
    res = await fetch("https://" + host + p, {
      method,
      headers: req.headers,
      body,
      redirect: "error",
      signal: AbortSignal.timeout(30000),
    });
  } catch {
    throw new Problem(503, "No se pudo conectar con B2.");
  }
  ensure(res.ok, "B2 no pudo completar la operación.", 503);
  if (method === "GET") return Buffer.from(await res.arrayBuffer());
}
