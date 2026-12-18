/**
 * Implementación falsa de la pasarela de pago (SDD 2.4, IPasarelaPago). El MVP no cobra de
 * verdad: autoriza o rechaza según se configure y guarda los cobros autorizados para poder
 * consultarlos y probarlos. La implementación real, con el proveedor PCI-DSS, tendría la
 * misma operación.
 */
class PasarelaPagoEnMemoria {
  /**
   * @param {object} [opciones]
   * @param {boolean} [opciones.autoriza=true] false para simular un pago rechazado.
   */
  constructor({ autoriza = true } = {}) {
    this.autoriza = autoriza;
    this.cobros = [];
  }

  /**
   * Autoriza un cobro (autorizarCobro).
   *
   * @param {number} importe Importe en euros.
   * @param {string} concepto compra, recarga o cambioTitular.
   * @param {string} referenciaExterna Identificador de la operación que se cobra.
   * @returns {{estado: string, pagoId?: string}} AUTORIZADO con su pagoId, o PAGO_RECHAZADO.
   */
  autorizarCobro(importe, concepto, referenciaExterna) {
    if (!this.autoriza) {
      return { estado: 'PAGO_RECHAZADO' };
    }
    const pagoId = `PAGO-${this.cobros.length + 1}`;
    this.cobros.push({
      pagoId, importe, concepto, referenciaExterna,
    });
    return { estado: 'AUTORIZADO', pagoId };
  }
}

module.exports = { PasarelaPagoEnMemoria };
