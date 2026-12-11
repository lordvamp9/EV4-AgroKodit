# AgroKODIT para evaluación

Este proyecto es la versión Main. Usa PostgreSQL en Aiven y conserva su configuración de conexión y certificado en server/.env y server/ca.pem. Los dos computadores trabajan sobre la misma base de datos; los cambios se verán en ambos. El archivo .env contiene credenciales: comparte este paquete solamente con el equipo de trabajo.

## Instalación en Windows

1. Instala Node.js 24 LTS desde https://nodejs.org/ y reinicia la terminal si ya estaba abierta. Se requiere internet para instalar dependencias y acceder a Aiven.
2. Extrae completamente el ZIP en una carpeta con permisos de escritura. No ejecutes los archivos desde dentro del ZIP.
3. Ejecuta INSTALAR-WINDOWS.cmd. Instala dependencias, compila y comprueba Aiven y el equipo. Espera el mensaje de instalación verificada.
4. Ejecuta INICIAR-WINDOWS.cmd. Mantén abierta la ventana y entra en http://127.0.0.1:3001 con Edge o Chrome. Para detener, usa Ctrl+C en esa ventana.
5. Accede con admin@agrokodit.test, jefe@agrokodit.test o trabajador1@agrokodit.test. La contraseña compartida de demostración está en la variable DEMO_PASSWORD de server/.env. Existen trabajadores 1 al 4.

Los archivos `.cmd` son asistentes para Windows que ejecutan comandos de **Node.js y npm**. `INSTALAR-WINDOWS.cmd` instala las dependencias del proyecto con npm, compila la interfaz y comprueba la conexión; `INICIAR-WINDOWS.cmd` usa npm para arrancar el servidor Node.js que sirve la aplicación. Node.js debe instalarse primero: estos archivos no lo instalan por sí solos.

No ejecutes npm run demo ni migraciones para la presentación: la base Aiven ya está inicializada. No necesitas PostgreSQL ni Docker instalados. Si la conexión falla, revisa internet, que Aiven esté activo y que server/ca.pem y server/.env estén junto al proyecto. El plan gratuito puede detenerse tras inactividad. Si el puerto 3001 está ocupado, configura otro PORT en server/.env y usa ese mismo puerto en el navegador.

## Checklist de evaluación

- [x] Interfaces para administrador, jefe y trabajador; página adaptable y navegación probadas en Edge.
- [x] Arquitectura React, API Express, servicios, repositorios y PostgreSQL.
- [x] Autenticación, roles, validaciones, TLS con certificado y pruebas de integridad; auditoría npm de dependencias de ejecución sin vulnerabilidades conocidas al momento de la prueba.
- [x] PostgreSQL en Aiven y siete migraciones aplicadas.
- [x] Procedimiento almacenado extraer_auditoria mediante CALL, usado por reporte y CSV.
- [x] Recorrido completo de jornada por API y formularios en base temporal, con pesajes, comprobantes y cierre.
- [x] Respaldo y restauración probados en Aiven comparando 25 tablas; en este equipo se usó PostgreSQL 18 mediante WSL.
- [x] En una prueba el pesaje tardó 1,37 s y diez consultas simultáneas un máximo de 1,87 s. La latencia depende de la red.
- [ ] Instalar y comprobar este paquete en el computador de presentación; conservar server/.local/verificacion-equipo.json como evidencia.
- [ ] Configurar Backblaze B2 y comprobar carga y recuperación. Esta tarea queda a cargo de otra persona. Mientras tanto STORAGE_DRIVER=local: los comprobantes y reportes se guardan en server/.local/files del computador que los genera, por lo que no se comparten entre equipos.
- [ ] Verificar impresora y escáner si se utilizarán; no se ha medido disponibilidad durante una temporada completa.

La matriz y los límites de las pruebas se detallan en docs/PAUTA-EVALUACION.md. Los originales DOCX están incluidos. La calificación final corresponde al evaluador.

## Prompt para un agente de IA

```text
Configura este proyecto AgroKODIT en este Windows para la presentación. Lee el README y docs/PAUTA-EVALUACION.md; comprueba Node.js 24 LTS e internet; instala las dependencias, compila la interfaz y verifica la conexión segura a Aiven con el .env y ca.pem incluidos. Inicia la aplicación en 127.0.0.1:3001 y verifica la página y el acceso al panel. La base Aiven es compartida y ya está inicializada: conserva sus datos y no ejecutes demo, migraciones ni reinicializaciones sin una necesidad justificada. No publiques las credenciales. B2 queda pendiente para otra persona. Informa las pruebas y cualquier bloqueo.
```
