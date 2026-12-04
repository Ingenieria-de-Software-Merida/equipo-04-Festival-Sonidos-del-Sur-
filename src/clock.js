/**
 * Reloj real: lo usa el backend en marcha.
 * Los servicios lo reciben en su constructor y nunca llaman a new Date() directamente.
 */
const systemClock = {
  now: () => new Date(),
};

/**
 * Reloj parado en una fecha: lo usan las pruebas para fijar «hoy».
 *
 * @param {string|Date} date Fecha y hora que devolverá siempre, por ejemplo '2026-12-07T10:00:00'.
 * @returns {{now: function(): Date}} Un reloj con la misma forma que systemClock.
 */
function fixedClock(date) {
  const instant = new Date(date);
  return { now: () => new Date(instant) };
}

module.exports = { systemClock, fixedClock };
