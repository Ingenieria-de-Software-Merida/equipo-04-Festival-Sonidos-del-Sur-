const { InMemoryRepository } = require('./InMemoryRepository');
const { Pulsera, EstadoPulsera } = require('../domain/Pulsera');
const { MovimientoSaldo, TipoMovimiento } = require('../domain/MovimientoSaldo');
const { BusinessRuleError } = require('../domain/BusinessRuleError');

/**
 * Pulseras y movimientos de saldo en memoria (SDD 2.4, IPulseraRepository). La referencia de
 * cada movimiento es única, como el UNIQUE id_idempotencia de MOVIMIENTO_SALDO (SDD 3.1), y
 * el saldo lo cambia siempre la Pulsera, que mantiene el CHECK 0 ≤ saldo ≤ 300 (SDD 3.2).
 */
class PulseraRepository extends InMemoryRepository {
  /**
   * @param {object} [datos]
   * @param {Array<object>} [datos.pulseras] Pulseras (datos precargados o de una prueba).
   * @param {Array<object>} [datos.movimientos] Movimientos de saldo ya registrados.
   */
  constructor({ pulseras = [], movimientos = [] } = {}) {
    super();
    pulseras.forEach((p) => this.guardar(p instanceof Pulsera ? p : new Pulsera(p)));
    this.movimientos = new Map();
    movimientos.forEach((m) => this.movimientos.set(m.referencia, new MovimientoSaldo(m)));
  }

  /**
   * Guarda una pulsera; si es nueva, le da un id «P-n».
   *
   * @param {Pulsera} pulsera
   * @returns {Pulsera} La pulsera guardada.
   */
  guardar(pulsera) {
    if (pulsera.id === undefined) {
      // eslint-disable-next-line no-param-reassign
      pulsera.id = `P-${this.items.size + 1}`;
      while (this.items.has(pulsera.id)) {
        // eslint-disable-next-line no-param-reassign
        pulsera.id = `P-${Number(pulsera.id.slice(2)) + 1}`;
      }
    }
    return this.save(pulsera);
  }

  /**
   * @param {string} chipId Chip leído por el terminal.
   * @returns {Pulsera|null} La pulsera con ese chip, o null.
   */
  porChip(chipId) {
    return this.findAll((p) => p.chipId === chipId)[0] ?? null;
  }

  /**
   * @param {string} entradaId Entrada.
   * @returns {Pulsera|null} La pulsera de la entrada que no está bloqueada; si solo tiene
   *   bloqueadas, la última; si no tiene ninguna, null.
   */
  porEntrada(entradaId) {
    const deLaEntrada = this.findAll((p) => p.entradaId === entradaId);
    return deLaEntrada.find((p) => p.estado !== EstadoPulsera.BLOQUEADA) ?? deLaEntrada.at(-1) ?? null;
  }

  /**
   * @param {string} referencia Clave de idempotencia.
   * @returns {MovimientoSaldo|null} El movimiento ya registrado con esa referencia, o null.
   */
  buscarMovimiento(referencia) {
    return this.movimientos.get(referencia) ?? null;
  }

  /**
   * Registra un movimiento (append-only).
   *
   * @param {MovimientoSaldo} movimiento
   * @returns {MovimientoSaldo} El movimiento registrado.
   * @throws {BusinessRuleError} 409 MOVIMIENTO_DUPLICADO si la referencia ya existe.
   */
  registrarMovimiento(movimiento) {
    if (this.movimientos.has(movimiento.referencia)) {
      throw Object.assign(new BusinessRuleError(409, 'Movimiento duplicado'), { code: 'MOVIMIENTO_DUPLICADO' });
    }
    this.movimientos.set(movimiento.referencia, movimiento);
    return movimiento;
  }

  /**
   * @param {string} pulseraId Pulsera.
   * @returns {Array<MovimientoSaldo>} Sus movimientos, en el orden en que se registraron.
   */
  movimientosDe(pulseraId) {
    return [...this.movimientos.values()].filter((m) => m.pulseraId === pulseraId);
  }

  /**
   * Descuenta un cobro del saldo (SDD 2.4, IPulseraRepository.descontarSaldo). Es el contrato
   * con el que cobra la HU-15.
   *
   * @param {string} pulseraId Pulsera.
   * @param {number} importe Importe en euros, mayor que 0.
   * @param {string} movimientoId Identificador idempotente del cobro.
   * @param {string} [fecha] Fecha y hora del cobro, en ISO 8601.
   * @returns {number} El saldo nuevo.
   * @throws {BusinessRuleError} 404 PULSERA_DESCONOCIDA; 409 MOVIMIENTO_DUPLICADO,
   *   PULSERA_BLOQUEADA o SALDO_INSUFICIENTE; 400 IMPORTE_INVALIDO.
   */
  descontarSaldo(pulseraId, importe, movimientoId, fecha = new Date().toISOString()) {
    const pulsera = this.findById(pulseraId);
    if (!pulsera) {
      throw Object.assign(new BusinessRuleError(404, 'Pulsera desconocida'), { code: 'PULSERA_DESCONOCIDA' });
    }
    if (this.movimientos.has(movimientoId)) {
      throw Object.assign(new BusinessRuleError(409, 'Movimiento duplicado'), { code: 'MOVIMIENTO_DUPLICADO' });
    }
    const saldo = pulsera.cobrar(importe);
    this.registrarMovimiento(new MovimientoSaldo({
      id: movimientoId,
      pulseraId,
      tipo: TipoMovimiento.COBRO,
      importe,
      saldoResultante: saldo,
      fecha,
      referencia: movimientoId,
    }));
    return saldo;
  }
}

module.exports = { PulseraRepository };
