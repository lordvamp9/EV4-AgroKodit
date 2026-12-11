let token = "";
export const session = (t) => {
  token = t;
};
export async function request(
  path,
  { method = "GET", body, raw = false } = {},
) {
  let r;
  try {
    r = await fetch("/api" + path, {
      method,
      headers: {
        ...(token ? { Authorization: "Bearer " + token } : {}),
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    const e = new Error("Sin conexión con el servidor.");
    e.network = true;
    throw e;
  }
  if (!r.ok) {
    const e = new Error(
      (await r.json().catch(() => ({}))).error ||
        "No hay conexión con el servidor.",
    );
    e.status = r.status;
    if (r.status === 401 && token)
      window.dispatchEvent(new Event("sesion-vencida"));
    throw e;
  }
  return raw ? r.blob() : r.json();
}
export const fmt = (n) =>
  n == null
    ? "Sin desglose individual"
    : new Intl.NumberFormat("es-CL", { maximumFractionDigits: 2 }).format(n);
export const fecha = (s) =>
  s
    ? new Intl.DateTimeFormat("es-CL", {
        dateStyle: "medium",
        timeZone: "America/Santiago",
      }).format(new Date(s.length === 10 ? s + "T12:00:00Z" : s))
    : "—";
export async function download(path, filename, preview) {
  const blob = await request(path, { raw: true }),
    url = URL.createObjectURL(blob);
  if (preview) return url;
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
