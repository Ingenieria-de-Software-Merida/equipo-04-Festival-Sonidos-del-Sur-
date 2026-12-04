const MS_PER_HOUR = 60 * 60 * 1000;

/**
 * Intervalo de tiempo [inicio, fin) de una reserva de sala (SDD 2.2, clase Intervalo).
 * El inicio está dentro del intervalo y el fin no: de 10:00 a 11:00 y de 11:00 a 12:00
 * no se solapan (CU-11, postcondiciones).
 */
class Interval {
  /**
   * @param {string|Date} start Inicio del intervalo.
   * @param {string|Date} end Fin del intervalo.
   */
  constructor(start, end) {
    this.start = new Date(start);
    this.end = new Date(end);
  }

  /**
   * @returns {boolean} true si el inicio y el fin son fechas válidas y el fin va después del inicio.
   */
  isValid() {
    return !Number.isNaN(this.start.getTime())
      && !Number.isNaN(this.end.getTime())
      && this.start < this.end;
  }

  /**
   * @returns {number} Duración en horas, con decimales si no es exacta.
   */
  hours() {
    return (this.end - this.start) / MS_PER_HOUR;
  }

  /**
   * Comprobación en la que se apoya RN-07: dos reservas activas de la misma sala no se solapan.
   *
   * @param {Interval} other Otro intervalo.
   * @returns {boolean} true si los dos intervalos comparten algún instante.
   */
  overlaps(other) {
    return this.start <= other.end && other.start <= this.end;
  }
}

module.exports = { Interval };
