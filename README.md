<p align="center">
  <a href="https://agrokodit.vercel.app/">
    <img src="docs/images/banner-agrokodit.png" alt="AgroKODIT — Plataforma Web Progresiva de Gestión Agrícola" width="100%" />
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-18.3-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React 18.3" />
  <img src="https://img.shields.io/badge/Node.js-24%20LTS-1E3A2F?style=for-the-badge&logo=node.js&logoColor=5FA04E" alt="Node.js 24 LTS" />
  <img src="https://img.shields.io/badge/Express-4.21-163E2A?style=for-the-badge&logo=express&logoColor=FFFFFF" alt="Express 4" />
  <img src="https://img.shields.io/badge/PostgreSQL_18.7-Aiven_Cloud-336791?style=for-the-badge&logo=postgresql&logoColor=FFFFFF" alt="PostgreSQL 18.7 Aiven Cloud" />
  <img src="https://img.shields.io/badge/Backblaze_B2-Private_S3-E21E29?style=for-the-badge&logo=backblaze&logoColor=FFFFFF" alt="Backblaze B2 Private S3" />
  <br />
  <img src="https://img.shields.io/badge/Vercel-HTTPS_Serverless-000000?style=for-the-badge&logo=vercel&logoColor=FFFFFF" alt="Vercel" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-3.4-0F172A?style=for-the-badge&logo=tailwindcss&logoColor=38BDF8" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/PWA-Offline_Queue-163E2A?style=for-the-badge&logo=pwa&logoColor=D4F59E" alt="PWA Offline" />
  <img src="https://img.shields.io/badge/Tests-6%2F6_Passing-15803D?style=for-the-badge&logo=checkmarx&logoColor=FFFFFF" alt="Tests Passing" />
  <img src="https://img.shields.io/badge/License-All_Rights_Reserved-991B1B?style=for-the-badge&logo=creativecommons&logoColor=FFFFFF" alt="All Rights Reserved" />
</p>

<p align="center">
  <a href="https://agrokodit.vercel.app/"><strong>Abrir Sitio en Producción</strong></a>
  &nbsp;·&nbsp;
  <a href="https://agrokodit.vercel.app/api/salud">Estado API</a>
  &nbsp;·&nbsp;
  <a href="#galería-visual">Galería Visual</a>
  &nbsp;·&nbsp;
  <a href="#arquitectura-y-seguridad">Arquitectura</a>
  &nbsp;·&nbsp;
  <a href="#estructura-del-código">Código</a>
  &nbsp;·&nbsp;
  <a href="#licencia">Licencia</a>
</p>

---

## Galería Visual

Interfaz **PWA instalable** diseñada para oficina y terreno agrícola: estética editorial verde bosque/menta de alto contraste bajo luz solar, segregación estricta en **3 roles**, cola offline de pesajes con `IndexedDB + UUID`, comprobantes imprimibles **Code 39** y guía visual de capacitación disponible sin conexión.

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/images/01-inicio-pwa.png" alt="AgroKODIT — Portada Pública y PWA Instalable" width="100%" /><br />
      <strong>Inicio &amp; PWA Instalable</strong> — Portada pública y acceso directo en móvil o escritorio
    </td>
    <td align="center" width="50%">
      <img src="docs/images/02-acceso-seguro.png" alt="AgroKODIT — Inicio de Sesión Seguro" width="100%" /><br />
      <strong>Acceso Seguro</strong> — Autenticación JWT HS256 almacenado únicamente en memoria RAM
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/images/03-pesajes-terreno.png" alt="AgroKODIT — Control de Colleras y Pesajes en Terreno" width="100%" /><br />
      <strong>Operación en Terreno</strong> — Colleras activas, pesajes de jornada y anulación trazable
    </td>
    <td align="center" width="50%">
      <img src="docs/images/04-capacitacion-terreno.png" alt="AgroKODIT — Módulo de Capacitación Offline" width="100%" /><br />
      <strong>Capacitación Offline</strong> — Guía visual y técnica de cosecha manual exclusiva para trabajadores
    </td>
  </tr>
</table>

<p align="center">
  <img src="docs/images/05-comprobante-code39.png" alt="AgroKODIT — Comprobante Oficial de Pesaje con Código de Barras Code 39" width="84%" /><br />
  <strong>Comprobante Oficial de Pesaje &amp; Código de Barras Code 39</strong> — Folio único inmutable respaldado en Backblaze B2 privado bajo <code>CSP sandbox</code>
</p>

---

## Arquitectura y Seguridad

```mermaid
flowchart LR
    A["Navegador / PWA Instalada<br/>(Service Worker + IndexedDB)"] --> B["Vercel Edge & Serverless<br/>(HTTPS Mismo Origen)"]
    B --> C["Express 4 API + Joi<br/>(JWT RAM + RBAC)"]
    C --> D["CDN Estático<br/>(React 18 · Tailwind · MP4)"]
    C --> E[("Aiven PostgreSQL 18.7<br/>(TLS + CA · 25 Tablas · 3FN)")]
    C --> F["Backblaze B2 Privado<br/>(S3 / AWS SigV4 · SSE-B2)"]
    C --> G["Generador Code 39<br/>(Comprobante CSP Sandbox)"]
    C --> H["SP extraer_auditoria<br/>(CALL + CSV Sanitizado)"]
```

- **Infraestructura Cloud & Protección de Secretos:** Desplegado en **Vercel** (frontend CDN + función serverless `api/index.js` en el mismo origen HTTPS), conectado a **Aiven PostgreSQL 18.7** con TLS `verify-full` + certificado CA y **Backblaze B2** privado (AWS SigV4). Toda credencial (`DATABASE_URL`, `PG_CA_CERT_BASE64`, `JWT_SECRET`, `B2_KEY_ID`, `B2_APPLICATION_KEY`) se gestiona exclusivamente por variables de entorno cifradas y está excluida del repositorio mediante `.gitignore` y `.vercelignore`.
- **Endurecimiento OWASP ASVS & Ley N° 21.719:** Contraseñas con `bcrypt 6` (10 rondas), sesiones **JWT HS256 (8 h)** únicamente en memoria RAM (sin `localStorage`), revocación inmediata por `version`, control de acceso por rol (`HTTP 403`), 100 % consultas SQL parametrizadas, triggers nativos de inmutabilidad (`SQL 55000` → `HTTP 423`), sanitización CSV contra inyección de fórmulas y privacidad estricta de producción individual.
- **Resiliencia en Terreno:** Service Worker nativo que cachea la interfaz y el material de capacitación sin almacenar nunca `/api/*`, acompañado de cola offline de pesajes en `IndexedDB` con clave idempotente `UUID` para evitar duplicados al recuperar señal rural.
- **Calidad Verificada:** Suite automatizada con `6/6` pruebas unitarias + `4/4` bloques de integración (27 casos), `0` vulnerabilidades en dependencias de producción (`npm audit --omit=dev`), pesaje cloud en `1,37 s` y respaldo/restauración verificada `25/25` tablas con `SHA-256`.

---

## Estructura del Código

```text
EV4-AgroKodit/
├── docs/images/                                              # Banner y capturas de la galería visual
├── Entrega_Final_AgroKODIT_Evaluacion4/
│   ├── 1_Codigo_Fuente_y_Ejecutables/AgroKODIT/
│   │   ├── api/                                              # Entrypoint serverless para Vercel (api/index.js)
│   │   ├── client/                                           # Frontend React 18 + Vite + Tailwind + PWA (SW/IndexedDB)
│   │   ├── server/
│   │   │   ├── migrations/                                   # 7 migraciones SQL versionadas (001–007)
│   │   │   ├── scripts/                                      # Migración, verificación cloud y respaldo SHA-256
│   │   │   ├── src/                                          # Arquitectura MVC: config, controllers, middlewares, models, services, validators
│   │   │   ├── tests/                                        # Pruebas unitarias (domain) e integración end-to-end
│   │   │   └── .env.example                                  # Plantilla segura sin credenciales reales
│   │   └── vercel.json                                       # Configuración de despliegue HTTPS, headers PWA y rewrites
│   └── 2_Script_Base_de_Datos/                               # Esquema completo consolidado y migraciones SQL
├── Presentacion_Final_AgroKODIT.pptx                         # Presentación ejecutiva de evaluación final
├── .gitignore                                                # Bloqueo estricto de .env, certificados .pem, dumps y claves
└── LICENSE                                                   # Licencia propietaria (Todos los derechos reservados)
```

---

## Roles y Módulos del Sistema

| Rol | Alcance Operativo | Módulos y Capacidades Clave | Restricción RBAC |
| :--- | :--- | :--- | :--- |
| **Administrador** | Oficina y gestión global | Usuarios y roles (RUT mod-11), territorio (`Predio → Huerto → Cuartel`), cuadrillas, colleras, asignaciones y 10 reportes + exportación CSV (`CALL extraer_auditoria`). | No registra asistencia/pesajes ni cierra jornadas (`HTTP 403`). |
| **Jefe de Cuadrilla** | Operación en terreno | Resumen en vivo, asistencia firmada (`SHA-256`), labores, incidencias, pesaje rápido (`+18/+20/+250/+400 kg`), cola offline `UUID`, comprobante **Code 39** y cierre de jornada. | No gestiona usuarios/colleras ni ve otras cuadrillas (`HTTP 403`). |
| **Trabajador** | Solo lectura + Capacitación | Resumen diario de asignación, historial personal de asistencia, producción de su collera (con privacidad Ley 21.719) y módulo exclusivo **Capacitación** (video MP4 + lámina offline). | Bloqueo total de escritura y acceso a datos ajenos (`HTTP 403`). |

> [!NOTE]
> Por políticas de seguridad, ninguna credencial de acceso, clave de API, certificado TLS (`ca.pem`) ni cadena de conexión se incluye en este repositorio. Para entornos autorizados, consulta la plantilla [`server/.env.example`](Entrega_Final_AgroKODIT_Evaluacion4/1_Codigo_Fuente_y_Ejecutables/AgroKODIT/server/.env.example).

---

## Licencia

> [!CAUTION]
> **Copyright © 2026 Equipo de Desarrollo AgroKODIT — Andrés Muñoz (`vamp9`), Tabita Molina y Constanza Dumulef.**
>
> **Todos los derechos reservados (All Rights Reserved).** Queda estrictamente prohibido utilizar, copiar, reproducir, modificar, distribuir, publicar o desplegar el código fuente, los scripts de base de datos o cualquier componente de este repositorio, total o parcialmente, sin la autorización previa, expresa y por escrito del equipo de desarrollo. Consulta el archivo [`LICENSE`](./LICENSE) para el detalle completo.
