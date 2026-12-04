/**
 * Error que lanza un servicio cuando una petición incumple una regla o un criterio.
 * La aplicación lo convierte en una respuesta HTTP con su código y su motivo.
 */
class BusinessRuleError extends Error {
  /**
   * @param {number} status Código HTTP de la respuesta (400, 404, 409…).
   * @param {string} reason Texto del criterio del SRS que explica el rechazo.
   */
  constructor(status, reason) {
    super(reason);
    this.name = 'BusinessRuleError';
    this.status = status;
  }
}

module.exports = { BusinessRuleError };
