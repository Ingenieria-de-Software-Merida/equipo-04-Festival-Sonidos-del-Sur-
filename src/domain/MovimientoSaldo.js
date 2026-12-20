/** Tipos de movimiento (SDD 2.1, MovimientoSaldo: recarga, cobro, traspaso o devolución). */
const TipoMovimiento = Object.freeze({
  RECARGA: 'RECARGA',
  COBRO: 'COBRO',
});

/**
 * Asiento sobre el saldo de una pulsera (SDD 2.1, MovimientoSaldo; SDD 3.1, MOVIMIENTO_SALDO).
 * No se modifica nunca: las correcciones son movimientos nuevos. Su referencia es única
 * (id_idempotencia), para que una respuesta de pago repetida no sume dos veces (CU-12).
 */
class MovimientoSaldo {
  /**
   * @param {object} datos
   * @param {string} datos.id Identificador del movimiento.
   * @param {string} datos.pulseraId Pulsera sobre la que se hace.
   * @param {string} datos.tipo RECARGA o COBRO.
   * @param {number} datos.importe Importe en euros.
   * @param {number} datos.saldoResultante Saldo de la pulsera después del movimiento.
   * @param {string} datos.fecha Fecha y hora, en ISO 8601.
   * @param {string} datos.referencia Clave de idempotencia (la del cliente o el propio id).
   * @param {string} [datos.pagoId] Cobro autorizado por la pasarela, si lo hubo.
   */
  constructor({
    id, pulseraId, tipo, importe, saldoResultante, fecha, referencia, pagoId,
  }) {
    this.id = id;
    this.pulseraId = pulseraId;
    this.tipo = tipo;
    this.importe = importe;
    this.saldoResultante = saldoResultante;
    this.fecha = fecha;
    this.referencia = referencia;
    this.pagoId = pagoId;
    Object.freeze(this);
  }
}

module.exports = { MovimientoSaldo, TipoMovimiento };
