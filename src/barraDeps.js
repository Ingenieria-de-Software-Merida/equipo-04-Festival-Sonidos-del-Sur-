const { InMemoryRepository } = require('./repositories/InMemoryRepository');
const { PulseraCobroRepository } = require('./repositories/PulseraCobroRepository');
const { PoliticaAlcohol } = require('./domain/Cobro');
const { systemClock } = require('./clock');

function crearBarraDeps(datos, clock = systemClock) {
  const movimientos = new Map();
  return {
    clock, movimientos, auditoria: [],
    pulseras: new PulseraCobroRepository(datos.pulseras, movimientos),
    barras: new InMemoryRepository(datos.barras),
    politica: new PoliticaAlcohol(new InMemoryRepository(datos.entradas), clock),
  };
}
module.exports = { crearBarraDeps };
