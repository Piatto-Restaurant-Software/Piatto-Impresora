"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  resumenRedondeoPrecuenta,
  resumenRedondeoCierre,
} = require("../src/services/redondeoUtil");

// Nothing to add and the Total line keeps the exact total.
const NINGUNO = { lineaRedondeo: null, totalImpreso: null };

const conRedondeo = (linea, total) => ({
  lineaRedondeo: linea,
  totalImpreso: total,
});

test("resumenRedondeoPrecuenta", async (t) => {
  await t.test("returns nothing when API keys are absent", () => {
    assert.deepEqual(resumenRedondeoPrecuenta({ total: 14.37 }, "$"), NINGUNO);
  });

  await t.test("ignores null and empty-string values", () => {
    const datos = {
      total: 14.37,
      redondeo: null,
      total_cobrado: "",
    };
    assert.deepEqual(resumenRedondeoPrecuenta(datos, "$"), NINGUNO);
  });

  await t.test("returns nothing when redondeo rounds to 0 cents", () => {
    const datos = { total: 14.5, redondeo: 0.004, total_cobrado: 14.5 };
    assert.deepEqual(resumenRedondeoPrecuenta(datos, "$"), NINGUNO);
  });

  await t.test("ignores total_efectivo (cash-only scope removed)", () => {
    assert.deepEqual(resumenRedondeoPrecuenta({ total: 14.37, total_efectivo: 14.5 }, "$"), NINGUNO);
    assert.deepEqual(resumenRedondeoPrecuenta({ total_efectivo: 14.5 }, "$"), NINGUNO);
  });

  await t.test("positive: Redondeo line and total_cobrado as Total", () => {
    const datos = { total: 14.37, redondeo: 0.13, total_cobrado: 14.5 };
    assert.deepEqual(
      resumenRedondeoPrecuenta(datos, "$"),
      conRedondeo("Redondeo: $+0.13", 14.5),
    );
  });

  await t.test("negative", () => {
    const datos = { total: 14.2, redondeo: -0.2, total_cobrado: 14.0 };
    assert.deepEqual(
      resumenRedondeoPrecuenta(datos, "$"),
      conRedondeo("Redondeo: $-0.20", 14.0),
    );
  });

  await t.test("accepts numeric strings", () => {
    const datos = {
      total: "14.37",
      redondeo: "0.13",
      total_cobrado: "14.50",
    };
    assert.deepEqual(
      resumenRedondeoPrecuenta(datos, "$"),
      conRedondeo("Redondeo: $+0.13", 14.5),
    );
  });

  await t.test("redondeo without total_cobrado prints nothing (total_efectivo is not a fallback)", () => {
    const datos = { total: 14.37, redondeo: 0.13, total_efectivo: 14.5 };
    assert.deepEqual(resumenRedondeoPrecuenta(datos, "$"), NINGUNO);
  });

  await t.test("uses the given currency symbol", () => {
    const datos = { total: 14.37, redondeo: 0.13, total_cobrado: 14.5 };
    assert.deepEqual(
      resumenRedondeoPrecuenta(datos, "Q"),
      conRedondeo("Redondeo: Q+0.13", 14.5),
    );
  });
});

test("resumenRedondeoCierre", async (t) => {
  await t.test("returns nothing when keys are absent", () => {
    assert.deepEqual(resumenRedondeoCierre({ total: 14.2 }, "$"), NINGUNO);
  });

  await t.test("returns nothing when only one key is present", () => {
    assert.deepEqual(resumenRedondeoCierre({ redondeo: 0.13 }, "$"), NINGUNO);
    assert.deepEqual(resumenRedondeoCierre({ total_cobrado: 14.5 }, "$"), NINGUNO);
  });

  await t.test("returns nothing when redondeo is 0", () => {
    const cv = { redondeo: 0, total_cobrado: 14.2 };
    assert.deepEqual(resumenRedondeoCierre(cv, "$"), NINGUNO);
  });

  await t.test("ignores total_efectivo", () => {
    assert.deepEqual(resumenRedondeoCierre({ total_efectivo: 14.5 }, "$"), NINGUNO);
  });

  await t.test("positive", () => {
    const cv = { redondeo: 0.13, total_cobrado: 14.5 };
    assert.deepEqual(
      resumenRedondeoCierre(cv, "$"),
      conRedondeo("Redondeo: $+0.13", 14.5),
    );
  });

  await t.test("negative", () => {
    const cv = { redondeo: -0.2, total_cobrado: 14.0 };
    assert.deepEqual(
      resumenRedondeoCierre(cv, "$"),
      conRedondeo("Redondeo: $-0.20", 14.0),
    );
  });

  await t.test("numeric strings", () => {
    const cv = { redondeo: "-0.20", total_cobrado: "14.00" };
    assert.deepEqual(
      resumenRedondeoCierre(cv, "$"),
      conRedondeo("Redondeo: $-0.20", 14.0),
    );
  });
});
