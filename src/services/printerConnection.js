// Logica pura de conexion de impresoras Windows (testeable sin PowerShell).
// PowerShell solo recolecta hechos en JSON; la decision se toma en evaluarConexion.

const PRINT_RAW_TIMEOUT_MS = 15000;
const COM_PORT_REGEX = /^COM\d+:?$/i;

function normalizarCom(name) {
  return String(name).trim().replace(/:$/, "").toUpperCase();
}

/**
 * Decide si una impresora esta conectada a partir de hechos ya recolectados.
 * - Debe existir, no estar WorkOffline y su PrinterStatus no ser Offline/Error.
 * - Si el puerto es COMx, ese puerto debe existir en el equipo.
 * - USB, puertos virtuales Epson (ESDPRT/TMUSB/USB00x) y otros puertos locales
 *   se consideran conectados si la impresora esta online.
 */
function evaluarConexion(facts) {
  if (!facts || !facts.exists) return false;
  if (facts.workOffline === true) return false;
  const status = String(facts.printerStatus || "").trim().toLowerCase();
  if (status === "offline" || status === "error") return false;

  const portName = String(facts.portName || "").trim();
  if (COM_PORT_REGEX.test(portName)) {
    const ports = Array.isArray(facts.comPorts) ? facts.comPorts : [];
    const wanted = normalizarCom(portName);
    return ports.some((p) => normalizarCom(p) === wanted);
  }
  return true;
}

// En PowerShell las comillas simples tipograficas tambien delimitan strings.
function escapePowerShellString(value) {
  return String(value).replace(/['\u2018\u2019\u201A\u201B]/g, (c) => c + c);
}

// Script que solo recolecta hechos. El nombre va como literal y se compara con -eq
// (sin regex ni comodines; Get-Printer -Name interpretaria '*' y '[]').
function buildFactsScript(printerName) {
  const n = escapePowerShellString(printerName);
  return [
    `$n = '${n}'`,
    `$p = Get-Printer -ErrorAction SilentlyContinue | Where-Object { $_.Name -eq $n } | Select-Object -First 1`,
    `if (-not $p) { '{"exists":false}'; exit 0 }`,
    `$c = Get-CimInstance Win32_Printer -ErrorAction SilentlyContinue | Where-Object { $_.Name -eq $n } | Select-Object -First 1`,
    `$wo = $false; if ($c -and $c.WorkOffline) { $wo = $true }`,
    `[pscustomobject]@{ exists = $true; portName = [string]$p.PortName; workOffline = $wo; printerStatus = [string]$p.PrinterStatus; comPorts = @([System.IO.Ports.SerialPort]::GetPortNames()) } | ConvertTo-Json -Compress`,
  ].join("; ");
}

function parseFacts(stdout) {
  try {
    const facts = JSON.parse(String(stdout).trim());
    if (facts && typeof facts.comPorts === "string") facts.comPorts = [facts.comPorts];
    return facts;
  } catch (e) {
    return null;
  }
}

function formatPrintError(printerName, error, stderr) {
  let detail;
  if (error && (error.killed || error.signal)) {
    detail = `tiempo de espera agotado (${PRINT_RAW_TIMEOUT_MS / 1000} segundos). Revise el puerto, el cable y la cola de impresion de Windows`;
  } else {
    detail = (stderr && String(stderr).trim()) || (error && error.message) || "error desconocido";
  }
  return new Error(`No se pudo imprimir en ${printerName}: ${detail}`);
}

module.exports = {
  PRINT_RAW_TIMEOUT_MS,
  evaluarConexion,
  escapePowerShellString,
  buildFactsScript,
  parseFacts,
  formatPrintError,
};
