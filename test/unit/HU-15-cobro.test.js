const { escenarios } = require('../hu15');
const { MonederoService } = require('../../src/services/MonederoService');
const { crearBarraDeps } = require('../../src/barraDeps');

escenarios((datos, clock, body, status) => {
  const deps = crearBarraDeps(datos, clock);
  const servicio = new MonederoService(deps);
  const inicio = performance.now();
  let resultado;
  try {
    resultado = servicio.cobrarEnBarra('B', body.pulseraChipId, body.lineasPedido);
    expect(status).toBe(201);
  } catch (error) {
    expect(error.status).toBe(status);
    resultado = { reason: error.message };
  }
  return { resultado, deps, ms: performance.now() - inicio };
});

test('HU-15 CA1 · un movimiento repetido no descuenta dos veces', () => {
  const p = { id: '1', saldo: 20, estado: 'ACTIVA' };
  const { pulseras } = crearBarraDeps({ pulseras: [p] });
  pulseras.descontarSaldo('1', 6, 'm');
  expect(() => pulseras.descontarSaldo('1', 6, 'm')).toThrow('Movimiento duplicado');
  expect(p.saldo).toBe(14);
});
