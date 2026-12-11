import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeRut,
  checkWeight,
  permissions,
} from "../src/services/domain.js";
import { validate, schemas } from "../src/validators/input.js";
import { receipt, barcode } from "../src/services/receipt.js";
import { csv } from "../src/services/reports.js";
test("RUT canónico y dígito módulo 11", () => {
  assert.equal(normalizeRut("12.345.678-5"), "12345678-5");
  assert.equal(normalizeRut("12.345.678-0"), null);
  assert.equal(normalizeRut("abc"), null);
});
test("correo inválido y rol libre rechazados", () => {
  const p = {
    nombre: "Prueba",
    rut: "12345678-5",
    correo: "correo",
    rol: "Jefe",
    password: "pass-de-prueba-1",
  };
  assert.throws(() => validate(schemas.usuario, p));
  assert.throws(() =>
    validate(schemas.usuario, { ...p, correo: "qa@demo.test", rol: "root" }),
  );
});
test("collera tiene dos integrantes distintos", () => {
  for (const trabajadores of [[1], [1, 1], [1, 2, 3]])
    assert.throws(() =>
      validate(schemas.collera, {
        nombre: "Valle",
        cuadrilla: 1,
        trabajadores,
      }),
    );
});
test("kilos, mermas y desglose", () => {
  for (const [bruto, merma] of [
    [0, 0],
    [-1, 0],
    [4, -1],
    [4, 5],
  ])
    assert.throws(() => checkWeight({ bruto, merma }));
  assert.equal(checkWeight({ bruto: 400 + 20, merma: 4.5 }), 415.5);
  assert.equal(
    checkWeight({ bruto: 420, merma: 4.5, aporte1: 200, aporte2: 215.5 }),
    415.5,
  );
  assert.throws(() =>
    checkWeight({ bruto: 420, merma: 4.5, aporte1: 210, aporte2: 210 }),
  );
  assert.throws(() => checkWeight({ bruto: 5, merma: 0, aporte1: 5 }));
});
test("rechaza fechas inexistentes, campos desconocidos y más de dos decimales de kg", () => {
  assert.throws(() => validate(schemas.filtros, { desde: "2026-02-30" }));
  assert.throws(() =>
    validate(schemas.login, {
      correo: "a@b.test",
      password: "x",
      rol: "Administrador",
    }),
  );
  assert.throws(() =>
    validate(schemas.cosecha, {
      asignacion: 1,
      operacion: crypto.randomUUID(),
      calidad: "Clase A",
      bruto: 4.567,
      merma: 0,
    }),
  );
});
test("comprobante escapa texto y codifica el folio, CSV protege fórmulas", () => {
  const w = { foto: { predio: "<prueba>" }, folio: "REC-123" };
  assert.match(receipt(w), /&lt;prueba&gt;/);
  assert.match(barcode(w.folio), /<rect/);
  assert.notEqual(barcode("1"), barcode("2"));
  assert.match(csv([{ campo: "=1+2" }]), /"'=1\+2"/);
  assert.equal(Object.keys(permissions).length, 3);
});
