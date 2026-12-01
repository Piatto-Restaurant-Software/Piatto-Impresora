const test = require("node:test");
const assert = require("node:assert/strict");
const {
  evaluarConexion,
  escapePowerShellString,
  buildFactsScript,
  parseFacts,
  formatPrintError,
  PRINT_RAW_TIMEOUT_MS,
} = require("../src/services/printerConnection");

const base = {
  exists: true,
  workOffline: false,
  printerStatus: "Normal",
  comPorts: ["COM1", "COM3"],
};

test("COM3: online y presente -> conectada", () => {
  assert.equal(evaluarConexion({ ...base, portName: "COM3:" }), true);
});

test("COM3: online pero el puerto no existe -> desconectada", () => {
  assert.equal(
    evaluarConexion({ ...base, portName: "COM3:", comPorts: ["COM1"] }),
    false,
  );
});

test("COM sin dos puntos y en minusculas se reconoce", () => {
  assert.equal(evaluarConexion({ ...base, portName: "com3" }), true);
  assert.equal(
    evaluarConexion({ ...base, portName: "com9", comPorts: ["COM3"] }),
    false,
  );
});

test("COM10 no se confunde con COM1", () => {
  assert.equal(
    evaluarConexion({ ...base, portName: "COM10:", comPorts: ["COM1"] }),
    false,
  );
});

test("ESDPRT001 online -> conectada", () => {
  assert.equal(
    evaluarConexion({ ...base, portName: "ESDPRT001", comPorts: [] }),
    true,
  );
});

test("TMUSB001 y USB001 online -> conectada", () => {
  assert.equal(evaluarConexion({ ...base, portName: "TMUSB001" }), true);
  assert.equal(evaluarConexion({ ...base, portName: "USB001" }), true);
});

test("puertos locales no COM (LPT1:, IP_x) online -> conectada", () => {
  assert.equal(evaluarConexion({ ...base, portName: "LPT1:" }), true);
  assert.equal(evaluarConexion({ ...base, portName: "IP_192.168.1.5" }), true);
});

test("WorkOffline true -> desconectada", () => {
  assert.equal(
    evaluarConexion({ ...base, portName: "USB001", workOffline: true }),
    false,
  );
});

test("PrinterStatus Error u Offline -> desconectada", () => {
  for (const printerStatus of ["Error", "Offline", "offline"]) {
    assert.equal(
      evaluarConexion({ ...base, portName: "USB001", printerStatus }),
      false,
    );
  }
});

test("otros estados (Normal, Printing, Busy) no bloquean", () => {
  for (const printerStatus of ["Normal", "Printing", "Busy", undefined]) {
    assert.equal(
      evaluarConexion({ ...base, portName: "USB001", printerStatus }),
      true,
    );
  }
});

test("impresora inexistente -> desconectada", () => {
  assert.equal(evaluarConexion({ exists: false }), false);
  assert.equal(evaluarConexion(null), false);
});

test("comPorts ausente con puerto COM -> desconectada", () => {
  assert.equal(
    evaluarConexion({ exists: true, portName: "COM3:", workOffline: false }),
    false,
  );
});

test("escapePowerShellString duplica comillas simples (incluidas tipograficas)", () => {
  assert.equal(escapePowerShellString("O'Brien"), "O''Brien");
  assert.equal(escapePowerShellString("a\u2018b\u2019c"), "a\u2018\u2018b\u2019\u2019c");
});

test("nombre con comilla y caracteres regex se pasa como literal, sin regex", () => {
  const name = "Epson TM-T20 (3).*[a-z]'; Remove-Item x #";
  const script = buildFactsScript(name);
  assert.ok(script.includes(`$n = '${name.replace(/'/g, "''")}'`));
  // la comparacion es por igualdad, nunca -match ni -like (comodines/regex)
  assert.ok(script.includes("-eq $n"));
  assert.doesNotMatch(script, /-match\s+\$n|-like\s+\$n/);
  assert.doesNotMatch(script, /Get-Printer\s+-Name/);
});

test("el script recoge COM ports y emite JSON", () => {
  const script = buildFactsScript("EPSON");
  assert.ok(script.includes("[System.IO.Ports.SerialPort]::GetPortNames()"));
  assert.ok(script.includes("ConvertTo-Json"));
});

test("parseFacts tolera string unico en comPorts y JSON invalido", () => {
  const f = parseFacts(
    '{"exists":true,"portName":"COM3:","workOffline":false,"printerStatus":"Normal","comPorts":"COM3"}',
  );
  assert.deepEqual(f.comPorts, ["COM3"]);
  assert.equal(evaluarConexion(f), true);
  assert.equal(parseFacts("basura"), null);
  assert.equal(evaluarConexion(parseFacts("")), false);
});

test("formatPrintError: timeout y salida distinta de cero en espanol", () => {
  assert.equal(PRINT_RAW_TIMEOUT_MS, 15000);
  const t = formatPrintError("EPSON", { killed: true, signal: "SIGTERM", message: "x" });
  assert.match(t.message, /^No se pudo imprimir en EPSON: /);
  assert.match(t.message, /15 segundos/);
  const e = formatPrintError("EPSON", { code: 1, message: "Command failed" }, "OpenPrinter fallo");
  assert.match(e.message, /^No se pudo imprimir en EPSON: /);
  assert.match(e.message, /OpenPrinter fallo/);
});
