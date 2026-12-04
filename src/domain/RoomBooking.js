const { Interval } = require('./Interval');

/**
 * Estados de una reserva de sala (SDD 2.2). La HU-12 solo necesita el estado con el que
 * nace la reserva; la HU-13 (liberar la sala) añadirá los demás.
 */
const RoomBookingStatus = Object.freeze({
  PENDING_ARRIVAL: 'PENDING_ARRIVAL', // «pendiente de llegada» (CU-11, postcondiciones)
});

/**
 * Reserva de una sala: une a un usuario con una sala durante un intervalo (SDD 2.2,
 * clase Reserva de sala).
 */
class RoomBooking {
  /**
   * @param {object} data
   * @param {number} [data.id] Identificador; lo pone el repositorio al guardarla.
   * @param {number} data.room Id de la sala.
   * @param {string} data.user Usuario que reserva para su grupo.
   * @param {string} data.start Inicio de la franja, por ejemplo '2026-12-07T10:00:00'.
   * @param {string} data.end Fin de la franja.
   * @param {number} data.people Personas del grupo.
   * @param {string} [data.status] Estado; por defecto, pendiente de llegada.
   */
  constructor({
    id, room, user, start, end, people, status = RoomBookingStatus.PENDING_ARRIVAL,
  }) {
    this.id = id;
    this.room = room;
    this.user = user;
    this.start = start;
    this.end = end;
    this.people = people;
    this.status = status;
  }

  /**
   * @returns {Interval} El intervalo [inicio, fin) de la reserva.
   */
  interval() {
    return new Interval(this.start, this.end);
  }

  /**
   * Una reserva activa ocupa su sala (RN-07) y cuenta en el límite del usuario (RN-13).
   *
   * @returns {boolean} true si la reserva está activa.
   */
  isActive() {
    return this.status === RoomBookingStatus.PENDING_ARRIVAL;
  }
}

module.exports = { RoomBooking, RoomBookingStatus };
