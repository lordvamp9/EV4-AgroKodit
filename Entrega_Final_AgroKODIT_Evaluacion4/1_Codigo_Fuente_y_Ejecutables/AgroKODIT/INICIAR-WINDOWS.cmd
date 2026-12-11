@echo off
setlocal
cd /d "%~dp0"
echo Abre http://127.0.0.1:3001 en el navegador cuando el servidor este listo.
echo Conserva esta ventana abierta. Para detener: Ctrl+C.
call npm start
pause
