const { Interval } = require('../domain/Interval');

const ALLOWED_HOURS = [1, 2]; // CU-11 flujo 1a y CA3
const MAX_DAYS_IN_ADVANCE = 7; // RN-13
const MIN_PEOPLE = 3; // RN-13
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Dictámenes de la política (SDD 2.4: ADMISIBLE · FRANJA · DATOS). */
const Verdict = Object.freeze({
  ADMISSIBLE: 'ADMISSIBLE',
  SLOT: 'SLOT',
  DATA: 'DATA',
});

/**
 * Política general de reserva de salas (SDD 2.2, PoliticaGeneral, que realiza la interfaz
 * PoliticaReserva; patrón Strategy). Decide lo que depende solo de la solicitud, sin
 * consultar otras reservas: datos completos, duración, antelación y número de personas.
 */
class GeneralBookingPolicy {
  /**
   * @param {object} dependencies
   * @param {{now: function(): Date}} dependencies.clock Reloj que da «hoy».
   */
  constructor({ clock }) {
    this.clock = clock;
  }

  /**
   * Evalúa una solicitud de reserva (SDD 2.4, evaluarSolicitud).
   *
   * @param {object} request Solicitud (SolicitudReserva): room, user, start, end y people.
   * @param {{id: number, capacity: number}|null} room La sala pedida, o null si no existe.
   * @returns {{verdict: string, reason?: string}} ADMISSIBLE; SLOT si la duración o la
   *   antelación no se permiten; DATA si faltan datos, la sala no existe o el número de
   *   personas no es válido. Los rechazos llevan el texto que se muestra al usuario.
   */
  evaluate(request, room) {
    const interval = new Interval(request.start, request.end);
    const complete = Number.isInteger(request.room)
      && typeof request.user === 'string' && request.user !== ''
      && Number.isInteger(request.people)
      && interval.isValid();

    if (!complete) {
      return { verdict: Verdict.DATA, reason: 'Faltan datos de la reserva o no son válidos' };
    }
    if (!room) {
      return { verdict: Verdict.DATA, reason: `No existe la sala ${request.room}` };
    }
    if (!ALLOWED_HOURS.includes(interval.hours())) {
      return { verdict: Verdict.SLOT, reason: 'La franja tiene que ser de 1 o 2 horas' };
    }
    if (interval.start - this.clock.now() > MAX_DAYS_IN_ADVANCE * MS_PER_DAY) {
      return {
        verdict: Verdict.SLOT,
        reason: `No se puede reservar con más de ${MAX_DAYS_IN_ADVANCE} días de antelación`,
      };
    }
    if (request.people < MIN_PEOPLE || request.people > room.capacity) {
      return {
        verdict: Verdict.DATA,
        reason: `La sala admite de ${MIN_PEOPLE} a ${room.capacity} personas`,
      };
    }
    return { verdict: Verdict.ADMISSIBLE };
  }
}

module.exports = { GeneralBookingPolicy, Verdict };
