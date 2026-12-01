"use strict";

// Regenerates the golden fixtures in test/fixtures from a pdfUtil.js WITHOUT
// rounding support (the develop version). Usage:
//   git show develop:src/services/pdfUtil.js > src/services/pdfUtil.baseline.js
//   node test/helpers/generate-baseline.js src/services/pdfUtil.baseline.js
//   rm src/services/pdfUtil.baseline.js
// (the baseline file must live in src/services so its relative requires work)

const fs = require("fs");
const path = require("path");
const { renderTicket, preBillData, fullTicketData } = require("./render");
const { mock } = require("node:test");

const target = path.resolve(process.argv[2] || "");
const realWrite = fs.writeFileSync.bind(fs);
const out = (name) => path.join(__dirname, "..", "fixtures", name);

(async () => {
  const cases = {
    "prebill-win32-no-rounding.bin": [preBillData(), "Precuenta", "win32"],
    "prebill-unix-no-rounding.bin": [preBillData(), "Precuenta", "linux"],
    "full-win32-no-rounding.bin": [fullTicketData(14.2), "full", "win32"],
  };
  for (const [file, [data, type, platform]] of Object.entries(cases)) {
    const buf = await renderTicket(data, type, platform, target);
    realWrite(out(file), buf);
    console.log(file, buf.length);
  }
  mock.restoreAll();
})();
