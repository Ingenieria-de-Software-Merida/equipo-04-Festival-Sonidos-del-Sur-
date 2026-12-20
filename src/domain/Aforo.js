/**
 * Estado del aforo del recinto (SDD 2.2, Aforo). Capacidad 15.000 (RN-12);
 * umbral de alerta al 90 % = 13.500 (RN-13).
 */
class Aforo {
  /**
   * @param {object} datos
   * @param {number} [datos.capacidad=15000] Plazas máximas del recinto.
   * @param {number} [datos.ocupacion=0] Personas dentro ahora.
   * @param {number} [datos.umbralAlerta=13500] Ocupación a la que salta la alerta del 90 %.
   */
  constructor({ capacidad = 15000, ocupacion = 0, umbralAlerta = 13500 } = {}) {
    this.capacidad = capacidad;
    this.ocupacion = ocupacion;
    this.umbralAlerta = umbralAlerta;
  }

  /**
   * @returns {boolean} true si cabe una persona más.
   */
  puedeEntrar() {
    return this.ocupacion < this.capacidad;
  }

  /**
   * Registra una entrada: sube la ocupación en 1.
   *
   * @returns {{ocupacion: number, alcanzoUmbralAlerta: boolean}} Nueva ocupación y si
   *   esta entrada acaba de llegar al umbral del 90 %.
   */
  registrarEntrada() {
    this.ocupacion += 1;
    return {
      ocupacion: this.ocupacion,
      alcanzoUmbralAlerta: this.ocupacion === this.umbralAlerta,
    };
  }
}

module.exports = { Aforo };
