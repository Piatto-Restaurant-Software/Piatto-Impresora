"use strict";

// Renders a ticket through printTicket with every side effect stubbed:
// os.platform (selects Windows/Unix path), fs.writeFileSync/unlinkSync
// (captures the ESC/POS buffer, writes nothing) and child_process.execFile
// (no real printing).

const fs = require("fs");
const os = require("os");
const cp = require("child_process");
const path = require("path");
const { mock } = require("node:test");

const PDF_UTIL = path.join(__dirname, "..", "..", "src", "services", "pdfUtil.js");

const translations = {
  pre_bill: "Precuenta",
  subtotal: "Subtotal",
  total: "Total",
  tip: "Propina",
  table: "Mesa",
  discount: "Descuento",
  payments: "Pagos",
  change: "Vuelto",
  qty: "Cant.",
  product: "Producto",
  unit_price: "P.U.",
  product_total: "Total",
  client: "Cliente",
  seller: "Vendedor",
  date: "Fecha",
  full_ticket: "Ticket",
};

const pedido = {
  cantidad: 1,
  precio_unitario: "14.37",
  precio_total: "14.37",
  producto_presentacion: { nombre: "Pizza" },
};

// Pre-bill payload. The Unix design calls toFixed on amounts, so they are numbers.
const preBillData = (extra = {}, total = 14.37) => ({
  local: { nombre: "L", telefono: "1" },
  mesa: "1",
  fecha_actual: "hoy",
  pedidos: [{ ...pedido, precio_unitario: 14.37, precio_total: 14.37 }],
  subtotal: 14.37,
  total,
  descuento: "0.00",
  impuestos: [],
  propina_predeterminada: "0.00",
  simbolo_moneda: "$",
  ...extra,
});

const fullTicketData = (total, extra = {}) => ({
  simbolo_moneda: "$",
  local: {
    nombre: "L",
    telefono: "1",
    direccion: "d",
    nit: "1",
    codigo: "1",
    codigo_autorizacion: "1",
  },
  usuario: { nombre: "u", apellidos: "a" },
  venta: { mesa: { nombre: "1" }, fin_venta: "hoy" },
  pedidos: [
    { ...pedido, cantidad: 1, precio_unitario: total, precio_total: total },
  ],
  cuenta_venta: {
    nombre_cliente_generico: "c",
    total,
    subtotal: total,
    descuento: 0,
    impuestos: [],
    propina_predeterminada: 0,
    ...extra,
  },
  pagos: [],
});

// Returns the buffer sent to the printer. platform: "win32" | "linux".
async function renderTicket(data, ticketType, platform, modulePath = PDF_UTIL) {
  let captured = null;
  const mocks = [
    mock.method(os, "platform", () => platform),
    mock.method(fs, "writeFileSync", (_file, buf) => {
      captured = Buffer.from(buf);
    }),
    mock.method(fs, "unlinkSync", () => {}),
    mock.method(cp, "execFile", (...args) => args[args.length - 1](null, "", "")),
    mock.method(console, "log", () => {}),
  ];
  try {
    const { printTicket } = require(modulePath);
    await printTicket(data, "TEST_PRINTER", translations, ticketType, false);
  } finally {
    mocks.forEach((m) => m.mock.restore());
  }
  if (captured === null) throw new Error("No buffer captured");
  return captured;
}

// Printable text lines of the buffer (ESC/POS control sequences stripped).
function textLines(buf) {
  return buf
    .toString("latin1")
    .replace(/\x1b[!a-z]./g, "")
    .replace(/[\x00-\x09\x0b-\x1f\x1d]+/g, " ")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
}

module.exports = {
  PDF_UTIL,
  renderTicket,
  textLines,
  preBillData,
  fullTicketData,
};
