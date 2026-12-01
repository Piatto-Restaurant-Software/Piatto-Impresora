// Líneas de redondeo para precuenta y ticket final.
// Espejo de RedondeoTotal (piatto-app-operacional/lib/shared/utils/redondeo_total.dart).
// Claves de la API: `redondeo`, `total_cobrado`. Ausentes cuando
// la opción está apagada o el redondeo es cero -> no se devuelve ninguna línea.

// Lee un número de la API (number, string numérico o ausente -> null)
function leerOpcional(valor) {
  if (valor === null || valor === undefined || valor === "") return null;
  const n = typeof valor === "number" ? valor : parseFloat(valor);
  return Number.isFinite(n) ? n : null;
}

const aCentavos = (valor) => Math.round(valor * 100);

// Monto con signo y dos decimales: -0.49 / +0.50
function formatear(redondeo) {
  const cents = aCentavos(redondeo);
  const texto = (Math.abs(cents) / 100).toFixed(2);
  return cents < 0 ? `-${texto}` : `+${texto}`;
}

// Resumen de redondeo para el ticket. Espeja la factura electrónica: REDONDEO es
// una línea como PROPINA (antes del Total) y el Total impreso ya lo incluye.
//   lineaRedondeo -> línea "Redondeo: $+0.13" a imprimir antes del Total (o null)
//   totalImpreso  -> monto para la línea Total (o null = total exacto)
const SIN_REDONDEO = () => ({ lineaRedondeo: null, totalImpreso: null });

// Redondeo con signo y el total que lo incluye (total = exacto + redondeo)
function conRedondeo(simbolo, redondeo, totalImpreso) {
  if (aCentavos(redondeo) === 0) return SIN_REDONDEO();
  return {
    lineaRedondeo: `Redondeo: ${simbolo}${formatear(redondeo)}`,
    totalImpreso,
  };
}

function resumenCierre(simbolo, redondeo, totalCobrado) {
  if (redondeo === null || totalCobrado === null) return SIN_REDONDEO();
  return conRedondeo(simbolo, redondeo, totalCobrado);
}

// Desde el objeto de datos de la API (precuenta: nivel `data`;
// ticket final: `cuenta_venta`).
function resumenRedondeoPrecuenta(datos, simbolo) {
  return resumenCierre(
    simbolo,
    leerOpcional(datos.redondeo),
    leerOpcional(datos.total_cobrado),
  );
}

function resumenRedondeoCierre(cuentaVenta, simbolo) {
  return resumenCierre(
    simbolo,
    leerOpcional(cuentaVenta.redondeo),
    leerOpcional(cuentaVenta.total_cobrado),
  );
}

module.exports = { resumenRedondeoPrecuenta, resumenRedondeoCierre };
