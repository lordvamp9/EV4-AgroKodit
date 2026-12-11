import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  LogOut,
  Menu,
  X,
  RefreshCw,
  LayoutDashboard,
  Layers3,
  UsersRound,
  CalendarDays,
  BarChart3,
  ClipboardList,
  ChevronRight,
  Leaf,
  Download,
  WifiOff,
  CloudUpload,
  PlayCircle,
} from "lucide-react";
import { request, fecha } from "../api";
import {
  listQueuedHarvests,
  enqueueHarvest,
  removeQueuedHarvest,
  markQueuedError,
} from "../pwa";
import { Users, Catalog, Teams, Plans, Reports } from "./Admin";
import { Field, Personal, Dashboard, Workforce, Training } from "./Field";
const menus = {
  Administrador: [
    "Resumen",
    "Usuarios",
    "Territorio",
    "Cultivos y temporadas",
    "Cuadrillas",
    "Asignaciones",
    "Reportes",
  ],
  Jefe: [
    "Resumen",
    "Mi equipo",
    "Asignaciones",
    "Asistencia",
    "Labores",
    "Cosecha",
    "Incidencias",
    "Cierre",
  ],
  Trabajador: ["Resumen", "Mi asistencia", "Mi producción", "Capacitación"],
};
const icons = {
  Resumen: LayoutDashboard,
  Usuarios: UsersRound,
  Territorio: Layers3,
  "Cultivos y temporadas": Leaf,
  Cuadrillas: UsersRound,
  Asignaciones: CalendarDays,
  Reportes: BarChart3,
  Capacitación: PlayCircle,
};
export function Private({ user, exit, pwa }) {
  const [section, go] = useState("Resumen"),
    [s, set] = useState(null),
    [err, fail] = useState(""),
    [message, notice] = useState(""),
    [time, stamp] = useState(null),
    [mobile, open] = useState(false),
    [pending, setPending] = useState([]),
    [syncing, setSyncing] = useState(false);
  const seq = useRef(0),
    syncLock = useRef(false),
    online = pwa?.online ?? true;
  const refresh = useCallback(async () => {
    const i = ++seq.current;
    const data = await request("/panel");
    if (seq.current === i) {
      set(data);
      stamp(new Date());
      fail("");
    }
  }, []);
  const syncQueue = useCallback(async () => {
    if (user.rol !== "Jefe" || syncLock.current || !navigator.onLine) return;
    const items = await listQueuedHarvests(user.id);
    setPending(items);
    if (!items.length) return;
    syncLock.current = true;
    setSyncing(true);
    let synced = 0;
    try {
      for (const item of items) {
        try {
          await request("/cosechas", { method: "POST", body: item.payload });
          await removeQueuedHarvest(item.key);
          synced++;
        } catch (e) {
          if (e.network || e.status === 401) break;
          await markQueuedError(item.key, e.message);
        }
      }
      const left = await listQueuedHarvests(user.id);
      setPending(left);
      if (synced > 0) {
        notice(
          synced === 1
            ? "1 pesaje pendiente sincronizado con el servidor."
            : `${synced} pesajes pendientes sincronizados con el servidor.`,
        );
        await refresh().catch(() => {});
      }
    } finally {
      syncLock.current = false;
      setSyncing(false);
    }
  }, [user.id, user.rol, refresh]);
  const queueHarvest = useCallback(
    async (payload, label) => {
      await enqueueHarvest(user.id, payload, label);
      setPending(await listQueuedHarvests(user.id));
      fail("");
      notice(
        "Sin conexión: pesaje guardado en cola local. Se enviará automáticamente al volver la señal.",
      );
    },
    [user.id],
  );
  const discardQueued = useCallback(
    async (key) => {
      await removeQueuedHarvest(key);
      setPending(await listQueuedHarvests(user.id));
    },
    [user.id],
  );
  useEffect(() => {
    if (user.rol === "Jefe") {
      listQueuedHarvests(user.id).then(setPending);
    }
  }, [user.id, user.rol]);
  useEffect(() => {
    if (online && user.rol === "Jefe") {
      syncQueue();
    }
  }, [online, user.rol, syncQueue]);
  useEffect(() => {
    const read = () => {
      if (!navigator.onLine) return;
      refresh().catch((e) => {
        if (!e.network) fail(e.message);
      });
    };
    read();
    const t = setInterval(read, 15000);
    return () => {
      clearInterval(t);
      seq.current++;
    };
  }, [refresh]);
  const act = async (fn) => {
    try {
      await fn();
    } catch (e) {
      fail(e.message);
    }
  };
  async function save(path, body, method = "POST") {
    const r = await request(path, { body, method });
    notice("Operación registrada.");
    await refresh().catch(() =>
      fail("Registro guardado. No se pudo actualizar la vista."),
    );
    return r;
  }
  function select(v) {
    go(v);
    open(false);
    notice("");
    fail("");
  }
  const props = {
    s,
    save,
    act,
    section,
    user,
    go: select,
    pending,
    syncing,
    queueHarvest,
    syncQueue,
    discardQueued,
    online,
  };
  return (
    <div className="private">
      <aside className={mobile ? "side opened" : "side"}>
        <div className="brand">
          <img src="/marca.svg" alt="" />
          <span>
            Agro<strong>KODIT</strong>
          </span>
        </div>
        <small>{user.rol === "Jefe" ? "Jefe de cuadrilla" : user.rol}</small>
        <nav>
          {menus[user.rol].map((n) => {
            const I = icons[n] || ClipboardList;
            return (
              <button
                key={n}
                aria-current={section === n ? "page" : undefined}
                onClick={() => select(n)}
              >
                <I size={18} />
                {n}
              </button>
            );
          })}
        </nav>
        {pwa?.canInstall && (
          <button
            className="pwa-side-install"
            onClick={() => pwa.install()}
          >
            <Download size={17} /> Instalar app
          </button>
        )}
        <button onClick={exit}>
          <LogOut size={17} /> Cerrar sesión
        </button>
      </aside>
      <main className="work">
        <header className="worktop">
          <button
            className="mobnav"
            aria-label="Alternar menú"
            onClick={() => open(!mobile)}
          >
            {mobile ? <X /> : <Menu />}
          </button>
          <span>
            Plataforma <ChevronRight size={14} /> {section}
          </span>
          {!online && (
            <span className="netpill offline" role="status">
              <WifiOff size={14} /> Sin conexión
            </span>
          )}
          {pending.length > 0 && (
            <span className="netpill pending" role="status">
              <CloudUpload size={14} /> {pending.length} pendiente
              {pending.length > 1 ? "s" : ""}
            </span>
          )}
          <strong>{user.nombre}</strong>
        </header>
        <div className="workspace">
          <div className="worktitle">
            <div>
              <small>{s ? fecha(s.hoy) : "AgroKODIT"}</small>
              <h1>{section}</h1>
            </div>
            <button title="Actualizar datos" onClick={() => act(refresh)}>
              <RefreshCw size={15} />
              {time
                ? time.toLocaleTimeString("es-CL", {
                    timeZone: "America/Santiago",
                  })
                : "Actualizar"}
            </button>
          </div>
          {err && <p role="alert">{err}</p>}
          {message && <p role="status">{message}</p>}
          {!s ? (
            <p>Cargando datos del servidor…</p>
          ) : (
            <div className="stack" key={section}>
              {section === "Resumen" ? (
                <Dashboard {...props} />
              ) : section === "Usuarios" ? (
                <Users {...props} />
              ) : ["Territorio", "Cultivos y temporadas"].includes(section) ? (
                <Catalog {...props} territory={section === "Territorio"} />
              ) : section === "Cuadrillas" ? (
                <Teams {...props} />
              ) : section === "Asignaciones" ? (
                <Plans {...props} />
              ) : section === "Reportes" ? (
                <Reports {...props} />
              ) : section === "Mi equipo" ? (
                <Workforce {...props} />
              ) : user.rol === "Trabajador" && section === "Capacitación" ? (
                <Training />
              ) : user.rol === "Trabajador" ? (
                <Personal {...props} />
              ) : (
                <Field {...props} />
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
