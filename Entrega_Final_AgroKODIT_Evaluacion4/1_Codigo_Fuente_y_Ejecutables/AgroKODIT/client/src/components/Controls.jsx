import React, { useState } from "react";
import { fmt, fecha } from "../api";
export const opts = (rows, label = (r) => r.nombre, value = (r) => r.id) =>
  rows.map((r) => [String(value(r)), label(r)]);
export const field = (
  key,
  label,
  type = "text",
  options = null,
  extra = {},
) => ({ key, label, type, options, ...extra });
export function Form({
  title,
  fields,
  submit,
  button = "Guardar",
  initial = {},
  weights = false,
  after = null,
}) {
  const [data, set] = useState(initial),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  function change(k, v) {
    set((d) => ({ ...d, [k]: v }));
  }
  async function send(e) {
    e.preventDefault();
    if (busy) return;
    const values = {};
    for (const f of fields) {
      const v = data[f.key] ?? f.default ?? "";
      if (v === "" && f.optional) continue;
      values[f.key] =
        f.type === "checkbox"
          ? Boolean(v)
          : ["number", "id"].includes(f.type)
            ? Number(v)
            : v;
    }
    wait(true);
    fail("");
    try {
      await submit(values);
      set({ ...initial });
      after?.();
    } catch (x) {
      fail(x.message);
    } finally {
      wait(false);
    }
  }
  return (
    <form className="box form" onSubmit={send}>
      <h3>{title}</h3>
      <div className="fieldgrid">
        {fields.map((f) => {
          const val =
            data[f.key] ?? f.default ?? (f.type === "checkbox" ? false : "");
          return (
            <label key={f.key} className={f.type === "checkbox" ? "check" : ""}>
              {f.label}
              {f.options ? (
                <select
                  required={!f.optional}
                  value={val}
                  onChange={(e) => change(f.key, e.target.value)}
                >
                  <option value="">{f.placeholder || "Seleccionar…"}</option>
                  {f.options.map(([v, n]) => (
                    <option key={v} value={v}>
                      {n}
                    </option>
                  ))}
                </select>
              ) : f.type === "checkbox" ? (
                <input
                  type="checkbox"
                  checked={!!val}
                  onChange={(e) => change(f.key, e.target.checked)}
                />
              ) : (
                <input
                  type={f.type}
                  step={f.type === "number" ? "0.01" : undefined}
                  min={f.min}
                  required={!f.optional}
                  value={val}
                  onChange={(e) => change(f.key, e.target.value)}
                  autoComplete={
                    f.type === "password" ? "new-password" : undefined
                  }
                />
              )}
              {f.key === "bruto" && weights && (
                <span className="quick">
                  {[18, 20, 250, 400].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => change("bruto", Number(val || 0) + n)}
                    >
                      +{n} kg
                    </button>
                  ))}
                </span>
              )}
            </label>
          );
        })}
      </div>
      {weights && (
        <p>
          Neto calculado{" "}
          <strong>
            {fmt(Number(data.bruto || 0) - Number(data.merma || 0))} kg
          </strong>
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <button className="button dark" disabled={busy}>
        {busy ? "Guardando…" : button}
      </button>
    </form>
  );
}
export function Table({ title, rows, cols, actions }) {
  return (
    <section className="box listing">
      <h3>{title}</h3>
      {rows.length ? (
        <div className="scroll" tabIndex={0} aria-label={title}>
          <table>
            <thead>
              <tr>
                {cols.map(([k, l]) => (
                  <th key={k}>{l}</th>
                ))}
                {actions && <th>Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id ?? i}>
                  {cols.map(([k, l, render]) => (
                    <td key={k}>{render ? render(r) : (r[k] ?? "—")}</td>
                  ))}
                  {actions && <td>{actions(r)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty">Sin registros para esta selección.</p>
      )}
    </section>
  );
}
export const dateCol = ["fecha", "Fecha", (r) => fecha(r.fecha)];
export function Stats({ items }) {
  return (
    <div className="stats">
      {items.map(([name, value]) => (
        <article key={name}>
          <span>{name}</span>
          <strong>{value}</strong>
        </article>
      ))}
    </div>
  );
}
export function Choice({
  label,
  value,
  change,
  choices,
  all = "Seleccionar…",
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => change(e.target.value)}>
        <option value="">{all}</option>
        {choices.map(([v, n]) => (
          <option key={v} value={v}>
            {n}
          </option>
        ))}
      </select>
    </label>
  );
}
