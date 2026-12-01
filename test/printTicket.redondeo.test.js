"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const {
  renderTicket,
  textLines,
  preBillData,
  fullTicketData,
} = require("./helpers/render");

const fixture = (name) =>
  fs.readFileSync(path.join(__dirname, "fixtures", name));

const ROUNDING_PREFIXES = ["Redondeo:", "Total cobrado:"];
const withoutRounding = (lines) =>
  lines.filter((l) => !ROUNDING_PREFIXES.some((p) => l.startsWith(p)));

const totalIndex = (lines) => {
  const idx = lines.findIndex((l) => l.startsWith("Total: "));
  assert.notEqual(idx, -1, "Total line not found");
  return idx;
};

// The Redondeo line sits right before Total; the Total line shows total_cobrado.
function assertRoundedTotal(lines, redondeoLine, totalLine) {
  const idx = totalIndex(lines);
  assert.equal(lines[idx], totalLine);
  assert.equal(lines[idx - 1], redondeoLine);
  assert.ok(
    !lines.some((l) => l.startsWith("Total cobrado:")),
    "no separate 'Total cobrado' line",
  );
}

const POSITIVE = { redondeo: 0.13, total_cobrado: 14.5 };
const NEGATIVE = { redondeo: -0.2, total_cobrado: 14.0 };

// Golden fixtures were rendered with develop's pdfUtil.js (no rounding code).
// See test/helpers/generate-baseline.js to regenerate.
test("no rounding keys: output is byte-identical to the develop baseline", async (t) => {
  await t.test("Precuenta, Windows path", async () => {
    const buf = await renderTicket(preBillData(), "Precuenta", "win32");
    assert.ok(buf.equals(fixture("prebill-win32-no-rounding.bin")));
  });

  await t.test("Precuenta, Unix path", async () => {
    const buf = await renderTicket(preBillData(), "Precuenta", "linux");
    assert.ok(buf.equals(fixture("prebill-unix-no-rounding.bin")));
  });

  await t.test("full ticket", async () => {
    const buf = await renderTicket(fullTicketData(14.2), "full", "win32");
    assert.ok(buf.equals(fixture("full-win32-no-rounding.bin")));
  });
});

for (const [label, platform] of [
  ["Windows", "win32"],
  ["Unix", "linux"],
]) {
  test(`Precuenta (${label} path) with rounding`, async (t) => {
    await t.test("all methods, positive: Redondeo before Total, Total is total_cobrado", async () => {
      const lines = textLines(
        await renderTicket(preBillData(POSITIVE), "Precuenta", platform),
      );
      assertRoundedTotal(lines, "Redondeo: $+0.13", "Total: $14.50");
    });

    await t.test("all methods, negative", async () => {
      const lines = textLines(
        await renderTicket(
          preBillData(NEGATIVE, 14.2),
          "Precuenta",
          platform,
        ),
      );
      assertRoundedTotal(lines, "Redondeo: $-0.20", "Total: $14.00");
    });

    await t.test("total_efectivo is ignored: output identical to no rounding", async () => {
      const base = await renderTicket(preBillData(), "Precuenta", platform);
      const buf = await renderTicket(
        preBillData({ total_efectivo: 14.0 }),
        "Precuenta",
        platform,
      );
      assert.ok(buf.equals(base));
      assert.ok(!textLines(buf).some((l) => l.startsWith("En efectivo:")));
    });

    await t.test("only one Redondeo line is added and Total changes", async () => {
      const base = textLines(
        await renderTicket(preBillData(), "Precuenta", platform),
      );
      const rounded = textLines(
        await renderTicket(preBillData(POSITIVE), "Precuenta", platform),
      );
      assert.equal(rounded.length, base.length + 1);
      const strip = (ls) => withoutRounding(ls).filter((l) => !l.startsWith("Total: "));
      assert.deepEqual(strip(rounded), strip(base));
    });

    if (platform === "win32") {
      await t.test("Redondeo goes right after Propina", async () => {
        const lines = textLines(
          await renderTicket(preBillData(POSITIVE), "Precuenta", platform),
        );
        const tip = lines.findIndex((l) => l.startsWith("Propina:"));
        assert.notEqual(tip, -1);
        assert.equal(lines[tip + 1], "Redondeo: $+0.13");
      });
    }
  });
}

test("full ticket with rounding", async (t) => {
  await t.test("positive: Redondeo between Propina and Total", async () => {
    const lines = textLines(
      await renderTicket(fullTicketData(14.37, POSITIVE), "full", "win32"),
    );
    assertRoundedTotal(lines, "Redondeo: $+0.13", "Total: $14.50");
    const tip = lines.findIndex((l) => l.startsWith("Propina:"));
    assert.equal(lines[tip + 1], "Redondeo: $+0.13");
  });

  await t.test("negative: Redondeo before Total", async () => {
    const lines = textLines(
      await renderTicket(fullTicketData(14.2, NEGATIVE), "full", "win32"),
    );
    assertRoundedTotal(lines, "Redondeo: $-0.20", "Total: $14.00");
  });

  await t.test("only one Redondeo line is added and Total changes", async () => {
    const base = textLines(
      await renderTicket(fullTicketData(14.37), "full", "win32"),
    );
    const rounded = textLines(
      await renderTicket(fullTicketData(14.37, POSITIVE), "full", "win32"),
    );
    assert.equal(rounded.length, base.length + 1);
    const strip = (ls) => withoutRounding(ls).filter((l) => !l.startsWith("Total: "));
    assert.deepEqual(strip(rounded), strip(base));
  });

  await t.test("zero rounding adds nothing", async () => {
    const base = await renderTicket(fullTicketData(14.2), "full", "win32");
    const buf = await renderTicket(
      fullTicketData(14.2, { redondeo: 0, total_cobrado: 14.2 }),
      "full",
      "win32",
    );
    assert.ok(buf.equals(base));
  });
});
