// Code 39: nueve elementos por carácter, relación ancho/estrecho 3:1.
const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%*";
const codes = [
  0x034, 0x121, 0x061, 0x160, 0x031, 0x130, 0x070, 0x025, 0x124, 0x064, 0x109,
  0x049, 0x148, 0x019, 0x118, 0x058, 0x00d, 0x10c, 0x04c, 0x01c, 0x103, 0x043,
  0x142, 0x013, 0x112, 0x052, 0x007, 0x106, 0x046, 0x016, 0x181, 0x0c1, 0x1c0,
  0x091, 0x190, 0x0d0, 0x085, 0x184, 0x0c4, 0x0a8, 0x0a2, 0x08a, 0x02a, 0x094,
];
export function barcode(value) {
  let x = 12,
    bars = "";
  for (const ch of "*" + value + "*") {
    const bits = codes[alphabet.indexOf(ch)];
    for (let i = 0; i < 9; i++) {
      const w = bits & (1 << (8 - i)) ? 3 : 1;
      if (i % 2 === 0)
        bars += '<rect x="' + x + '" width="' + w + '" height="54"/>';
      x += w;
    }
    x++;
  }
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Código de barras" width="100%" viewBox="0 0 ' +
    (x + 12) +
    ' 54">' +
    bars +
    "</svg>"
  );
}
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export function receipt(w) {
  const fields = {
    Fecha: w.fecha,
    Folio: w.folio,
    Predio: w.foto.predio,
    Huerto: w.foto.huerto,
    Cuartel: w.foto.cuartel,
    Variedad: w.foto.variedad,
    Cuadrilla: w.foto.cuadrilla,
    Collera: w.foto.collera,
    Integrantes: w.foto.trabajador1 + " / " + w.foto.trabajador2,
    Jefe: w.foto.jefe,
    Calidad: w.calidad,
    "Bruto (kg)": w.bruto,
    "Merma (kg)": w.merma,
    "Neto (kg)": w.neto,
    Observación: w.observacion,
  };
  return (
    '<!doctype html><html lang="es-CL"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Pesaje ' +
    esc(w.folio) +
    "</title><style>body{font:16px system-ui;color:#143a2a;max-width:38rem;margin:3rem auto;padding:1rem}h1{font-size:1.6rem}dl{display:grid;grid-template-columns:1fr 2fr;gap:.55rem}dd{margin:0}svg{margin-top:2rem}@media print{body{margin:0}}</style><h1>AgroKODIT · Comprobante de pesaje</h1><p>Registro original de producción</p><dl>" +
    Object.entries(fields)
      .map(([k, v]) => "<dt>" + esc(k) + "</dt><dd>" + esc(v) + "</dd>")
      .join("") +
    "</dl>" +
    barcode(w.folio) +
    "<p>" +
    esc(w.folio) +
    "</p></html>"
  );
}
