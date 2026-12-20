/** Estados de una entrada (SDD 2.2: reservada · emitida · anulada · canjeada). En la HU-03, emitida. */
const EstadoEntrada = Object.freeze({
  EMITIDA: 'EMITIDA',
});

const EDAD_GRATUITA = 12; // RN-03: los menores de 12 años entran gratis

/**
 * Edad cumplida en una fecha (RN-03: «edad cumplida el día de acceso»). Se calcula con el
 * año, el mes y el día, sin horas, para que no dependa de la zona horaria de la máquina.
 *
 * @param {string} fechaNacimiento Por ejemplo '2015-07-02'.
 * @param {string} fecha Día en que se calcula la edad, por ejemplo '2027-07-02'.
 * @returns {number} Años cumplidos ese día.
 */
function edadEn(fechaNacimiento, fecha) {
  const [anioNac, mesNac, diaNac] = fechaNacimiento.slice(0, 10).split('-').map(Number);
  const [anio, mes, dia] = fecha.slice(0, 10).split('-').map(Number);
  const yaCumplidos = mes > mesNac || (mes === mesNac && dia >= diaNac);
  return anio - anioNac - (yaCumplidos ? 0 : 1);
}

/**
 * Entrada nominal (SDD 2.2, Entrada): titular, tipo, fase, precio pagado y su QR vigente
 * (RN-06, RN-07). Nace emitida, con un único QR.
 */
class Entrada {
  /**
   * @param {object} datos
   * @param {string} datos.compraId Compra en la que se emitió.
   * @param {string} datos.tipoEntradaId Tipo de entrada (día, abono o VIP).
   * @param {string} datos.fasePrecioId Fase en la que se vendió.
   * @param {{nombre: string, apellidos: string, documento: string, fechaNacimiento: string}} datos.titular
   * @param {number} datos.precio Precio pagado: el de la fase, o 0 si es gratuita.
   * @param {string} datos.qr Código QR de la entrada, distinto en cada una.
   */
  constructor({
    id, compraId, tipoEntradaId, fasePrecioId, titular, precio, qr, estado = EstadoEntrada.EMITIDA,
  }) {
    this.id = id;
    this.compraId = compraId;
    this.tipoEntradaId = tipoEntradaId;
    this.fasePrecioId = fasePrecioId;
    this.titular = titular;
    this.precio = precio;
    this.gratuita = precio === 0;
    this.qr = qr;
    this.estado = estado;
  }

  /**
   * @param {{fechaNacimiento: string}} titular Titular de la entrada.
   * @param {string} fechaAcceso Día del festival para el que vale la entrada.
   * @returns {boolean} true si el titular tiene menos de 12 años ese día (RN-03, HU-03 CA3).
   */
  static esGratuita(titular, fechaAcceso) {
    return edadEn(titular.fechaNacimiento, fechaAcceso) < EDAD_GRATUITA;
  }
}

module.exports = {
  Entrada, EstadoEntrada, edadEn, EDAD_GRATUITA,
};
