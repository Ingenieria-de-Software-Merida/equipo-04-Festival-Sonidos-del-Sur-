const { BusinessRuleError } = require('../domain/BusinessRuleError');
const { RoomBooking } = require('../domain/RoomBooking');
const { Verdict } = require('./GeneralBookingPolicy');
const { RegistrationResult, MAX_ACTIVE_BOOKINGS } = require('../repositories/RoomBookingRepository');

/** Texto de cada rechazo del repositorio; el de LIMIT es el mensaje de la HU-12 CA4. */
const REJECTION_REASONS = {
  [RegistrationResult.OCCUPIED]: 'La sala ya está reservada en esa franja',
  [RegistrationResult.LIMIT]: `Máximo de ${MAX_ACTIVE_BOOKINGS} reservas activas`,
};

/**
 * Casos de uso de las salas de trabajo (SDD 2.2, ServicioReservas). En la HU-12 solo
 * reservar (CU-11). Coordina la política, el repositorio y los avisos, sin decidir por sí
 * mismo ni guardar datos.
 */
class RoomBookingService {
  /**
   * @param {object} dependencies
   * @param {import('../repositories/InMemoryRepository').InMemoryRepository} dependencies.rooms
   *   Salas de trabajo, con su id y su capacidad.
   * @param {import('../repositories/RoomBookingRepository').RoomBookingRepository} dependencies.bookings
   *   Reservas de sala.
   * @param {import('./GeneralBookingPolicy').GeneralBookingPolicy} dependencies.policy
   *   Política que evalúa cada solicitud (PoliticaReserva).
   * @param {{registerPendingNotice: function(string, string): void}} dependencies.notices
   *   Servicio de avisos (ServicioAvisos).
   */
  constructor({
    rooms, bookings, policy, notices,
  }) {
    this.rooms = rooms;
    this.bookings = bookings;
    this.policy = policy;
    this.notices = notices;
  }

  /**
   * Reserva una sala para un grupo (SDD 2.4, reservar; secuencia 1 de CU-11).
   *
   * @param {object} request Solicitud: room, user, start, end y people.
   * @returns {RoomBooking} La reserva creada, con su id y pendiente de llegada.
   * @throws {BusinessRuleError} 400 si la política la rechaza (FRANJA o DATOS); 409 si la
   *   sala está ocupada en esa franja (OCUPADA, CA2) o el usuario ya tiene 2 reservas
   *   activas (LÍMITE, CA4).
   */
  book(request = {}) {
    const room = this.rooms.findById(request.room);
    const { verdict, reason } = this.policy.evaluate(request, room);
    if (verdict !== Verdict.ADMISSIBLE) {
      throw new BusinessRuleError(400, reason);
    }

    const { result, booking } = this.bookings.registerIfAdmissible(new RoomBooking({
      room: request.room,
      user: request.user,
      start: request.start,
      end: request.end,
      people: request.people,
    }));
    if (result !== RegistrationResult.CREATED) {
      throw new BusinessRuleError(409, REJECTION_REASONS[result]);
    }

    this.notices.registerPendingNotice(booking.user, `Reserva ${booking.id} de la sala ${booking.room} confirmada`);
    return booking;
  }
}

module.exports = { RoomBookingService };
