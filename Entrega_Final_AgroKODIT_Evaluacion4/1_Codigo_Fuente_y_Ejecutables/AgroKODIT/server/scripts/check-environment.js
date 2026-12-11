import os from "node:os";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
const evidence = {
  fecha: new Date().toISOString(),
  sistema: os.type(), version: os.release(), arquitectura: os.arch(),
  memoriaGB: Math.round(os.totalmem() / 1024 ** 3 * 10) / 10,
  procesadoresLogicos: os.cpus().length,
  node: process.version,
  dependenciasServidor: existsSync("node_modules/express"),
  interfazCompilada: existsSync("../client/dist/index.html"),
  configuracion: existsSync(".env"), certificado: existsSync("ca.pem"),
};
await mkdir(".local", { recursive: true });
await writeFile(".local/verificacion-equipo.json", JSON.stringify(evidence, null, 2));
console.log(JSON.stringify(evidence, null, 2));
if (Number(process.versions.node.split(".")[0]) < 24 ||
  !evidence.dependenciasServidor || !evidence.interfazCompilada || !evidence.configuracion || !evidence.certificado)
  process.exitCode = 1;
