/**
 * Fase de precio de un tipo de entrada (SDD 2.2, FasePrecio): anticipada, normal o
 * última hora, con su precio, sus fechas y su cupo (RF-04, RN-05).
 * Sabe si está vigente y si tiene cupo, y descuenta o libera cupo sin dejarlo negativo.
 */
class FasePrecio {
  /**
   * @param {object} datos
   * @param {string} datos.id Identificador, por ejemplo 'F-SAB-N'.
   * @param {string} datos.tipoEntradaId Tipo de entrada al que pertenece.
   * @param {string} datos.nombre Anticipada, Normal o Última hora.
   * @param {number} datos.precio Precio de cada entrada en esta fase, en euros.
   * @param {string} datos.inicio Fecha y hora de inicio, por ejemplo '2027-03-01T00:00:00'.
   * @param {string} datos.fin Fecha y hora de fin.
   * @param {number} datos.cupoRestante Entradas que quedan por vender en esta fase.
   */
  constructor({
    id, tipoEntradaId, nombre, precio, inicio, fin, cupoRestante,
  }) {
    this.id = id;
    this.tipoEntradaId = tipoEntradaId;
    this.nombre = nombre;
    this.precio = precio;
    this.inicio = inicio;
    this.fin = fin;
    this.cupoRestante = cupoRestante;
  }

  /**
   * @param {Date} ahora «Hoy», dado por el reloj.
   * @returns {boolean} true si ahora está entre el inicio y el fin de la fase (RN-05).
   */
  estaVigente(ahora) {
    return new Date(this.inicio) <= ahora && ahora <= new Date(this.fin);
  }

  /**
   * @param {number} cantidad Entradas que se quieren comprar.
   * @returns {boolean} true si quedan al menos esas entradas (SDD 3.2: cupo_restante >= n).
   */
  tieneCupo(cantidad) {
    return this.cupoRestante >= cantidad;
  }

  /** @param {number} cantidad Entradas que se descuentan del cupo. */
  descontarCupo(cantidad) {
    if (!this.tieneCupo(cantidad)) {
      throw new Error(`Cupo insuficiente en la fase ${this.id}`);
    }
    this.cupoRestante -= cantidad;
  }

  /** @param {number} cantidad Entradas que vuelven al cupo (pago rechazado, CU-03 7a). */
  liberarCupo(cantidad) {
    this.cupoRestante += cantidad;
  }
}

module.exports = { FasePrecio };
