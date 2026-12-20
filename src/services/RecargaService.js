const { BusinessRuleError } = require('../domain/BusinessRuleError');
const { Pulsera } = require('../domain/Pulsera');
const { MovimientoSaldo, TipoMovimiento } = require('../domain/MovimientoSaldo');

/**
 * Recarga del monedero (SDD 2.1, MonederoService: orquesta CU-12 a CU-15). Es la parte de la HU-14,
 * recargar (CU-12), en su propio fichero para no tocar el MonederoService de la HU-15. Las reglas del saldo (RN-14) están en la Pulsera: el servicio solo
 * coordina la entrada, la pulsera, la pasarela de pago y el registro del movimiento.
 */
class RecargaService {
  /**
   * @param {object} dependencias
   * @param {{findById: function(string): object|null}} dependencias.entradas Entradas emitidas
   *   (IEntradaRepository).
   * @param {import('../repositories/PulseraRepository').PulseraRepository} dependencias.pulseras
   *   Pulseras y movimientos de saldo (IPulseraRepository).
   * @param {{autorizarCobro: function(number, string, string): {estado: string, pagoId?: string}}}
   *   dependencias.pasarelaPago Pasarela de pago (IPasarelaPago).
   * @param {{now: function(): Date}} dependencias.clock Reloj que da «ahora».
   */
  constructor({
    entradas, pulseras, pasarelaPago, clock,
  }) {
    this.entradas = entradas;
    this.pulseras = pulseras;
    this.pasarelaPago = pasarelaPago;
    this.clock = clock;
    this.ultimaRecarga = 0;
  }

  /**
   * Recarga saldo por internet en la pulsera de una entrada (SDD 2.4, recargar; CU-12).
   * Si la entrada todavía no tiene pulsera, el saldo queda en una pulsera pendiente de
   * vincular y aparece al vincularla en la puerta (HU-14 CA1).
   *
   * @param {object} peticion
   * @param {string} peticion.entradaId Entrada a la que se asocia la recarga (RF-17).
   * @param {number} peticion.importe Importe en euros: de 10 € al que quepa hasta 300 €.
   * @param {string} [peticion.referencia] Clave de idempotencia: si se repite, devuelve la
   *   recarga ya hecha sin cobrar ni sumar otra vez (CU-12, respuesta de pago repetida).
   * @returns {{recargaId: string, entradaId: string, pulseraId: string, importe: number,
   *   saldo: number, estadoPulsera: string, pagoId: string, repetida: boolean}} La recarga.
   * @throws {BusinessRuleError} 400 si falta la entrada, el importe no vale o es menor de
   *   10 € (CA3); 404 si la entrada no existe; 409 si la pulsera está bloqueada o se pasaría
   *   de 300 € (CA2); 402 si el pago se rechaza. Si lanza, el saldo no cambia.
   */
  recargar({ entradaId, importe, referencia } = {}) {
    // 1. Identificar el monedero (CU-12, paso 1)
    if (typeof entradaId !== 'string' || entradaId.trim() === '') {
      throw new BusinessRuleError(400, 'Falta la entrada a la que se asocia la recarga');
    }
    if (referencia !== undefined) {
      const repetida = this.pulseras.buscarMovimiento(referencia);
      if (repetida) {
        return { ...this.resultado(repetida), repetida: true };
      }
    }
    if (!this.entradas.findById(entradaId)) {
      throw new BusinessRuleError(404, `No existe la entrada ${entradaId}`);
    }
    const pulsera = this.pulseras.porEntrada(entradaId) ?? Pulsera.paraEntrada(entradaId);

    // 2. y 3. Comprobar el importe y el saldo máximo, antes de cobrar (RN-14, CA2, CA3)
    pulsera.comprobarRecarga(importe);

    // 4. Cobrar; si el pago se rechaza, nada cambia (CU-12, pago rechazado)
    const recargaId = `R-${this.ultimaRecarga + 1}`;
    const pago = this.pasarelaPago.autorizarCobro(importe, 'recarga', recargaId);
    if (pago.estado !== 'AUTORIZADO') {
      throw new BusinessRuleError(402, 'El pago ha sido rechazado');
    }

    // 5. Sumar el importe una sola vez y registrar el movimiento
    this.ultimaRecarga += 1;
    const saldo = pulsera.recargar(importe);
    this.pulseras.guardar(pulsera);
    const movimiento = this.pulseras.registrarMovimiento(new MovimientoSaldo({
      id: recargaId,
      pulseraId: pulsera.id,
      tipo: TipoMovimiento.RECARGA,
      importe,
      saldoResultante: saldo,
      fecha: this.clock.now().toISOString(),
      referencia: referencia ?? recargaId,
      pagoId: pago.pagoId,
    }));
    return { ...this.resultado(movimiento), repetida: false };
  }

  /** La respuesta de una recarga a partir de su movimiento. */
  resultado(movimiento) {
    const pulsera = this.pulseras.findById(movimiento.pulseraId);
    return {
      recargaId: movimiento.id,
      entradaId: pulsera.entradaId,
      pulseraId: movimiento.pulseraId,
      importe: movimiento.importe,
      saldo: movimiento.saldoResultante,
      estadoPulsera: pulsera.estado,
      pagoId: movimiento.pagoId,
    };
  }
}

module.exports = { RecargaService };
