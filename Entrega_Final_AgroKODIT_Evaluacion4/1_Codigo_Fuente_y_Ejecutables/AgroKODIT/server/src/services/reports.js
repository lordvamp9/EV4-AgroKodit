import { workspace, auditRows } from "../models/views.js";
export const reportTypes = [
  "predio",
  "huerto",
  "cuartel",
  "cuadrilla",
  "collera",
  "trabajador",
  "asistencia",
  "calidad",
  "trazabilidad",
  "auditoria",
];
const round = (n) => Math.round(n * 100) / 100;
export async function report(c, u, type, f) {
  if (type === "auditoria") return auditRows(c, f);
  const s = await workspace(c, u, f);
  const weights = s.pesajes.filter((w) =>
    ["predio", "huerto", "cuartel", "cuadrilla", "temporada"].every(
      (k) => !f[k] || w[k] === f[k],
    ),
  );
  const hours = s.asistencias.filter(
    (a) =>
      (!f.temporada || a.temporada === f.temporada) &&
      (!f.cuadrilla || a.cuadrilla === f.cuadrilla),
  );
  if (type === "trazabilidad")
    return weights.map((w) => ({
      folio: w.folio,
      fecha: w.fecha,
      ...w.foto,
      calidad: w.calidad,
      bruto: w.bruto,
      merma: w.merma,
      neto: w.neto,
      estado: w.anulado ? "Anulado" : "Confirmado",
      motivo: w.motivo || "",
      observacion: w.observacion,
      causa: w.causa,
    }));
  const groups = new Map();
  if (type === "asistencia") {
    for (const a of hours) {
      const key = a.trabajador + ":" + a.temporada;
      const r = groups.get(key) || {
        persona: a.persona,
        temporada: s.temporada.find((t) => t.id === a.temporada)?.nombre,
        asistencias: 0,
        ausencias: 0,
        atrasos: 0,
        minutos_atraso: 0,
        horas: 0,
        horas_sobre_plan: 0,
      };
      r.asistencias += a.ausente ? 0 : 1;
      r.ausencias += a.ausente ? 1 : 0;
      r.atrasos += Number(a.atraso_min) > 0 ? 1 : 0;
      r.minutos_atraso += Number(a.atraso_min);
      r.horas = round(r.horas + (a.horas || 0));
      r.horas_sobre_plan = round(r.horas_sobre_plan + a.horas_sobre_plan);
      groups.set(key, r);
    }
    return [...groups.values()];
  }
  for (const w of weights.filter((x) => !x.anulado)) {
    const individual = type === "trabajador";
    const entries = individual
      ? [1, 2].map((i) => [
          w["trabajador" + i],
          w.foto["trabajador" + i],
          w["aporte" + i],
        ])
      : [[w[type], w.foto[type] || w[type], w.neto]];
    for (const [key, name, net] of entries) {
      const r = groups.get(key) || {
        grupo: name,
        neto: null,
        bruto: 0,
        merma: 0,
        sin_desglose: 0,
        days: new Set(),
        plots: new Map(),
        key,
      };
      if (net == null) r.sin_desglose++;
      else r.neto = round((r.neto || 0) + net);
      if (!individual) {
        r.bruto = round(r.bruto + w.bruto);
        r.merma = round(r.merma + w.merma);
      }
      r.days.add(w.jornada);
      r.plots.set(w.cuartel, w.hectareas);
      groups.set(key, r);
    }
  }
  return [...groups.values()]
    .map((r) => {
      const out = { grupo: r.grupo, neto: r.neto };
      if (type === "trabajador") out.pesajes_sin_desglose = r.sin_desglose;
      else
        Object.assign(out, {
          bruto: r.bruto,
          merma: r.merma,
          merma_pct: r.bruto ? round((100 * r.merma) / r.bruto) : null,
        });
      if (["cuartel", "huerto", "predio"].includes(type))
        out.kg_ha = round(
          r.neto / [...r.plots.values()].reduce((a, b) => a + b, 0),
        );
      if (["trabajador", "collera", "cuadrilla"].includes(type)) {
        const att = hours.filter(
          (a) => r.days.has(a.jornada) && a[type] === r.key && !a.ausente,
        );
        const h = att.reduce((v, a) => v + (a.horas || 0), 0);
        out.kg_hora =
          h &&
          att.every((a) => a.firmado) &&
          !r.sin_desglose &&
          !f.cuartel &&
          !f.huerto &&
          !f.predio
            ? round(r.neto / h)
            : null;
      }
      return out;
    })
    .sort((a, b) => (b.neto || 0) - (a.neto || 0));
}
export function csv(rows) {
  const keys = Object.keys(rows[0] || {});
  const safe = (v) => {
    let s = String(v ?? "");
    if (/^[\s]*[=+@-]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  return (
    "\uFEFF" +
    [
      keys,
      ...rows.map((r) =>
        keys.map((k) => (r[k] instanceof Date ? r[k].toISOString() : r[k])),
      ),
    ]
      .map((line) => line.map(safe).join(";"))
      .join("\r\n")
  );
}
