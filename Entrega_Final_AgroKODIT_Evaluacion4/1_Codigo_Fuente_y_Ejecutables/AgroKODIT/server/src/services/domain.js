import { createHash } from "node:crypto";
export class Problem extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export function ensure(ok, message, status = 409) {
  if (!ok) throw new Problem(status, message);
}
export function normalizeRut(input) {
  const s = String(input)
    .replace(/[.\s-]/g, "")
    .toUpperCase();
  if (!/^[1-9]\d{6,7}[0-9K]$/.test(s)) return null;
  const body = s.slice(0, -1);
  const sum = [...body]
    .reverse()
    .reduce((v, n, i) => v + Number(n) * (2 + (i % 6)), 0);
  const dv = "0123456789K"[(11 - (sum % 11)) % 11];
  return dv === s.at(-1) ? body + "-" + dv : null;
}
export const cents = (n) => Math.round(Number(n) * 100);
export function checkWeight({ bruto, merma, aporte1, aporte2 }) {
  ensure(
    Number.isFinite(bruto) &&
      bruto > 0 &&
      Number.isFinite(merma) &&
      merma >= 0 &&
      merma <= bruto,
    "Revisa el peso bruto y la merma.",
    400,
  );
  if (aporte1 != null || aporte2 != null)
    ensure(
      [aporte1, aporte2].every((x) => Number.isFinite(x) && x >= 0) &&
        cents(aporte1) + cents(aporte2) === cents(bruto) - cents(merma),
      "Los dos aportes deben sumar los kilos netos.",
      400,
    );
  return (cents(bruto) - cents(merma)) / 100;
}
export const fingerprint = (value) =>
  createHash("sha256")
    .update(JSON.stringify(value, Object.keys(value).sort()))
    .digest("hex");
export const permissions = {
  Administrador: [
    "Usuarios y roles",
    "Territorio y temporadas",
    "Cuadrillas y colleras",
    "Planificación",
    "Reportes y auditoría",
  ],
  Jefe: [
    "Equipo propio",
    "Planificación de su cuadrilla",
    "Asistencia y firma",
    "Labores, cosecha e incidencias",
    "Rendimiento y cierre",
  ],
  Trabajador: [
    "Asignación y compañero",
    "Asistencia personal",
    "Producción personal y de su collera",
  ],
};
