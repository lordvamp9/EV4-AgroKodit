import bcrypt from "bcrypt";
import { randomUUID } from "node:crypto";
import { repo, insert, update } from "../models/repository.js";
import { checkWeight, ensure, fingerprint } from "./domain.js";
import { catalog } from "../validators/input.js";
const get = async (c, t, id) => {
  const r = await repo.byId(c, t, id);
  ensure(r, "Registro inexistente.", 404);
  return r;
};
const validPerson = async (c, id, role) => {
  const u = await get(c, "usuario", id);
  ensure(
    u.activo && u.rol === role,
    "La persona debe estar activa y tener el rol " + role + ".",
  );
};
const publicUser = ({ hash, version, ...user }) => user;
async function scope(c, u, team) {
  const t = await get(c, "cuadrilla", team);
  ensure(
    u.rol === "Administrador" || t.jefe === u.id,
    "Esta cuadrilla pertenece a otro jefe.",
    403,
  );
  return t;
}
async function currentSeason(c, id, fecha) {
  const season = await get(c, "temporada", id),
    today = await repo.today(c);
  ensure(
    season.fin >= today && fecha >= season.inicio && fecha <= season.fin,
    "La temporada está finalizada o la fecha queda fuera de ella.",
    423,
  );
}
async function day(c, u, id) {
  const j = await get(c, "jornada", id);
  await scope(c, u, j.cuadrilla);
  ensure(
    u.rol === "Administrador" || j.jefe === u.id,
    "La jornada pertenece a otro responsable.",
    403,
  );
  ensure(!j.cierre, "La jornada ya está cerrada.", 423);
  await currentSeason(c, j.temporada, j.fecha);
  ensure(j.fecha <= (await repo.today(c)), "La jornada todavía no comienza.");
  return j;
}
async function assignment(c, u, id) {
  const a = await repo.trace(c, id);
  ensure(a, "Asignación inexistente.", 404);
  // La lectura reúne los mismos controles de day bajo el bloqueo transaccional.
  ensure(
    u.rol === "Administrador" || a.jefe_actual === u.id,
    "Esta cuadrilla pertenece a otro jefe.",
    403,
  );
  ensure(
    u.rol === "Administrador" || a.jefe === u.id,
    "La jornada pertenece a otro responsable.",
    403,
  );
  ensure(!a.cierre, "La jornada ya está cerrada.", 423);
  ensure(
    a.temporada_fin >= a.hoy &&
      a.fecha >= a.temporada_inicio &&
      a.fecha <= a.temporada_fin,
    "La temporada está finalizada o la fecha queda fuera de ella.",
    423,
  );
  ensure(a.fecha <= a.hoy, "La jornada todavía no comienza.");
  return a;
}
export async function run(c, u, action, p, id) {
  await repo.lock(c);
  const account = await repo.account(c, u.id);
  ensure(
    account?.activo && account.rol === u.rol && account.version === u.version,
    "La sesión ha cambiado.",
    401,
  );
  let result;
  if (Object.hasOwn(catalog, action)) {
    if (id) await get(c, action, id);
    if (action === "temporada") {
      ensure(
        p.fin >= p.inicio,
        "El término debe ser posterior al inicio.",
        400,
      );
      if (id)
        ensure(!(await repo.anyDay(c, id)), "La temporada ya tiene jornadas.");
    }
    if (id) {
      const old = await get(c, action, id);
      for (const field of [
        "huerto",
        "predio",
        "cultivo",
        "variedad",
        "es_cosecha",
      ])
        if (field in p)
          ensure(
            old[field] === p[field],
            "Una relación o tipo existente se conserva por trazabilidad.",
          );
    }
    result = id ? await update(c, action, id, p) : await insert(c, action, p);
  } else
    switch (action) {
      case "usuario":
      case "editarUsuario": {
        const { password, ...fields } = p;
        if (id) {
          const previous = await get(c, "usuario", id);
          ensure(
            id !== u.id || (fields.rol === previous.rol && fields.activo),
            "No puedes cambiar tu propio acceso.",
            403,
          );
          if (fields.rol !== previous.rol || !fields.activo)
            ensure(
              !(await repo.userBusy(c, id)),
              "Archiva o reasigna primero el equipo de esta persona.",
            );
          fields.version = previous.version + 1;
        }
        if (password) fields.hash = await bcrypt.hash(password, 10);
        result = publicUser(
          id
            ? await update(c, "usuario", id, fields)
            : await insert(c, "usuario", fields),
        );
        break;
      }
      case "cuadrilla":
        await validPerson(c, p.jefe, "Jefe");
        result = await insert(c, "cuadrilla", p);
        break;
      case "jefatura":
        await validPerson(c, p.jefe, "Jefe");
        await get(c, "cuadrilla", id);
        ensure(
          !(await repo.openDays(c, id)),
          "Cierra primero las jornadas abiertas.",
        );
        result = await update(c, "cuadrilla", id, p);
        break;
      case "collera": {
        const t = await get(c, "cuadrilla", p.cuadrilla);
        ensure(
          t.estado === "Borrador",
          "Configura las parejas antes de activar la cuadrilla.",
        );
        for (const w of p.trabajadores) await validPerson(c, w, "Trabajador");
        result = await insert(c, "collera", {
          nombre: p.nombre,
          cuadrilla: t.id,
          trabajador1: p.trabajadores[0],
          trabajador2: p.trabajadores[1],
        });
        break;
      }
      case "activar": {
        const t = await get(c, "cuadrilla", id);
        ensure(t.estado === "Borrador", "Solo puedes activar un borrador.");
        await validPerson(c, t.jefe, "Jefe");
        ensure(
          (await repo.teamMembers(c, id)).length >= 2,
          "Se necesitan al menos dos colleras.",
        );
        result = await update(c, "cuadrilla", id, { estado: "Activa" });
        break;
      }
      case "archivar":
        await get(c, "cuadrilla", id);
        ensure(
          !(await repo.openDays(c, id)),
          "Cierra las jornadas antes de archivar.",
        );
        await repo.archiveMembers(c, id);
        result = await update(c, "cuadrilla", id, { estado: "Archivada" });
        break;
      case "plan": {
        const t = await scope(c, u, p.cuadrilla);
        ensure(t.estado === "Activa", "La cuadrilla debe estar activa.");
        await currentSeason(c, p.temporada, p.fecha);
        ensure(p.fin > p.inicio, "Revisa las horas de la asignación.", 400);
        const pairs = (await repo.teamMembers(c, t.id)).filter(
          (x) => !p.collera || p.collera === x.id,
        );
        ensure(pairs.length, "La collera no pertenece a la cuadrilla.", 403);
        let j = await repo.dayForPlan(c, p);
        if (j) {
          ensure(!j.cierre, "Jornada cerrada.", 423);
          ensure(
            j.temporada === p.temporada &&
              j.meta === p.meta &&
              j.entrada_prevista.slice(0, 5) === p.entrada_prevista &&
              j.horas_previstas === p.horas_previstas,
            "Usa los mismos parámetros de la jornada existente.",
          );
        } else
          j = await insert(c, "jornada", {
            cuadrilla: t.id,
            jefe: t.jefe,
            temporada: p.temporada,
            fecha: p.fecha,
            meta: p.meta,
            entrada_prevista: p.entrada_prevista,
            horas_previstas: p.horas_previstas,
          });
        ensure(
          !(await repo.collision(
            c,
            j.id,
            p,
            pairs.map((b) => b.id),
          )),
          "La collera ya tiene una asignación en ese horario.",
        );
        for (const b of pairs)
          await insert(c, "asignacion", {
            jornada: j.id,
            cuadrilla: t.id,
            collera: b.id,
            cuartel: p.cuartel,
            labor: p.labor,
            inicio: p.inicio,
            fin: p.fin,
          });
        result = j;
        break;
      }
      case "asistencia": {
        const j = await day(c, u, p.jornada);
        ensure(
          await repo.membership(c, j, p.trabajador),
          "Trabajador fuera de la cuadrilla.",
          403,
        );
        ensure(
          p.ausente
            ? !p.entrada && !p.salida
            : p.entrada && (!p.salida || p.salida > p.entrada),
          "Revisa entrada, salida y ausencia.",
          400,
        );
        result = await insert(c, "asistencia", p);
        break;
      }
      case "salida": {
        const a = await get(c, "asistencia", id);
        await day(c, u, a.jornada);
        ensure(
          !a.ausente && !a.firmado && !a.salida,
          "Esta marca ya está completa.",
          423,
        );
        ensure(
          p.salida > a.entrada.slice(0, 5),
          "La salida debe ser posterior a la entrada.",
          400,
        );
        result = await update(c, "asistencia", id, p);
        break;
      }
      case "firmar": {
        const j = await day(c, u, id),
          marks = await repo.marks(c, id),
          pending = marks.filter((a) => !a.firmado);
        ensure(
          marks.length ===
            2 * (await repo.teamMembers(c, j.cuadrilla)).length &&
            pending.length &&
            marks.every((a) => a.ausente || a.salida),
          "Completa la nómina y las salidas antes de firmar.",
        );
        const firmado = new Date().toISOString();
        for (const a of pending)
          await update(c, "asistencia", a.id, {
            firmado,
            jefe_firma: u.id,
            huella: fingerprint({
              id: a.id,
              jornada: id,
              trabajador: a.trabajador,
              entrada: a.entrada,
              salida: a.salida,
              ausente: a.ausente,
              jefe: u.id,
              firmado,
            }),
          });
        result = { id, firmado };
        break;
      }
      case "cancelarPlan": {
        const a = await get(c, "asignacion", id);
        const j = await get(c, "jornada", a.jornada);
        await scope(c, u, j.cuadrilla);
        ensure(
          u.rol === "Administrador" || j.jefe === u.id,
          "Jornada de otro responsable.",
          403,
        );
        ensure(!j.cierre, "La jornada ya está cerrada.", 423);
        const used = await c.query(
          "SELECT 1 FROM faena WHERE asignacion=$1 UNION ALL SELECT 1 FROM cosecha WHERE asignacion=$1 UNION ALL SELECT 1 FROM incidencia WHERE asignacion=$1",
          [id],
        );
        ensure(
          !used.rowCount,
          "La asignación tiene registros operativos y debe conservarse.",
          409,
        );
        await repo.audit(c, u.id, "cancelar planificación", id, {
          asignacion: a,
          motivo: p.motivo,
        });
        await c.query("DELETE FROM asignacion WHERE id=$1", [id]);
        result = { id, cancelada: true };
        break;
      }
      case "faena": {
        const a = await assignment(c, u, p.asignacion);
        ensure(
          p.fin > p.inicio &&
            p.inicio >= a.inicio.slice(0, 5) &&
            p.fin <= a.fin.slice(0, 5),
          "La faena debe estar dentro del horario asignado.",
          400,
        );
        ensure(
          !(await repo.faenaOverlap(c, a.id, p)),
          "Ya existe una faena en ese horario.",
        );
        result = await insert(c, "faena", p);
        break;
      }
      case "cosecha": {
        checkWeight(p);
        const huella = fingerprint(p),
          old = await repo.previous(c, p.operacion);
        if (old) {
          ensure(
            old.jefe === u.id && old.huella === huella,
            "La clave de operación ya se usó con otros datos.",
          );
          return old;
        }
        const a = await assignment(c, u, p.asignacion);
        ensure(a.es_cosecha, "Selecciona una asignación de cosecha.");
        ensure(
          a.presentes === 2,
          "Registra la entrada de ambos integrantes antes de pesar.",
        );
        const snapshot = {};
        for (const k of [
          "fecha",
          "jefe",
          "cuadrilla",
          "collera",
          "trabajador1",
          "trabajador2",
          "predio",
          "huerto",
          "cuartel",
          "variedad",
          "hectareas",
          "foto",
          "jornada",
        ])
          snapshot[k] = a[k];
        result = await insert(c, "cosecha", {
          ...p,
          ...snapshot,
          huella,
          folio:
            "REC-" +
            a.fecha.replaceAll("-", "") +
            "-" +
            randomUUID().slice(0, 13).replace("-", "").toUpperCase(),
        });
        break;
      }
      case "anular": {
        const w = await get(c, "cosecha", id);
        await day(c, u, w.jornada);
        result = await insert(c, "anulacion", {
          cosecha: id,
          jefe: u.id,
          motivo: p.motivo,
        });
        break;
      }
      case "incidencia": {
        const a = await assignment(c, u, p.asignacion);
        result = await insert(c, "incidencia", { ...p, jornada: a.jornada });
        break;
      }
      case "cierre": {
        const j = await day(c, u, id),
          gaps = await repo.missing(c, j);
        ensure(
          Object.values(gaps).every((n) => Number(n) === 0),
          "Faltan asistencias firmadas, faenas o pesajes de cosecha.",
        );
        result = await update(c, "jornada", id, {
          cierre: new Date().toISOString(),
        });
        break;
      }
      default:
        ensure(false, "Operación inexistente.", 404);
    }
  await repo.audit(c, u.id, action, result.id);
  return result;
}
