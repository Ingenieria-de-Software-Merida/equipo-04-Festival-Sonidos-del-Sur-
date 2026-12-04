/**
 * Implementación falsa del servicio de avisos (SDD 2.4, interfaz ServicioAvisos).
 * El MVP no envía correos: guarda cada aviso en memoria para poder consultarlo y probarlo.
 * La implementación real, con el servidor de correo, tendría la misma operación.
 */
class InMemoryNoticeService {
  constructor() {
    this.pending = [];
  }

  /**
   * Registra un aviso para enviarlo después (registrarAvisoPendiente).
   *
   * @param {string} user Usuario al que va el aviso.
   * @param {string} message Texto del aviso.
   */
  registerPendingNotice(user, message) {
    this.pending.push({ user, message });
  }
}

module.exports = { InMemoryNoticeService };
