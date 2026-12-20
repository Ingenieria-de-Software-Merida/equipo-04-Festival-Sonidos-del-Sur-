const { BusinessRuleError } = require('./BusinessRuleError');

/** Estados de una pulsera (SDD 2.1, Pulsera: activa/bloqueada; HU-14 CA1: pendiente de vincular). */
const EstadoPulsera = Object.freeze({
  PENDIENTE_VINCULACION: 'PENDIENTE_VINCULACION',
  ACTIVA: 'ACTIVA',
  BLOQUEADA: 'BLOQUEADA',
});

const RECARGA_MINIMA = 10; // RN-14: la recarga mínima es de 10 €
const SALDO_MAXIMO = 300; // RN-14: el saldo máximo por pulsera es de 300 €

/**
 * Pasa euros a céntimos enteros, para sumar y restar sin errores de coma flotante.
 *
 * @param {number} euros Importe en euros, con dos decimales como mucho.
 * @returns {number|null} Los céntimos, o null si no es un importe en euros válido.
 */
function aCentimos(euros) {
  if (typeof euros !== 'number' || !Number.isFinite(euros)) {
    return null;
  }
  const centimos = Math.round(euros * 100);
  return Math.abs(euros * 100 - centimos) < 1e-6 ? centimos : null;
}

/** @returns {string} El importe con coma decimal y dos decimales, por ejemplo «10,00». */
function formatearEuros(euros) {
  return euros.toFixed(2).replace('.', ',');
}

/** Lanza un BusinessRuleError con el código de error del SDD 2.4. */
function rechazar(status, code, reason) {
  throw Object.assign(new BusinessRuleError(status, reason), { code });
}

/**
 * Pulsera del asistente y su monedero (SDD 2.1 y 2.2, Pulsera; SDD 3.1, PULSERA): está
 * vinculada a una entrada, guarda el saldo, su estado y si es VIP. Es la única clase que
 * cambia el saldo, y nunca lo deja por debajo de 0 € ni por encima de 300 € (RN-14).
 *
 * Una entrada que se recarga por internet antes de tener pulsera (HU-14 CA1) tiene una
 * pulsera pendiente de vincular, sin chip: el saldo espera en ella y aparece cuando en la
 * puerta se le vincula el chip.
 *
 * Es una clase compartida, con un solo dueño (HU-14); la HU-15 la usa para cobrar.
 */
class Pulsera {
  /**
   * @param {object} datos
   * @param {string} [datos.id] Identificador; si no lo trae, lo pone el repositorio.
   * @param {string} datos.entradaId Entrada a la que está vinculada.
   * @param {string|null} [datos.chipId] Chip físico; null mientras no se vincule.
   * @param {number} [datos.saldo=0] Saldo en euros.
   * @param {string} [datos.estado] Por defecto, ACTIVA si tiene chip y PENDIENTE_VINCULACION si no.
   * @param {boolean} [datos.esVip=false] true si da acceso a las barras VIP.
   */
  constructor({
    id, entradaId, chipId = null, saldo = 0, estado, esVip = false,
  }) {
    this.id = id;
    this.entradaId = entradaId;
    this.chipId = chipId;
    this.saldo = saldo;
    this.estado = estado ?? (chipId ? EstadoPulsera.ACTIVA : EstadoPulsera.PENDIENTE_VINCULACION);
    this.esVip = esVip;
  }

  /**
   * La pulsera de una entrada que todavía no la tiene: sin chip y con 0 € (HU-14 CA1).
   *
   * @param {string} entradaId Entrada.
   * @param {boolean} [esVip=false] true si la entrada es VIP.
   * @returns {Pulsera} Una pulsera nueva, pendiente de vincular.
   */
  static paraEntrada(entradaId, esVip = false) {
    return new Pulsera({ entradaId, esVip });
  }

  /** @returns {boolean} true si está bloqueada (pulsera perdida, RN-30). */
  estaBloqueada() {
    return this.estado === EstadoPulsera.BLOQUEADA;
  }

  /**
   * Comprueba, sin cambiar nada, que la recarga se puede hacer (RN-14). El servicio la llama
   * antes de cobrar, para no cobrar una recarga que luego no se puede sumar (CU-12, paso 3).
   *
   * @param {number} importe Importe de la recarga en euros.
   * @throws {BusinessRuleError} 400 IMPORTE_INVALIDO o RECARGA_MINIMA (CA3); 409
   *   PULSERA_BLOQUEADA o SALDO_MAXIMO (CA2).
   */
  comprobarRecarga(importe) {
    const centimos = aCentimos(importe);
    if (centimos === null || centimos <= 0) {
      rechazar(400, 'IMPORTE_INVALIDO', 'El importe de la recarga no es válido');
    }
    if (centimos < RECARGA_MINIMA * 100) {
      rechazar(400, 'RECARGA_MINIMA', `La recarga mínima es de ${RECARGA_MINIMA} €`);
    }
    if (this.estaBloqueada()) {
      rechazar(409, 'PULSERA_BLOQUEADA', 'La pulsera está bloqueada');
    }
    const cabe = SALDO_MAXIMO * 100 - aCentimos(this.saldo);
    if (centimos > cabe) {
      rechazar(409, 'SALDO_MAXIMO', `El saldo máximo de la pulsera es de ${SALDO_MAXIMO} €: `
        + `puedes recargar como máximo ${formatearEuros(Math.max(cabe, 0) / 100)} €`);
    }
  }

  /**
   * Suma una recarga al saldo (SDD 2.1, «permite recargar»; RN-14).
   *
   * @param {number} importe Importe en euros: al menos 10 € y sin pasar de 300 € de saldo.
   * @returns {number} El saldo nuevo.
   * @throws {BusinessRuleError} Los mismos que comprobarRecarga; si lanza, el saldo no cambia.
   */
  recargar(importe) {
    this.comprobarRecarga(importe);
    this.saldo = (aCentimos(this.saldo) + aCentimos(importe)) / 100;
    return this.saldo;
  }

  /**
   * Descuenta un cobro del saldo (SDD 2.1, «permite cobrar»; RN-14: el saldo nunca es
   * negativo). Lo usa la HU-15 a través de IPulseraRepository.descontarSaldo.
   *
   * @param {number} importe Importe en euros, mayor que 0.
   * @returns {number} El saldo que queda.
   * @throws {BusinessRuleError} 400 IMPORTE_INVALIDO; 409 PULSERA_BLOQUEADA o SALDO_INSUFICIENTE.
   */
  cobrar(importe) {
    const centimos = aCentimos(importe);
    if (centimos === null || centimos <= 0) {
      rechazar(400, 'IMPORTE_INVALIDO', 'Importe inválido');
    }
    if (this.estado !== EstadoPulsera.ACTIVA) {
      rechazar(409, 'PULSERA_BLOQUEADA', 'Pulsera bloqueada');
    }
    const resto = aCentimos(this.saldo) - centimos;
    if (resto < 0) {
      rechazar(409, 'SALDO_INSUFICIENTE', `Saldo insuficiente: ${formatearEuros(this.saldo)} €`);
    }
    this.saldo = resto / 100;
    return this.saldo;
  }

  /**
   * Vincula el chip físico en la puerta (canje del QR, CU-08): la pulsera pasa a activa y
   * conserva el saldo recargado antes (HU-14 CA1).
   *
   * @param {string} chipId Chip de la pulsera física.
   * @throws {BusinessRuleError} 409 si ya tenía un chip.
   */
  vincular(chipId) {
    if (this.chipId) {
      rechazar(409, 'PULSERA_YA_VINCULADA', 'La pulsera ya está vinculada');
    }
    this.chipId = chipId;
    this.estado = EstadoPulsera.ACTIVA;
  }
}

module.exports = {
  Pulsera, EstadoPulsera, RECARGA_MINIMA, SALDO_MAXIMO, aCentimos, formatearEuros,
};
