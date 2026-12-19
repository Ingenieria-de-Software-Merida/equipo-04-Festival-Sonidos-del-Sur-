const { BusinessRuleError } = require('../domain/BusinessRuleError');

const MENSAJE_ALERTA_90 = 'Aforo al 90 %: 13.500';
const MENSAJE_AFORO_COMPLETO = 'Aforo completo, espere';

/**
 * Casos de uso del aforo (SDD 2.4, AforoService). En la HU-12 solo registrar una
 * entrada en el control de accesos (CU-10): alerta al 90 % y rechazo al 100 %.
 */
class AforoService {
  /**
   * @param {object} dependencias
   * @param {import('../repositories/AforoRepository').AforoRepository} dependencias.aforoRepo
   * @param {import('../repositories/InMemoryRepository').InMemoryRepository} dependencias.pulseras
   *   Pulseras activas que pueden entrar.
   * @param {import('../repositories/InMemoryRepository').InMemoryRepository} dependencias.organizadores
   *   Organizadores que reciben la alerta (con correo).
   * @param {{enviar: function(Array<string>, string, object): object}} dependencias.notificador
   *   Notificador (INotificador); plantilla alertaAforo.
   * @param {{now: function(): Date}} dependencias.clock Reloj («ahora»).
   */
  constructor({
    aforoRepo, pulseras, organizadores, notificador, clock,
  }) {
    this.aforoRepo = aforoRepo;
    this.pulseras = pulseras;
    this.organizadores = organizadores;
    this.notificador = notificador;
    this.clock = clock;
  }

  /**
   * Registra la entrada de una pulsera (CU-10). Si el aforo está completo, no
   * admite. Al llegar a 13.500 avisa a los organizadores.
   *
   * @param {object} peticion
   * @param {string} peticion.pulseraId Identificador de la pulsera leída.
   * @returns {{admitido: boolean, ocupacion: number, alerta: string|null, registradoEn: string}}
   * @throws {BusinessRuleError} 400 si falta la pulsera; 404 si no existe;
   *   409 con «Aforo completo, espere» si ya hay 15.000 (CA2).
   */
  registrarEntrada(peticion = {}) {
    const pulseraId = peticion.pulseraId;
    if (!pulseraId || typeof pulseraId !== 'string') {
      throw new BusinessRuleError(400, 'La petición necesita el identificador de la pulsera');
    }

    const pulsera = this.pulseras.findById(pulseraId);
    if (!pulsera) {
      throw new BusinessRuleError(404, `No existe la pulsera ${pulseraId}`);
    }

    const aforo = this.aforoRepo.obtener();
    if (!aforo.puedeEntrar()) {
      throw new BusinessRuleError(409, MENSAJE_AFORO_COMPLETO);
    }

    const { ocupacion, alcanzoUmbralAlerta } = aforo.registrarEntrada();
    let alerta = null;

    if (alcanzoUmbralAlerta) {
      alerta = MENSAJE_ALERTA_90;
      const destinatarios = this.organizadores.findAll()
        .map((o) => o.correo)
        .filter(Boolean);
      this.notificador.enviar(destinatarios, 'alertaAforo', {
        mensaje: alerta,
        ocupacion,
        registradoEn: this.clock.now().toISOString(),
      });
    }

    return {
      admitido: true,
      ocupacion,
      alerta,
      registradoEn: this.clock.now().toISOString(),
    };
  }
}

module.exports = {
  AforoService,
  MENSAJE_ALERTA_90,
  MENSAJE_AFORO_COMPLETO,
};
