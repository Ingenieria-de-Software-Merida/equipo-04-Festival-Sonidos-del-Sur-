const { BusinessRuleError } = require('./BusinessRuleError');

function exigir(ok, status, code, reason) {
  if (!ok) throw Object.assign(new BusinessRuleError(status, reason), { code });
}

const idValido = id => typeof id === 'string' && id.trim().length > 0;

// Solo se aceptan cantidades del catálogo o saldo en euros con precisión de céntimo.
function centimos(euros) {
  const n = Math.round(euros * 100);
  exigir(Number.isSafeInteger(n) && n >= 0 && n / 100 === euros,
    400, 'IMPORTE_INVALIDO', 'Importe inválido');
  return n;
}

function prepararPedido(barra, lineas) {
  exigir(Array.isArray(lineas) && lineas.length > 0, 400, 'PEDIDO_INVALIDO', 'Pedido inválido');
  const cantidades = new Map();
  for (const l of lineas) {
    exigir(idValido(l?.productoId) && Number.isSafeInteger(l.unidades) && l.unidades > 0,
      400, 'LINEA_INVALIDA', 'Línea de pedido inválida');
    cantidades.set(l.productoId, (cantidades.get(l.productoId) || 0) + l.unidades);
  }
  let total = 0;
  const detalle = [];
  for (const [id, unidades] of cantidades) {
    const producto = barra.productos.find(p => p.id === id);
    exigir(producto, 404, 'PRODUCTO_DESCONOCIDO', 'Producto desconocido');
    exigir(Number.isSafeInteger(producto.stock) && producto.stock >= unidades,
      409, 'STOCK_INSUFICIENTE', 'Sin stock suficiente');
    total += centimos(producto.precio) * unidades;
    detalle.push({ producto, unidades });
  }
  exigir(Number.isSafeInteger(total) && total > 0, 400, 'IMPORTE_INVALIDO', 'Importe inválido');
  return { detalle, importe: total / 100 };
}

class PoliticaAlcohol {
  constructor(entradas, clock) {
    this.entradas = entradas;
    this.clock = clock;
  }

  permiteCobro(pulsera, detalle) {
    if (!detalle.some(l => l.producto.alcohol)) return true;
    const fecha = this.entradas.findById(pulsera.entradaId)?.fechaNacimiento;
    exigir(/^\d{4}-\d{2}-\d{2}$/.test(fecha) && Number.isFinite(Date.parse(fecha))
      && new Date(fecha).toISOString().slice(0, 10) === fecha,
    409, 'PULSERA_SIN_ENTRADA', 'Falta fecha de nacimiento');
    const hoy = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid' }).format(this.clock.now());
    return hoy >= String(Number(fecha.slice(0, 4)) + 18) + fecha.slice(4);
  }
}
module.exports = { exigir, idValido, centimos, prepararPedido, PoliticaAlcohol };
