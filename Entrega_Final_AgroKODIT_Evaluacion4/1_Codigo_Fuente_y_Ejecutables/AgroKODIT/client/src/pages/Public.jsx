import React, { useState } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  ArrowDown,
  Layers3,
  UsersRound,
  ClipboardList,
  ScanLine,
  Menu,
  X,
  MapPin,
  Rows3,
  Sprout,
  ChevronRight,
  ChartNoAxesColumnIncreasing,
  UserRoundCheck,
  Fingerprint,
  Download,
} from "lucide-react";
export function Brand() {
  return (
    <a href="#inicio" className="brand" aria-label="AgroKODIT, inicio">
      <img src="/marca.svg" alt="" />
      <span>
        Agro<strong>KODIT</strong>
      </span>
    </a>
  );
}
const modules = [
  [
    Layers3,
    "Territorio agrícola",
    "Organiza predios, huertos y cuarteles con sus cultivos, variedades y superficies.",
  ],
  [
    UsersRound,
    "Cuadrillas y colleras",
    "Conforma equipos, asigna responsables y planifica las labores en cada cuartel.",
  ],
  [
    ClipboardList,
    "Jornada de campo",
    "Registra asistencia, horarios, faenas e incidencias y valida el cierre del día.",
  ],
  [
    ScanLine,
    "Cosecha y trazabilidad",
    "Vincula cada pesaje a su origen, calidad, merma y equipo mediante un folio único.",
  ],
];
export function Public({ pwa }) {
  const [nav, setNav] = useState(false);
  return (
    <div className="public">
      <header className="top">
        <div className="wrap nav">
          <Brand />
          <button
            className="mobnav"
            aria-label="Abrir navegación"
            aria-expanded={nav}
            onClick={() => setNav(!nav)}
          >
            {nav ? <X /> : <Menu />}
          </button>
          <nav className={nav ? "show" : ""} onClick={() => setNav(false)}>
            <a href="#plataforma">Plataforma</a>
            <a href="#modulos">Módulos</a>
            <a href="#roles">Roles de acceso</a>
          </nav>
          <a className="button dark" href="#acceso">
            Iniciar sesión <ArrowUpRight size={16} />
          </a>
        </div>
      </header>
      <main>
        <section className="hero" id="plataforma">
          <div className="wrap herobody">
            <div className="eyebrow pale">
              <span className="rule" /> GESTIÓN AGRÍCOLA
            </div>
            <h1>
              El campo,
              <br />
              <em>en orden.</em>
            </h1>
            <p>
              Conecta tu territorio, tus cuadrillas y cada kilo de cosecha en un
              solo lugar.
            </p>
            <div className="herolinks">
              <a className="button mint" href="#acceso">
                Ingresar a la plataforma <ArrowUpRight size={18} />
              </a>
              {pwa?.canInstall && (
                <button
                  type="button"
                  className="button pwa-install"
                  onClick={() => pwa.install()}
                >
                  <Download size={16} /> Instalar app
                </button>
              )}
              <a className="lightlink" href="#modulos">
                Explorar módulos <ArrowDown size={16} />
              </a>
            </div>
            <div className="caption">
              <MapPin size={15} /> Valle Central de Chile <span> / </span>{" "}
              Huertos frutales
            </div>
          </div>
        </section>
        <section className="wrap moduleSection" id="modulos">
          <div className="eyebrow">
            <span className="rule" /> MÓDULOS DEL SISTEMA
          </div>
          <div className="sectitle">
            <h2>La operación de campo</h2>
            <p>
              Desde la planificación del terreno hasta el último pesaje de la
              jornada.
            </p>
          </div>
          <div className="cards">
            {modules.map(([Icon, title, desc]) => (
              <article key={title}>
                <div className="ico">
                  <Icon size={25} />
                </div>
                <h3>{title}</h3>
                <p>{desc}</p>
              </article>
            ))}
          </div>
        </section>
        <section className="roleSection" id="roles">
          <div className="wrap rolegrid">
            <div>
              <div className="eyebrow">
                <span className="rule" /> ROLES DE ACCESO
              </div>
              <h2>
                Una vista para
                <br />
                cada persona.
              </h2>
              <p>
                Planifica desde la oficina y registra la jornada desde el
                teléfono, directamente en el cuartel.
              </p>
            </div>
            <div className="rolelist">
              {[
                [
                  ChartNoAxesColumnIncreasing,
                  "Administrador",
                  "Configura el campo y consulta reportes de toda la operación.",
                ],
                [
                  UserRoundCheck,
                  "Jefe de cuadrilla",
                  "Registra actividades, valida asistencia y supervisa la meta diaria.",
                ],
                [
                  Fingerprint,
                  "Trabajador",
                  "Consulta tu asignación, tus horas y la producción de tu collera.",
                ],
              ].map(([I, n, d]) => (
                <div key={n}>
                  <I />
                  <section>
                    <h3>{n}</h3>
                    <p>{d}</p>
                  </section>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
      <footer className="wrap foot">
        <Brand />
        <span>Gestión de operaciones agrícolas</span>
        <a href="#acceso">
          Acceso a la plataforma <ArrowUpRight size={14} />
        </a>
      </footer>
    </div>
  );
}
