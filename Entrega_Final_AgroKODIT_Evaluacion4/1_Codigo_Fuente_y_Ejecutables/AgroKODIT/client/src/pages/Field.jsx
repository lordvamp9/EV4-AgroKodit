import React, { useEffect, useRef, useState } from "react";
import {
  Form,
  Table,
  Stats,
  Choice,
  opts,
  field as F,
  dateCol,
} from "../components/Controls";
import { fmt, fecha, download } from "../api";
const sum = (rows, k) => rows.reduce((v, r) => v + Number(r[k] || 0), 0);
export function Workforce({ s }) {
  return (
    <Table
      title="Mi equipo"
      rows={s.colleras}
      cols={[
        ["equipo", "Cuadrilla"],
        ["nombre", "Collera"],
        ["persona1", "Trabajador"],
        ["persona2", "Trabajador"],
      ]}
    />
  );
}
export function Dashboard({ s, user, go }) {
  const A = user.rol === "Administrador",
    W = user.rol === "Trabajador",
    day = s.hoy;
  const weights = s.pesajes.filter((w) => w.fecha === day && !w.anulado),
    kilos = sum(weights, "neto");
  if (A)
    return (
      <>
        <Stats
          items={[
            ["Usuarios activos", s.usuarios.filter((u) => u.activo).length],
            [
              "Cuadrillas activas",
              s.cuadrillas.filter((g) => g.estado === "Activa").length,
            ],
            ["Cosecha de hoy", fmt(kilos) + " kg"],
            ["Cuarteles", s.territorio.length],
          ]}
        />
        <div className="tools">
          {["Usuarios", "Territorio", "Cuadrillas", "Reportes"].map((n) => (
            <button key={n} onClick={() => go(n)}>
              {n}
            </button>
          ))}
        </div>
        <Table
          title="Jornadas recientes"
          rows={s.jornadas.slice(0, 8)}
          cols={[
            dateCol,
            ["equipo", "Cuadrilla"],
            ["cierre", "Estado", (j) => (j.cierre ? "Cerrada" : "Abierta")],
          ]}
        />
      </>
    );
  if (W) {
    const jobs = s.asignaciones.filter((a) => a.fecha === day),
      pairs = s.colleras.filter((b) =>
        s.cuadrillas.some((t) => t.id === b.cuadrilla && t.estado === "Activa"),
      );
    const known = weights.filter((w) => w.personal != null);
    return (
      <>
        <Stats
          items={[
            [
              "Producción identificada hoy",
              known.length
                ? fmt(sum(known, "personal")) + " kg"
                : "Sin desglose individual",
            ],
            ["Producción de mi collera hoy", fmt(kilos) + " kg"],
            ["Pesajes sin desglose", weights.length - known.length],
          ]}
        />
        <Table
          title="Mi asignación de hoy"
          rows={jobs}
          cols={[
            ["tarea", "Labor"],
            ["sector", "Cuartel"],
            ["pareja", "Collera"],
            ["inicio", "Inicio"],
            ["fin", "Término"],
          ]}
        />
        <Table
          title="Mi collera vigente"
          rows={pairs}
          cols={[
            ["nombre", "Collera"],
            ["equipo", "Cuadrilla"],
            [
              "comp",
              "Compañero",
              (r) => (r.trabajador1 === user.id ? r.persona2 : r.persona1),
            ],
          ]}
        />
      </>
    );
  }
  const j = s.jornadas.find((j) => j.fecha === day),
    coll = s.colleras.filter((b) => b.cuadrilla === j?.cuadrilla),
    meta = j?.meta || 0;
  return (
    <>
      <Stats
        items={[
          ["Neto del día", fmt(kilos) + " kg"],
          ["Meta diaria", fmt(meta) + " kg"],
          ["Trabajadores / colleras", coll.length * 2 + " / " + coll.length],
          [
            "Jornada",
            j ? (j.cierre ? "Cerrada" : "Abierta") : "Sin asignación",
          ],
        ]}
      />
      <section className="box">
        <h3>Avance frente a la meta</h3>
        <p>{meta ? fmt((100 * kilos) / meta) + " %" : "Sin meta para hoy"}</p>
        <progress value={kilos} max={meta || 1} />
      </section>
      <section className="box">
        <h3>Rendimiento por collera</h3>
        {!coll.length && <p>Sin colleras asignadas para hoy.</p>}
        {coll.map((b) => {
          const n = sum(
            weights.filter((w) => w.collera === b.id),
            "neto",
          );
          return (
            <div key={b.id} className="barrow">
              {b.nombre} · {fmt(n)} kg
              <progress value={n} max={Math.max(kilos, 1)} />
            </div>
          );
        })}
      </section>
    </>
  );
}
export function Personal({ s, section }) {
  const [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    att = section === "Mi asistencia",
    data = (att ? s.asistencias : s.pesajes).filter(
      (r) => (!from || r.fecha >= from) && (!to || r.fecha <= to),
    );
  return (
    <>
      <div className="filters">
        <label>
          Desde
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label>
          Hasta
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>
      </div>
      {!att && (
        <Stats
          items={[
            [
              "Total de collera del período",
              fmt(
                sum(
                  data.filter((w) => !w.anulado),
                  "neto",
                ),
              ) + " kg",
            ],
            [
              "Aporte identificado",
              data.some((w) => !w.anulado && w.personal != null)
                ? fmt(
                    sum(
                      data.filter((w) => !w.anulado),
                      "personal",
                    ),
                  ) + " kg"
                : "Sin desglose individual",
            ],
          ]}
        />
      )}
      <Table
        title={section}
        rows={data}
        cols={
          att
            ? [
                dateCol,
                ["entrada", "Entrada"],
                ["salida", "Salida"],
                ["horas", "Horas"],
                [
                  "firmado",
                  "Validación",
                  (r) =>
                    (r.ausente ? "Ausente · " : "") +
                    (r.firmado ? "Validada" : "Pendiente"),
                ],
              ]
            : [
                dateCol,
                ["pareja", "Collera"],
                ["calidad", "Calidad"],
                ["neto", "Kg collera"],
                ["personal", "Kg personales", (r) => fmt(r.personal)],
                [
                  "anulado",
                  "Estado",
                  (r) => (r.anulado ? "Anulado" : "Confirmado"),
                ],
              ]
        }
      />
    </>
  );
}
export function Training() {
  const [zoom, setZoom] = useState(false);
  return (
    <>
      <section className="box training-card">
        <h3>Video tutorial: técnica de cosecha manual</h3>
        <p className="training-lead">
          Revisa cómo desprender la cereza conservando su pedúnculo completo y
          protegiendo el dardo frutal para la próxima temporada.
        </p>
        <video
          className="training-video"
          controls
          playsInline
          preload="metadata"
          poster="/capacitacion-cereza.jpg?v=2"
        >
          <source src="/capacitacion-cosecha.mp4" type="video/mp4" />
          Tu navegador no soporta la reproducción de video MP4.
        </video>
      </section>
      <div className="training-tips">
        <section className="box tip-ok">
          <h3>Prácticas correctas en terreno</h3>
          <ul>
            <li>
              <strong>Extracción manual suave:</strong> desprende cada fruto con
              los dedos en la unión natural dardo–pedúnculo.
            </li>
            <li>
              <strong>Pedúnculo completo (tallo):</strong> debe quedar 100 %
              adherido a la cereza para conservar calidad y poscosecha.
            </li>
            <li>
              <strong>Dardo frutal intacto:</strong> queda siempre en el árbol,
              asegurando la producción del próximo año.
            </li>
            <li>
              <strong>Sin herramientas de corte:</strong> cosecha manual
              individual y cuidadosa, cuidando la rama y el dardo.
            </li>
          </ul>
        </section>
        <section className="box tip-no">
          <h3>Prácticas prohibidas</h3>
          <ul>
            <li>
              <strong>No arrancar el dardo frutal</strong> ni quebrar yemas
              productivas de la rama.
            </li>
            <li>
              <strong>No tirar con fuerza</strong> ni jalar racimos completos.
            </li>
            <li>
              <strong>No cosechar sin pedúnculo:</strong> reduce la vida de
              poscosecha y la calidad comercial del fruto.
            </li>
          </ul>
        </section>
      </div>
      <section className="box training-card">
        <div className="pwa-queue-head">
          <div>
            <h3>Lámina oficial: anatomía de la cereza y cosecha</h3>
            <p>
              Disponible en pantalla completa para consulta rápida en terreno
              (incluso sin señal en la PWA).
            </p>
          </div>
          <button
            type="button"
            className="button dark"
            onClick={() => setZoom(true)}
          >
            Ampliar lámina
          </button>
        </div>
        <img
          className="training-sheet"
          src="/capacitacion-cereza.jpg?v=2"
          alt="Anatomía de la cereza y técnica de cosecha manual — AgroKODIT"
          onClick={() => setZoom(true)}
        />
      </section>
      {zoom && (
        <div
          className="training-modal"
          role="dialog"
          aria-modal="true"
          aria-label="Lámina de capacitación ampliada"
          onClick={() => setZoom(false)}
        >
          <div
            className="training-modal-inner"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="button dark"
              onClick={() => setZoom(false)}
            >
              Cerrar vista ampliada
            </button>
            <img
              src="/capacitacion-cereza.jpg?v=2"
              alt="Anatomía de la cereza y técnica de cosecha manual — AgroKODIT"
            />
          </div>
        </div>
      )}
    </>
  );
}
export function Field({
  s,
  section,
  save,
  act,
  pending = [],
  syncing = false,
  queueHarvest,
  syncQueue,
  discardQueued,
  online = true,
}) {
  const [selected, pick] = useState(""),
    [uri, view] = useState(""),
    frame = useRef(null),
    operation = useRef(null);
  useEffect(
    () => () => {
      if (uri) URL.revokeObjectURL(uri);
    },
    [uri],
  );
  const j =
    s.jornadas.find((r) => r.id === Number(selected)) ||
    s.jornadas.find((r) => r.fecha === s.hoy) ||
    s.jornadas[0];
  const assignments = s.asignaciones.filter((a) => a.jornada === j?.id),
    members = s.colleras
      .filter((b) => b.cuadrilla === j?.cuadrilla)
      .flatMap((b) => [
        [String(b.trabajador1), b.persona1],
        [String(b.trabajador2), b.persona2],
      ]);
  const att = s.asistencias.filter((a) => a.jornada === j?.id),
    work = s.faenas.filter((a) => a.jornada === j?.id),
    harvest = s.pesajes.filter((w) => w.jornada === j?.id),
    inc = s.incidencias.filter((r) => r.jornada === j?.id);
  const available = members.filter(
    ([id]) => !att.some((a) => a.trabajador === Number(id)),
  );
  const af = (only = false) =>
    F(
      "asignacion",
      "Collera, cuartel y labor",
      "id",
      opts(
        assignments.filter((a) => !only || a.es_cosecha),
        (a) => [a.pareja, a.sector, a.tarea, a.inicio.slice(0, 5)].join(" · "),
      ),
    );
  async function printReceipt(id) {
    view(await download("/cosechas/" + id + "/comprobante", "", true));
  }
  if (!j)
    return (
      <div className="box">
        Sin jornadas asignadas. Crea una asignación para comenzar.
      </div>
    );
  return (
    <>
      <div className="filters">
        <Choice
          label="Jornada"
          value={String(j.id)}
          change={(v) => {
            pick(v);
            view("");
          }}
          choices={opts(
            s.jornadas,
            (r) =>
              fecha(r.fecha) +
              " · " +
              r.equipo +
              " · " +
              (r.cierre ? "Cerrada" : "Abierta"),
          )}
        />
      </div>
      <div key={section + j.id} className="stack">
        {section === "Asistencia" && (
          <>
            <Table
              title="Marcas de la jornada"
              rows={att}
              cols={[
                ["persona", "Persona"],
                ["entrada", "Entrada"],
                ["salida", "Salida"],
                ["horas", "Horas"],
                [
                  "estado",
                  "Estado",
                  (a) =>
                    a.firmado
                      ? "Validada"
                      : a.ausente
                        ? "Ausente"
                        : "Pendiente de firma",
                ],
              ]}
            />
            {!j.cierre && (
              <>
                <Form
                  title="Registrar asistencia"
                  fields={[
                    F("trabajador", "Trabajador", "id", available),
                    F("entrada", "Entrada", "time", null, { optional: true }),
                    F("salida", "Salida", "time", null, { optional: true }),
                    F("ausente", "Marcar inasistencia", "checkbox"),
                  ]}
                  submit={(v) => save("/asistencias", { ...v, jornada: j.id })}
                />
                {att.some((a) => !a.ausente && !a.salida) && (
                  <Form
                    title="Completar salida"
                    fields={[
                      F(
                        "id",
                        "Trabajador",
                        "id",
                        opts(
                          att.filter((a) => !a.ausente && !a.salida),
                          (a) => a.persona,
                        ),
                      ),
                      F("salida", "Salida", "time"),
                    ]}
                    submit={({ id, salida }) =>
                      save("/asistencias/" + id + "/salida", { salida }, "PUT")
                    }
                  />
                )}
                <button
                  className="button dark"
                  onClick={() => {
                    if (
                      confirm(
                        "¿Confirmas las marcas de toda la nómina con tu cuenta?",
                      )
                    )
                      act(() =>
                        save("/jornadas/" + j.id + "/firmar", {
                          confirmar: true,
                        }),
                      );
                  }}
                >
                  Validar y firmar asistencia
                </button>
              </>
            )}
          </>
        )}
        {section === "Labores" && (
          <>
            <Table
              title="Faenas ejecutadas"
              rows={work}
              cols={[
                ["tarea", "Labor"],
                ["sector", "Cuartel"],
                ["pareja", "Collera"],
                ["inicio", "Inicio"],
                ["fin", "Término"],
              ]}
            />
            {!j.cierre && (
              <Form
                title="Registrar faena"
                fields={[
                  af(),
                  F("inicio", "Inicio real", "time"),
                  F("fin", "Término real", "time"),
                ]}
                submit={(v) => save("/faenas", v)}
              />
            )}
          </>
        )}
        {section === "Cosecha" && (
          <>
            {pending.length > 0 && (
              <section className="box pwa-queue">
                <div className="pwa-queue-head">
                  <div>
                    <h3>Pesajes pendientes por sincronizar ({pending.length})</h3>
                    <p>
                      Guardados localmente con clave UUID única para evitar
                      duplicados al recuperar señal.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="button dark"
                    disabled={!online || syncing}
                    onClick={() => syncQueue?.()}
                  >
                    {syncing ? "Sincronizando…" : "Sincronizar ahora"}
                  </button>
                </div>
                <ul className="pwa-queue-list">
                  {pending.map((item) => (
                    <li key={item.key}>
                      <div>
                        <strong>{item.label}</strong>
                        <span>
                          Bruto {fmt(item.payload.bruto)} kg · Merma{" "}
                          {fmt(item.payload.merma ?? 0)} kg ·{" "}
                          {item.payload.calidad}
                        </span>
                        {item.error && <small role="alert">{item.error}</small>}
                      </div>
                      <button
                        type="button"
                        onClick={() => discardQueued?.(item.key)}
                      >
                        Descartar
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {!j.cierre && (
              <Form
                title="Registrar pesaje"
                weights
                fields={[
                  af(true),
                  F("bruto", "Kilos brutos", "number"),
                  F("merma", "Merma en kg", "number", null, { default: 0 }),
                  F(
                    "calidad",
                    "Calidad",
                    "text",
                    [
                      "Exportación Premium",
                      "Clase A",
                      "Clase B",
                      "Agroindustria",
                    ].map((q) => [q, q]),
                  ),
                  F("causa", "Causa de merma", "text", null, {
                    optional: true,
                  }),
                  F("observacion", "Observación", "text", null, {
                    optional: true,
                  }),
                  F(
                    "aporte1",
                    "Kg netos del primer integrante (opcional)",
                    "number",
                    null,
                    { optional: true },
                  ),
                  F(
                    "aporte2",
                    "Kg netos del segundo integrante (opcional)",
                    "number",
                    null,
                    { optional: true },
                  ),
                ]}
                submit={async (v) => {
                  const brutoC = Math.round(Number(v.bruto) * 100);
                  const mermaC = Math.round(Number(v.merma ?? 0) * 100);
                  if (
                    !Number.isFinite(brutoC) ||
                    brutoC <= 0 ||
                    mermaC < 0 ||
                    mermaC > brutoC
                  ) {
                    throw new Error("Revisa el peso bruto y la merma.");
                  }
                  if (v.aporte1 != null || v.aporte2 != null) {
                    const a1 = Math.round(Number(v.aporte1) * 100);
                    const a2 = Math.round(Number(v.aporte2) * 100);
                    if (
                      v.aporte1 == null ||
                      v.aporte2 == null ||
                      a1 < 0 ||
                      a2 < 0 ||
                      a1 + a2 !== brutoC - mermaC
                    ) {
                      throw new Error(
                        "Los aportes individuales deben sumar exactamente el neto.",
                      );
                    }
                  }
                  const body = JSON.stringify(v);
                  if (operation.current?.body !== body)
                    operation.current = { body, key: crypto.randomUUID() };
                  const payload = { ...v, operacion: operation.current.key };
                  const asg = assignments.find(
                    (a) => a.id === Number(v.asignacion),
                  );
                  const label = asg
                    ? `${asg.pareja} · ${asg.sector}`
                    : `Asignación #${v.asignacion}`;
                  if (!navigator.onLine && queueHarvest) {
                    await queueHarvest(payload, label);
                    operation.current = null;
                    return;
                  }
                  try {
                    const result = await save("/cosechas", payload);
                    operation.current = null;
                    await act(() => printReceipt(result.id));
                  } catch (e) {
                    if (e.network && queueHarvest) {
                      await queueHarvest(payload, label);
                      operation.current = null;
                      return;
                    }
                    throw e;
                  }
                }}
              />
            )}
            <Workforce
              s={{
                colleras: s.colleras.filter((b) => b.cuadrilla === j.cuadrilla),
              }}
            />
            <Table
              title="Pesajes de la jornada"
              rows={harvest}
              cols={[
                ["folio", "Folio"],
                ["p", "Collera", (r) => r.foto.collera],
                ["bruto", "Bruto"],
                ["merma", "Merma"],
                ["neto", "Neto"],
                [
                  "estado",
                  "Estado",
                  (r) => (r.anulado ? "Anulado" : "Confirmado"),
                ],
              ]}
              actions={(r) => (
                <button onClick={() => act(() => printReceipt(r.id))}>
                  Comprobante
                </button>
              )}
            />
            {!j.cierre && harvest.some((r) => !r.anulado) && (
              <Form
                title="Anulación trazable"
                fields={[
                  F(
                    "id",
                    "Folio",
                    "id",
                    opts(
                      harvest.filter((r) => !r.anulado),
                      (r) => r.folio,
                    ),
                  ),
                  F("motivo", "Motivo de anulación"),
                ]}
                button="Registrar anulación"
                submit={({ id, motivo }) =>
                  save("/cosechas/" + id + "/anular", { motivo })
                }
              />
            )}
            {uri && (
              <section className="box">
                <h3>Comprobante de pesaje</h3>
                <iframe title="Comprobante imprimible" ref={frame} src={uri} />
                <div className="tools">
                  <button onClick={() => frame.current.contentWindow.print()}>
                    Imprimir comprobante
                  </button>
                  <button onClick={() => view("")}>Cerrar comprobante</button>
                </div>
              </section>
            )}
          </>
        )}
        {section === "Incidencias" && (
          <>
            <Table
              title="Observaciones e incidencias"
              rows={inc}
              cols={[
                ["tipo", "Tipo"],
                ["detalle", "Detalle"],
                ["sector", "Cuartel"],
                ["tarea", "Labor"],
              ]}
            />
            {!j.cierre && (
              <Form
                title="Registrar observación o incidencia"
                fields={[
                  af(),
                  F(
                    "tipo",
                    "Tipo",
                    "text",
                    ["Observación", "Incidencia", "Contingencia"].map((n) => [
                      n,
                      n,
                    ]),
                  ),
                  F("detalle", "Detalle"),
                ]}
                submit={(v) => save("/incidencias", v)}
              />
            )}
          </>
        )}
        {section === "Cierre" && (
          <>
            <Stats
              items={[
                [
                  "Asistencias firmadas",
                  att.filter((a) => a.firmado).length + " / " + members.length,
                ],
                ["Faenas", work.length],
                ["Pesajes vigentes", harvest.filter((w) => !w.anulado).length],
                [
                  "Neto de la jornada",
                  fmt(
                    sum(
                      harvest.filter((w) => !w.anulado),
                      "neto",
                    ),
                  ) + " kg",
                ],
              ]}
            />
            <Table
              title="Revisión por asignación"
              rows={assignments}
              cols={[
                ["pareja", "Collera"],
                ["tarea", "Labor"],
                ["sector", "Cuartel"],
                [
                  "faenas",
                  "Faenas",
                  (r) => work.filter((w) => w.asignacion === r.id).length,
                ],
                [
                  "neto",
                  "Kg netos",
                  (r) =>
                    fmt(
                      sum(
                        harvest.filter(
                          (w) => !w.anulado && w.asignacion === r.id,
                        ),
                        "neto",
                      ),
                    ),
                ],
              ]}
            />
            {j.cierre ? (
              <div className="box">Jornada cerrada el {fecha(j.cierre)}.</div>
            ) : (
              <button
                className="button dark"
                onClick={() => {
                  if (
                    confirm("¿Validar y cerrar definitivamente esta jornada?")
                  )
                    act(() =>
                      save("/jornadas/" + j.id + "/cerrar", {
                        confirmar: true,
                      }),
                    );
                }}
              >
                Confirmar cierre de jornada
              </button>
            )}
          </>
        )}
      </div>
    </>
  );
}
