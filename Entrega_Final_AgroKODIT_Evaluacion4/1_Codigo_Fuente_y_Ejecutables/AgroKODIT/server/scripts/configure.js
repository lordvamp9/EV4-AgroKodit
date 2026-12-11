import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";
const raw = () => randomBytes(32).toString("hex");
const pg = raw();
const settings = [
  "NODE_ENV=development",
  "PORT=3001",
  "DATABASE_URL=postgresql://agrokodit:" + pg + "@127.0.0.1:5432/agrokodit",
  "POSTGRES_PASSWORD=" + pg,
  "JWT_SECRET=" + raw(),
  "STORAGE_DRIVER=local",
  "PG_TLS=false",
  "CORS_ORIGIN=http://localhost:5173",
  "DEMO_PASSWORD=" + randomBytes(16).toString("base64url"),
];
await writeFile(
  new URL("../.env", import.meta.url),
  settings.join("\n") + "\n",
  { flag: "wx", mode: 0o600 },
);
console.log(
  "Configuración local creada en server/.env. La contraseña de los tres roles es DEMO_PASSWORD.",
);
