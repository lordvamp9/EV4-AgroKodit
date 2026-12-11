import React, { useEffect, useState } from "react";
import { Form, Table, Choice, opts, field as F } from "../components/Controls";
import { request, download, fmt } from "../api";
const names = ["Administrador", "Jefe", "Trabajador"];
const choice = (k, label, rows) => F(k, label, "id", opts(rows));
export function Users({ s, save }) {
  const [edit, pick] = useState(null),
    [search, find] = useState(""),
    [role, filter] = useState("");
  const fields = [
    F("nombre", "Nombre completo"),
    F("rut", "RUT"),
    F("correo", "Correo electrónico", "email"),
    F(
      "rol",
      "Rol",
      "text",
      names.map((n) => [n, n]),
    ),
    F(
      "password",
      edit ? "Nueva contraseña (opcional)" : "Contraseña (12 o más caracteres)",
      "password",
      null,
      { optional: !!edit },
    ),
    F("activo", "Cuenta habilitada", "checkbox", null, { default: true }),
  ];
  return (
    <>
      <div className="filters">
        <label>
          Buscar persona
          <input
            value={search}
            onChange={(e) => find(e.target.value)}
            placeholder="Nombre, correo o RUT"
          />
        </label>
        <Choice
          label="Filtrar rol"
          value={role}
          change={filter}
          choices={names.map((n) => [n, n])}
          all="Todos"
        />
      </div>
      <Table
        title="Directorio"
        rows={s.usuarios.filter(
          (u) =>
            (!role || role === u.rol) &&
            [u.nombre, u.rut, u.correo]
              .join(" ")
              .toLowerCase()
              .includes(search.toLowerCase()),
        )}
        cols={["nombre", "rut", "correo", "rol"]
          .map((k) => [k, k])
          .concat([
            [
              "activo",
              "Estado",
              (u) => (u.activo ? "Habilitada" : "Deshabilitada"),
            ],
          ])}
        actions={(r) => <button onClick={() => pick(r)}>Editar</button>}
      />
      {edit && <button onClick={() => pick(null)}>Cancelar edición</button>}
      <Form
        key={edit?.id || 0}
        title={edit ? "Editar " + edit.nombre : "Crear usuario"}
        initial={edit || {}}
        fields={fields}
        submit={(v) =>
          save(
            "/usuarios" + (edit ? "/" + edit.id : ""),
            v,
            edit ? "PUT" : "POST",
          )
        }
        after={() => pick(null)}
      />
      <section className="box">
        <h3>Permisos por rol</h3>
        {Object.entries(s.permisos).map(([n, p]) => (
          <p key={n}>
            <strong>{n}.</strong> {p.join(" · ")}
          </p>
        ))}
      </section>
    </>
  );
}
export function Catalog({ s, save, territory }) {
  const groups = territory
    ? ["predio", "huerto", "cuartel"]
    : ["cultivo", "variedad", "temporada", "labor"];
  const [type, choose] = useState(groups[0]),
    [edit, pick] = useState(null);
  const fields = [F("nombre", "Nombre")];
  if (type === "predio") fields.push(F("ubicacion", "Ubicación"));
  if (type === "huerto") fields.push(choice("predio", "Predio", s.predio));
  if (type === "variedad") fields.push(choice("cultivo", "Cultivo", s.cultivo));
  if (type === "cuartel")
    fields.push(
      choice("huerto", "Huerto", s.huerto),
      choice("variedad", "Variedad", s.variedad),
      F("hectareas", "Superficie (ha)", "number"),
    );
  if (type === "temporada")
    fields.push(F("inicio", "Inicio", "date"), F("fin", "Término", "date"));
  if (type === "labor")
    fields.push(F("es_cosecha", "Requiere pesaje", "checkbox"));
  return (
    <>
      <div className="tabs">
        {groups.map((n) => (
          <button
            key={n}
            aria-pressed={type === n}
            onClick={() => {
              choose(n);
              pick(null);
            }}
          >
            {n}
          </button>
        ))}
      </div>
      {territory && (
        <Table
          title="Estructura territorial"
          rows={s.territorio}
          cols={["predio", "huerto", "nombre", "variedad", "hectareas"].map(
            (k, i) => [k, ["Predio", "Huerto", "Cuartel", "Variedad", "ha"][i]],
          )}
        />
      )}
      <Table
        title={"Catálogo de " + type}
        rows={s[type]}
        cols={fields.map((f) => [
          f.key,
          f.label,
          (r) =>
            f.options
              ? f.options.find(([v]) => v === String(r[f.key]))?.[1]
              : typeof r[f.key] === "boolean"
                ? r[f.key]
                  ? "Sí"
                  : "No"
                : r[f.key],
        ])}
        actions={(r) => <button onClick={() => pick(r)}>Editar</button>}
      />
      {edit && <button onClick={() => pick(null)}>Cancelar edición</button>}
      <Form
        key={type + edit?.id}
        title={(edit ? "Editar " : "Crear ") + type}
        fields={fields}
        initial={edit || {}}
        submit={(v) =>
          save(
            "/" + type + (edit ? "/" + edit.id : ""),
            v,
            edit ? "PUT" : "POST",
          )
        }
        after={() => pick(null)}
      />
    </>
  );
}
export function Teams({ s, save, act }) {
  const heads = s.usuarios.filter((u) => u.activo && u.rol === "Jefe"),
    draft = s.cuadrillas.filter((t) => t.estado === "Borrador"),
    reserved = new Set(
      s.colleras
        .filter((b) =>
          s.cuadrillas.some(
            (t) => t.id === b.cuadrilla && t.estado !== "Archivada",
          ),
        )
        .flatMap((b) => [b.trabajador1, b.trabajador2]),
    );
  const workers = s.usuarios.filter(
    (u) => u.activo && u.rol === "Trabajador" && !reserved.has(u.id),
  );
  return (
    <>
      <Table
        title="Cuadrillas"
        rows={s.cuadrillas}
        cols={[
          ["nombre", "Cuadrilla"],
          ["responsable", "Jefe"],
          ["estado", "Estado"],
        ]}
        actions={(r) =>
          r.estado !== "Archivada" && (
            <>
              {r.estado === "Borrador" && (
                <button
                  onClick={() =>
                    act(() => save("/cuadrillas/" + r.id + "/activar", {}))
                  }
                >
                  Activar
                </button>
              )}{" "}
              <button
                onClick={() => {
                  if (
                    confirm("¿Archivar la cuadrilla y liberar sus integrantes?")
                  )
                    act(() => save("/cuadrillas/" + r.id + "/archivar", {}));
                }}
              >
                Archivar
              </button>
            </>
          )
        }
      />
      <Form
        title="Nueva cuadrilla en borrador"
        fields={[F("nombre", "Nombre"), choice("jefe", "Jefe activo", heads)]}
        submit={(v) => save("/cuadrillas", v)}
      />
      <Form
        title="Cambiar jefe"
        fields={[
          choice(
            "cuadrilla",
            "Cuadrilla",
            s.cuadrillas.filter((t) => t.estado !== "Archivada"),
          ),
          choice("jefe", "Jefe activo", heads),
        ]}
        submit={({ cuadrilla, jefe }) =>
          save("/cuadrillas/" + cuadrilla + "/jefe", { jefe }, "PUT")
        }
      />
      <Table
        title="Colleras"
        rows={s.colleras}
        cols={[
          ["nombre", "Collera"],
          ["equipo", "Cuadrilla"],
          ["persona1", "Integrante"],
          ["persona2", "Integrante"],
        ]}
      />
      <Form
        title="Conformar collera"
        fields={[
          F("nombre", "Código o nombre"),
          choice("cuadrilla", "Cuadrilla en borrador", draft),
          choice("uno", "Primer trabajador", workers),
          choice("dos", "Segundo trabajador", workers),
        ]}
        submit={({ uno, dos, ...v }) =>
          save("/colleras", { ...v, trabajadores: [uno, dos] })
        }
      />
    </>
  );
}
export function Plans({ s, save }) {
  const [team, select] = useState(""),
    active = s.cuadrillas.filter((t) => t.estado === "Activa");
  return (
    <>
      <Form
        title="Cancelar una asignación para replanificar"
        fields={[
          F("asignacion", "Asignación sin registros operativos", "id", opts(s.asignaciones.filter((a) => !a.cierre), (a) => `${a.fecha} · ${a.pareja} · ${a.sector} · ${a.inicio}`)),
          F("motivo", "Motivo de cancelación", "text"),
        ]}
        button="Cancelar asignación"
        submit={({ asignacion, motivo }) => save(`/asignaciones/${asignacion}/cancelar`, { motivo })}
      />
      <Table
        title="Ocupación por cuartel"
        rows={s.asignaciones}
        cols={[
          "fecha",
          "equipo",
          "pareja",
          "sector",
          "tarea",
          "inicio",
          "fin",
        ].map((k) => [k, k])}
      />
      <div className="filters">
        <Choice
          label="Cuadrilla a planificar"
          value={team}
          change={select}
          choices={opts(active)}
        />
      </div>
      {team && (
        <Form
          key={team}
          title="Asignar jornada y labor"
          fields={[
            F(
              "collera",
              "Collera",
              "id",
              opts(s.colleras.filter((b) => b.cuadrilla === Number(team))),
              { optional: true, placeholder: "Toda la cuadrilla" },
            ),
            choice("temporada", "Temporada", s.temporada),
            F(
              "cuartel",
              "Cuartel",
              "id",
              opts(
                s.territorio,
                (r) => r.predio + " / " + r.huerto + " / " + r.nombre,
              ),
            ),
            choice("labor", "Labor", s.labor),
            F("fecha", "Fecha", "date", null, { default: s.hoy }),
            F("inicio", "Inicio de labor", "time"),
            F("fin", "Término de labor", "time"),
            F("entrada_prevista", "Entrada programada", "time"),
            F("horas_previstas", "Horas previstas por persona", "number"),
            F("meta", "Meta diaria de la cuadrilla (kg netos)", "number"),
          ]}
          submit={(v) =>
            save("/asignaciones", { ...v, cuadrilla: Number(team) })
          }
        />
      )}
    </>
  );
}
const types = [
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
export function Reports({ s, act }) {
  const [type, choose] = useState("predio"),
    [f, set] = useState({}),
    [rows, show] = useState([]),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const dateOnly = type === "auditoria",
    attendance = type === "asistencia";
  const allowed = dateOnly
    ? ["desde", "hasta"]
    : attendance
      ? ["desde", "hasta", "temporada", "cuadrilla"]
      : [
          "desde",
          "hasta",
          "temporada",
          "cuadrilla",
          "predio",
          "huerto",
          "cuartel",
        ];
  const q = new URLSearchParams(
      Object.entries(f).filter(([k, v]) => allowed.includes(k) && v),
    ).toString(),
    path = "/reportes/" + type + "?" + q;
  useEffect(() => {
    let alive = true;
    wait(true);
    fail("");
    request(path)
      .then((r) => {
        if (alive) show(r);
      })
      .catch((e) => {
        if (alive) {
          fail(e.message);
          show([]);
        }
      })
      .finally(() => {
        if (alive) wait(false);
      });
    return () => {
      alive = false;
    };
  }, [path]);
  return (
    <>
      <div className="filters noprint">
        <Choice
          label="Informe"
          value={type}
          change={(v) => choose(v || "predio")}
          choices={types.map((n) => [n, n])}
        />
        {allowed.map((k) =>
          ["desde", "hasta"].includes(k) ? (
            <label key={k}>
              {k}
              <input
                type="date"
                value={f[k] || ""}
                onChange={(e) => set({ ...f, [k]: e.target.value })}
              />
            </label>
          ) : (
            <Choice
              key={k}
              label={k}
              value={f[k] || ""}
              change={(v) => set({ ...f, [k]: v })}
              choices={opts(s[k === "cuadrilla" ? "cuadrillas" : k])}
              all="Todos"
            />
          ),
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {busy ? (
        <p>Cargando informe…</p>
      ) : (
        <>
          <div className="tools noprint">
            <button
              disabled={!rows.length}
              onClick={() =>
                act(() =>
                  download(path + "&formato=csv", "agrokodit-" + type + ".csv"),
                )
              }
            >
              Exportar CSV
            </button>
            <button disabled={!rows.length} onClick={() => window.print()}>
              Imprimir informe
            </button>
          </div>
          {["cuadrilla", "collera", "trabajador"].includes(type) && (
            <div className="box">
              {rows.map((r) => (
                <div className="barrow" key={r.grupo}>
                  {r.grupo} · {fmt(r.neto)} kg{" "}
                  <progress
                    value={r.neto || 0}
                    max={Math.max(1, ...rows.map((x) => x.neto || 0))}
                  />
                </div>
              ))}
            </div>
          )}
          <Table
            title={"Informe de " + type}
            rows={rows}
            cols={Object.keys(rows[0] || {}).map((k) => [
              k,
              k.replaceAll("_", " "),
              (r) =>
                r[k] == null
                  ? "Sin datos"
                  : typeof r[k] === "number"
                    ? fmt(r[k])
                    : String(r[k]),
            ])}
          />
        </>
      )}
    </>
  );
}
