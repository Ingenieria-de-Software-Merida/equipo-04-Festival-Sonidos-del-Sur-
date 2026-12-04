const { InMemoryRepository } = require('./InMemoryRepository');
const { RoomBooking } = require('../domain/RoomBooking');

const MAX_ACTIVE_BOOKINGS = 2; // RN-13

/** Resultados de registerIfAdmissible (SDD 2.4: CREADA · OCUPADA · LÍMITE). */
const RegistrationResult = Object.freeze({
  CREATED: 'CREATED',
  OCCUPIED: 'OCCUPIED',
  LIMIT: 'LIMIT',
});

/**
 * Reservas de sala en memoria (SDD 2.4, RepositorioReservas).
 * Las comprobaciones que dependen de otras reservas, el solapamiento (RN-07) y el límite
 * de reservas activas (RN-13), se hacen aquí, junto con el registro, como decide el
 * ADR-02: en el SDD es una transacción de la base de datos; en memoria, comprobar y
 * guardar ocurren seguidos sin que nada se intercale.
 */
class RoomBookingRepository extends InMemoryRepository {
  /**
   * @param {Array<object>} initialBookings Reservas con las que arranca (datos precargados
   *   o datos preparados por una prueba). Se convierten en objetos RoomBooking.
   */
  constructor(initialBookings = []) {
    super(initialBookings.map((data) => (data instanceof RoomBooking ? data : new RoomBooking(data))));
  }

  /**
   * Registra la reserva solo si la sala está libre en su intervalo y el usuario no tiene
   * ya el máximo de reservas activas (SDD 2.4, registrarSiAdmisible).
   *
   * @param {RoomBooking} booking Reserva nueva, sin id.
   * @returns {{result: string, booking?: RoomBooking}} CREATED con la reserva guardada,
   *   OCCUPIED si se solapa con otra reserva activa de la sala o LIMIT si el usuario ya tiene
   *   el máximo de reservas activas. Si no es CREATED, no guarda nada.
   */
  registerIfAdmissible(booking) {
    const active = this.findAll((other) => other.isActive());
    const interval = booking.interval();

    if (active.some((other) => other.room === booking.room && other.interval().overlaps(interval))) {
      return { result: RegistrationResult.OCCUPIED };
    }
    if (active.filter((other) => other.user === booking.user).length >= MAX_ACTIVE_BOOKINGS) {
      return { result: RegistrationResult.LIMIT };
    }
    return { result: RegistrationResult.CREATED, booking: this.save(booking) };
  }
}

module.exports = { RoomBookingRepository, RegistrationResult, MAX_ACTIVE_BOOKINGS };
