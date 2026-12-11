import { one } from "./repository.js";
const windowSql = (alias) =>
  `(${alias}.fecha >= COALESCE($3::date,'-infinity'::date) AND ${alias}.fecha <= COALESCE($4::date,'infinity'::date))`;
const crewScope =
  "($1='Administrador' OR ($1='Jefe' AND g.jefe=$2) OR ($1='Trabajador' AND $2 IN(b.trabajador1,b.trabajador2)))";
export async function workspace(c, u, f) {
  const admin = u.rol === "Administrador",
    worker = u.rol === "Trabajador";
  const who = [u.rol, u.id],
    args = [...who, f.desde || null, f.hasta || null];
  const state = { hoy: (await one(c, "SELECT CURRENT_DATE AS fecha")).fecha };
  const projections = [];
  const load = (key, connection, sql) => {
    if (!/^[a-z_]+$/.test(key)) throw Error("Proyeccion no permitida");
    projections.push(
      `(SELECT coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) FROM (${sql}) r) AS "${key}"`,
    );
  };
  load(
    "cuadrillas",
    c,
    `SELECT DISTINCT g.*,s.nombre AS responsable FROM cuadrilla g JOIN usuario s ON s.id=g.jefe LEFT JOIN collera b ON b.cuadrilla=g.id WHERE ${crewScope} ORDER BY g.id`,
    who,
  );
  load(
    "colleras",
    c,
    `SELECT b.*,w.nombre AS persona1,v.nombre AS persona2,g.nombre AS equipo FROM collera b JOIN cuadrilla g ON g.id=b.cuadrilla JOIN usuario w ON w.id=b.trabajador1 JOIN usuario v ON v.id=b.trabajador2 WHERE ${crewScope} ORDER BY b.id`,
    who,
  );
  if (admin) {
    load(
      "usuarios",
      c,
      "SELECT id,nombre,rut,correo,rol,activo FROM usuario ORDER BY nombre",
    );
    for (const k of ["predio", "huerto", "cuartel", "cultivo", "variedad"])
      load(k, c, "SELECT * FROM " + k + " ORDER BY nombre");
  }
  if (!worker) {
    for (const k of ["temporada", "labor"])
      load(k, c, "SELECT * FROM " + k + " ORDER BY nombre");
    load(
      "territorio",
      c,
      `SELECT q.id,q.nombre,q.hectareas,h.nombre AS huerto,p.nombre AS predio,k.nombre AS variedad,q.huerto AS huerto_id,h.predio AS predio_id FROM cuartel q JOIN huerto h ON h.id=q.huerto JOIN predio p ON p.id=h.predio JOIN variedad k ON k.id=q.variedad ORDER BY p.nombre,h.nombre,q.nombre`,
    );
  }
  load(
    "asignaciones",
    c,
    `SELECT a.*,j.fecha,j.cierre,j.temporada,l.nombre AS tarea,l.es_cosecha,b.nombre AS pareja,q.nombre AS sector,g.nombre AS equipo,p.nombre AS predio,h.nombre AS huerto,v.nombre AS variedad FROM asignacion a JOIN jornada j ON j.id=a.jornada JOIN collera b ON b.id=a.collera JOIN cuadrilla g ON g.id=a.cuadrilla JOIN labor l ON l.id=a.labor JOIN cuartel q ON q.id=a.cuartel JOIN huerto h ON h.id=q.huerto JOIN predio p ON p.id=h.predio JOIN variedad v ON v.id=q.variedad WHERE ${crewScope} AND ${windowSql("j")} ORDER BY j.fecha DESC,a.inicio,a.id`,
    args,
  );
  load(
    "asistencias",
    c,
    `SELECT a.id,a.jornada,a.trabajador,a.entrada,a.salida,a.horas,a.ausente,a.firmado,j.fecha,j.temporada,j.cuadrilla,w.nombre AS persona,g.nombre AS equipo,b.id AS collera,b.nombre AS pareja,
 CASE WHEN a.entrada>j.entrada_prevista THEN round(extract(epoch FROM (a.entrada-j.entrada_prevista))/60) ELSE 0 END AS atraso_min,
 greatest(0,a.horas-j.horas_previstas) AS horas_sobre_plan
 FROM asistencia a JOIN jornada j ON j.id=a.jornada JOIN cuadrilla g ON g.id=j.cuadrilla JOIN usuario w ON w.id=a.trabajador JOIN collera b ON b.cuadrilla=g.id AND w.id IN(b.trabajador1,b.trabajador2)
 WHERE ($1='Administrador' OR ($1='Jefe' AND g.jefe=$2) OR ($1='Trabajador' AND a.trabajador=$2)) AND ${windowSql("j")} ORDER BY j.fecha DESC,w.nombre`,
    args,
  );
  const basic = worker
    ? "s.id,s.fecha,s.folio,s.jornada,s.collera,s.calidad,s.neto,s.foto->>'collera' AS pareja,CASE WHEN s.trabajador1=$2 THEN s.aporte1 ELSE s.aporte2 END AS personal"
    : "s.*,j.temporada,n.motivo";
  load(
    "pesajes",
    c,
    `SELECT ${basic},n.id IS NOT NULL AS anulado FROM cosecha s JOIN jornada j ON j.id=s.jornada JOIN cuadrilla g ON g.id=s.cuadrilla LEFT JOIN anulacion n ON n.cosecha=s.id WHERE ($1='Administrador' OR ($1='Jefe' AND g.jefe=$2 AND s.jefe=$2) OR ($1='Trabajador' AND $2 IN(s.trabajador1,s.trabajador2))) AND ${windowSql("s")} ORDER BY s.id DESC`,
    args,
  );
  if (!worker) {
    load(
      "jornadas",
      c,
      `SELECT j.*,g.nombre AS equipo FROM jornada j JOIN cuadrilla g ON g.id=j.cuadrilla WHERE ($1='Administrador' OR g.jefe=$2 AND j.jefe=$2) AND ${windowSql("j")} ORDER BY j.fecha DESC,j.id DESC`,
      args,
    );
    for (const [key, table] of [
      ["faenas", "faena"],
      ["incidencias", "incidencia"],
    ]) {
      load(
        key,
        c,
        `SELECT x.*,a.jornada,j.fecha,q.nombre AS sector,b.nombre AS pareja,l.nombre AS tarea FROM ${table} x JOIN asignacion a ON a.id=x.asignacion JOIN jornada j ON j.id=a.jornada JOIN cuadrilla g ON g.id=j.cuadrilla JOIN cuartel q ON q.id=a.cuartel JOIN collera b ON b.id=a.collera JOIN labor l ON l.id=a.labor WHERE ($1='Administrador' OR g.jefe=$2 AND j.jefe=$2) AND ${windowSql("j")} ORDER BY x.id DESC`,
        args,
      );
    }
  }
  const rows = await one(c, "SELECT " + projections.join(","), args);
  return { ...state, ...rows };
}
export async function auditRows(c, f) {
  const row = await one(
    c,
    "CALL extraer_auditoria($1::date, $2::date, NULL::jsonb)",
    [f.desde || null, f.hasta || null],
  );
  return row.datos;
}
