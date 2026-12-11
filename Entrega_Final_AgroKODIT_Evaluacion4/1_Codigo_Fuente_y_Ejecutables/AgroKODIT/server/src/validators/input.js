import Joi from "joi";
import { normalizeRut, Problem } from "../services/domain.js";
export const id = Joi.number().integer().positive().max(2147483647);
const num = Joi.number()
  .min(0)
  .max(999999999)
  .custom((n, h) =>
    Math.abs(n * 100 - Math.round(n * 100)) < 0.00001
      ? n
      : h.error("number.precision"),
  );
const name = Joi.string().trim().min(2).max(100);
const date = Joi.string()
  .pattern(/^\d{4}-\d{2}-\d{2}$/)
  .custom((v, h) => {
    const d = new Date(v + "T12:00:00Z");
    return !isNaN(d) && d.toISOString().slice(0, 10) === v
      ? v
      : h.error("date.format");
  });
const time = Joi.string().pattern(/^([01]\d|2[0-3]):[0-5]\d$/);
const note = Joi.string().trim().max(1000).allow("").default("");
const pwd = Joi.string()
  .min(12)
  .max(72)
  .custom((v, h) => (Buffer.byteLength(v) <= 72 ? v : h.error("string.max")));
const user = {
  nombre: name.required(),
  rut: Joi.string()
    .custom((v, h) => normalizeRut(v) || h.error("any.invalid"))
    .required(),
  correo: Joi.string()
    .trim()
    .lowercase()
    .email({ tlds: false })
    .max(254)
    .required(),
  rol: Joi.string().valid("Administrador", "Jefe", "Trabajador").required(),
  activo: Joi.boolean().default(true),
};
export const catalog = {
  predio: { nombre: name.required(), ubicacion: name.required() },
  huerto: { nombre: name.required(), predio: id.required() },
  cultivo: { nombre: name.required() },
  variedad: { nombre: name.required(), cultivo: id.required() },
  cuartel: {
    nombre: name.required(),
    huerto: id.required(),
    variedad: id.required(),
    hectareas: num.positive().required(),
  },
  temporada: {
    nombre: name.required(),
    inicio: date.required(),
    fin: date.required(),
  },
  labor: { nombre: name.required(), es_cosecha: Joi.boolean().default(false) },
};
export const schemas = {
  login: { correo: user.correo, password: Joi.string().max(100).required() },
  usuario: { ...user, password: pwd.required() },
  editarUsuario: { ...user, password: pwd },
  ...catalog,
  cuadrilla: { nombre: name.required(), jefe: id.required() },
  jefatura: { jefe: id.required() },
  collera: {
    nombre: name.required(),
    cuadrilla: id.required(),
    trabajadores: Joi.array()
      .items(id.required())
      .length(2)
      .unique()
      .required(),
  },
  plan: {
    cuadrilla: id.required(),
    collera: id.allow(null),
    cuartel: id.required(),
    labor: id.required(),
    temporada: id.required(),
    fecha: date.required(),
    inicio: time.required(),
    fin: time.required(),
    meta: num.required(),
    entrada_prevista: time.required(),
    horas_previstas: num.positive().max(24).required(),
  },
  asistencia: {
    jornada: id.required(),
    trabajador: id.required(),
    ausente: Joi.boolean().default(false),
    entrada: time.allow(null),
    salida: time.allow(null),
  },
  salida: { salida: time.required() },
  confirmar: { confirmar: Joi.boolean().valid(true).required() },
  faena: {
    asignacion: id.required(),
    inicio: time.required(),
    fin: time.required(),
  },
  cosecha: {
    asignacion: id.required(),
    operacion: Joi.string().guid().required(),
    bruto: num.positive().required(),
    merma: num.required(),
    calidad: Joi.string()
      .valid("Exportación Premium", "Clase A", "Clase B", "Agroindustria")
      .required(),
    aporte1: num.allow(null).default(null),
    aporte2: num.allow(null).default(null),
    observacion: note,
    causa: note,
  },
  incidencia: {
    asignacion: id.required(),
    tipo: Joi.string()
      .valid("Observación", "Incidencia", "Contingencia")
      .required(),
    detalle: Joi.string().trim().min(3).max(1000).required(),
  },
  anular: { motivo: Joi.string().trim().min(5).max(500).required() },
  cancelarPlan: { motivo: Joi.string().trim().min(5).max(500).required() },
  filtros: {
    desde: date,
    hasta: date,
    predio: id,
    huerto: id,
    cuartel: id,
    temporada: id,
    cuadrilla: id,
  },
};
export function validate(shape, raw) {
  const { value, error } = Joi.object(shape).validate(raw, {
    abortEarly: true,
    allowUnknown: false,
  });
  if (error)
    throw new Problem(
      400,
      "Revisa el campo «" +
        error.details[0].path.join(".") +
        "». Valor inválido o incompleto.",
    );
  return value;
}
