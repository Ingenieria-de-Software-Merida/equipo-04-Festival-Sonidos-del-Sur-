const { randomUUID } = require('node:crypto');
const { exigir, idValido, prepararPedido } = require('../domain/Cobro');

class MonederoService {
  constructor(deps) {
    this.deps = deps;
  }

  cobrarEnBarra(barraId, pulseraChipId, lineasPedido) {
    const { barras, pulseras, politica, clock, movimientos, auditoria } = this.deps;
    exigir(idValido(barraId) && idValido(pulseraChipId), 400, 'ID_INVALIDO', 'Falta barra o chip');
    const barra = barras.findById(barraId);
    exigir(barra, 404, 'BARRA_DESCONOCIDA', 'Barra desconocida');
    const { importe, detalle } = prepararPedido(barra, lineasPedido);
    const p = pulseras.porChip(pulseraChipId);
    exigir(!barra.esVip || p.esVip === true, 403, 'VIP_REQUERIDA', 'Barra exclusiva VIP');
    const fecha = clock.now().toISOString();
    if (!politica.permiteCobro(p, detalle)) {
      auditoria.push({ fecha, barraId, pulseraId: p.id, motivo: 'ALCOHOL_MENOR' });
      exigir(false, 403, 'ALCOHOL_MENOR', 'Alcohol prohibido a menores');
    }
    const ticketId = randomUUID();
    // Sección síncrona en memoria: todas las validaciones preceden a las escrituras.
    const saldoRestante = pulseras.descontarSaldo(p.id, importe, ticketId);
    const stock = detalle.map(({ producto, unidades }) => {
      producto.stock -= unidades;
      return { productoId: producto.id, unidades: producto.stock };
    });
    Object.assign(movimientos.get(ticketId), { fecha, barraId,
      lineas: detalle.map(({ producto, unidades }) => ({ productoId: producto.id, unidades })) });
    return { ticketId, saldoRestante, stock };
  }
}
module.exports = { MonederoService };
