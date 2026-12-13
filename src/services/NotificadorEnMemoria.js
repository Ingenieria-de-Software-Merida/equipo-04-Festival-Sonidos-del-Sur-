/**
 * Implementación falsa del notificador (SDD 2.4, INotificador). El MVP no envía correos:
 * guarda cada envío en memoria para poder consultarlo y probarlo. La implementación real
 * tendría la misma operación.
 */
class NotificadorEnMemoria {
  constructor() {
    this.enviados = [];
  }

  /**
   * Envía un aviso (enviar).
   *
   * @param {Array<string>} destinatarios Correos de destino.
   * @param {string} plantilla entradaEmitida, favorito, alertaAforo o cancelacion.
   * @param {object} datos Datos que rellenan la plantilla.
   * @returns {{envioId: string}} Identificador del envío.
   */
  enviar(destinatarios, plantilla, datos) {
    const envioId = `ENVIO-${this.enviados.length + 1}`;
    this.enviados.push({
      envioId, destinatarios, plantilla, datos,
    });
    return { envioId };
  }
}

module.exports = { NotificadorEnMemoria };
