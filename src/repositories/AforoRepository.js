const { Aforo } = require('../domain/Aforo');

/**
 * Repositorio del aforo en memoria (SDD 2.4, IAforoRepository). Un solo estado
 * de ocupación del recinto.
 */
class AforoRepository {
  /**
   * @param {object} [inicial] capacidad, ocupacion, umbralAlerta.
   */
  constructor(inicial = {}) {
    this.aforo = new Aforo(inicial);
  }

  /**
   * @returns {Aforo} El estado actual del aforo.
   */
  obtener() {
    return this.aforo;
  }

  /**
   * Sustituye la ocupación (útil en pruebas y datos precargados).
   *
   * @param {number} ocupacion Personas dentro.
   */
  fijarOcupacion(ocupacion) {
    this.aforo.ocupacion = ocupacion;
  }
}

module.exports = { AforoRepository };
