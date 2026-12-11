// Los nombres de tabla y columna proceden exclusivamente del catálogo del servidor.
export const all = async (c, sql, args = []) => (await c.query(sql, args)).rows;
export const one = async (c, sql, args = []) => (await all(c, sql, args))[0];
export function insert(c, table, fields) {
  const keys = Object.keys(fields);
  return one(
    c,
    "INSERT INTO " +
      table +
      " (" +
      keys.join(",") +
      ") VALUES (" +
      keys.map((_, i) => "$" + (i + 1)).join(",") +
      ") RETURNING *",
    Object.values(fields),
  );
}
export function update(c, table, id, fields) {
  const keys = Object.keys(fields);
  return one(
    c,
    "UPDATE " +
      table +
      " SET " +
      keys.map((k, i) => k + "=$" + (i + 2)).join(",") +
      " WHERE id=$1 RETURNING *",
    [id, ...Object.values(fields)],
  );
}
export const repo = {
  byId: (c, t, id) => one(c, "SELECT * FROM " + t + " WHERE id=$1", [id]),
  account: (c, id) =>
    one(c, "SELECT id,nombre,rol,activo,version FROM usuario WHERE id=$1", [
      id,
    ]),
  email: (c, v) => one(c, "SELECT * FROM usuario WHERE correo=$1", [v]),
  lock: (c) => c.query("SELECT pg_advisory_xact_lock(821422)"),
  audit: (c, u, accion, recurso, detalle = {}) =>
    insert(c, "auditoria", { actor: u, accion, recurso, detalle }),
  today: async (c) => (await one(c, "SELECT CURRENT_DATE AS hoy")).hoy,
  teamMembers: (c, id) =>
    all(c, "SELECT * FROM collera WHERE cuadrilla=$1 ORDER BY id", [id]),
  userBusy: (c, id) =>
    one(
      c,
      "SELECT 1 FROM membresia WHERE trabajador=$1 UNION ALL SELECT 1 FROM cuadrilla WHERE jefe=$1 AND estado<>'Archivada' LIMIT 1",
      [id],
    ),
  openDays: (c, id) =>
    one(
      c,
      "SELECT 1 FROM jornada WHERE cuadrilla=$1 AND cierre IS NULL LIMIT 1",
      [id],
    ),
  archiveMembers: (c, id) =>
    c.query(
      "DELETE FROM membresia WHERE collera IN (SELECT id FROM collera WHERE cuadrilla=$1)",
      [id],
    ),
  dayForPlan: (c, p) =>
    one(c, "SELECT * FROM jornada WHERE cuadrilla=$1 AND fecha=$2", [
      p.cuadrilla,
      p.fecha,
    ]),
  collision: (c, j, p, pairs) =>
    one(
      c,
      "SELECT 1 FROM asignacion WHERE jornada=$1 AND collera=ANY($2::int[]) AND inicio<$3 AND fin>$4 LIMIT 1",
      [j, pairs, p.fin, p.inicio],
    ),
  membership: (c, j, w) =>
    one(
      c,
      "SELECT 1 FROM collera WHERE cuadrilla=$1 AND $2 IN(trabajador1,trabajador2)",
      [j.cuadrilla, w],
    ),
  marks: (c, j) =>
    all(c, "SELECT * FROM asistencia WHERE jornada=$1 ORDER BY id", [j]),
  faenaOverlap: (c, a, p) =>
    one(c, "SELECT 1 FROM faena WHERE asignacion=$1 AND inicio<$2 AND fin>$3", [
      a,
      p.fin,
      p.inicio,
    ]),
  previous: (c, key) =>
    one(c, "SELECT * FROM cosecha WHERE operacion=$1", [key]),
  trace: (c, id) =>
    one(
      c,
      `SELECT a.*,j.fecha,j.jefe,j.temporada,j.cierre,g.jefe AS jefe_actual,t.inicio AS temporada_inicio,t.fin AS temporada_fin,CURRENT_DATE AS hoy,
 (SELECT count(*)::int FROM asistencia m WHERE m.jornada=j.id AND m.trabajador IN(b.trabajador1,b.trabajador2) AND NOT m.ausente) AS presentes,
 b.trabajador1,b.trabajador2,h.predio,q.huerto,q.variedad,q.hectareas,l.es_cosecha,
 jsonb_build_object('cuadrilla',g.nombre,'collera',b.nombre,'trabajador1',w.nombre,'trabajador2',v.nombre,'cuartel',q.nombre,'huerto',h.nombre,'predio',p.nombre,'variedad',k.nombre,'jefe',s.nombre) AS foto
 FROM asignacion a JOIN jornada j ON j.id=a.jornada JOIN temporada t ON t.id=j.temporada JOIN cuadrilla g ON g.id=a.cuadrilla JOIN collera b ON b.id=a.collera JOIN usuario w ON w.id=b.trabajador1 JOIN usuario v ON v.id=b.trabajador2 JOIN usuario s ON s.id=j.jefe JOIN cuartel q ON q.id=a.cuartel JOIN huerto h ON h.id=q.huerto JOIN predio p ON p.id=h.predio JOIN variedad k ON k.id=q.variedad JOIN labor l ON l.id=a.labor WHERE a.id=$1`,
      [id],
    ),
  missing: (c, j) =>
    one(
      c,
      `SELECT
 (SELECT count(*) FROM collera WHERE cuadrilla=$2)*2-(SELECT count(*) FROM asistencia WHERE jornada=$1 AND firmado IS NOT NULL) pendientes,
 (SELECT count(*) FROM asignacion a WHERE jornada=$1 AND NOT EXISTS(SELECT 1 FROM faena f WHERE f.asignacion=a.id)) sin_faena,
 (SELECT count(*) FROM asignacion a JOIN labor l ON l.id=a.labor WHERE jornada=$1 AND l.es_cosecha AND NOT EXISTS(SELECT 1 FROM cosecha s WHERE s.asignacion=a.id AND NOT EXISTS(SELECT 1 FROM anulacion n WHERE n.cosecha=s.id))) sin_pesaje`,
      [j.id, j.cuadrilla],
    ),
  attendancePresent: (c, a) =>
    one(
      c,
      `SELECT count(*)::int n FROM asistencia WHERE jornada=$1 AND trabajador IN($2,$3) AND NOT ausente`,
      [a.jornada, a.trabajador1, a.trabajador2],
    ),
  file: (c, key) => one(c, "SELECT * FROM archivo WHERE clave=$1", [key]),
  anyDay: (c, id) =>
    one(c, "SELECT 1 FROM jornada WHERE temporada=$1 LIMIT 1", [id]),
};
