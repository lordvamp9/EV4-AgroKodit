import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { ArrowLeft, ArrowRight, Eye, EyeOff } from "lucide-react";
import { Public, Brand } from "./pages/Public";
import { Private } from "./pages/Private";
import { session, request } from "./api";
import { registerPwa, usePwa } from "./pwa";
import "./style.css";
registerPwa();
function Login({ enter }) {
  const [err, error] = useState(""),
    [busy, wait] = useState(false),
    [show, view] = useState(false);
  async function login(e) {
    e.preventDefault();
    wait(true);
    error("");
    try {
      const s = await request("/login", {
        method: "POST",
        body: Object.fromEntries(new FormData(e.currentTarget)),
      });
      session(s.token);
      enter(s.user);
      location.hash = "panel";
    } catch (x) {
      error(x.message);
    } finally {
      wait(false);
    }
  }
  return (
    <main className="login">
      <div className="loginbox">
        <Brand />
        <a className="back" href="#inicio">
          <ArrowLeft size={15} /> Volver al inicio
        </a>
        <h1>Iniciar sesión</h1>
        <p>Ingresa con la cuenta asignada a tu equipo.</p>
        <form onSubmit={login}>
          <label>
            Correo electrónico
            <input
              name="correo"
              type="email"
              autoComplete="username"
              required
            />
          </label>
          <label>
            Contraseña
            <div className="password">
              <input
                name="password"
                type={show ? "text" : "password"}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}
                onClick={() => view(!show)}
              >
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </label>
          {err && <p role="alert">{err}</p>}
          <button className="button dark" disabled={busy}>
            {busy ? "Ingresando…" : "Ingresar"} <ArrowRight size={17} />
          </button>
        </form>
      </div>
    </main>
  );
}
function App() {
  const [user, enter] = useState(null),
    [hash, change] = useState(location.hash),
    pwa = usePwa();
  function exit() {
    session("");
    enter(null);
    location.hash = "acceso";
  }
  useEffect(() => {
    const nav = () => change(location.hash);
    onhashchange = nav;
    window.addEventListener("sesion-vencida", exit);
    return () => {
      onhashchange = null;
      window.removeEventListener("sesion-vencida", exit);
    };
  }, []);
  useEffect(() => {
    if (!["#acceso", "#panel"].includes(hash))
      document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);
  if (user && hash === "#panel")
    return <Private user={user} exit={exit} pwa={pwa} />;
  if (["#acceso", "#panel"].includes(hash)) return <Login enter={enter} />;
  return <Public pwa={pwa} />;
}
createRoot(document.getElementById("root")).render(<App />);
