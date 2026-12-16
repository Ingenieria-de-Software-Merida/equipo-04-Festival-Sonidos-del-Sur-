const request = require('supertest');
const { escenarios } = require('../hu15');
const { createApp } = require('../../src/app');
const { crearBarraDeps } = require('../../src/barraDeps');

escenarios(async (datos, clock, body, status) => {
  const deps = crearBarraDeps(datos, clock);
  const app = createApp({ barraDeps: deps, clock });
  const inicio = performance.now();
  const res = await request(app).post('/barras/B/cobros').send(body).expect(status);
  return { resultado: res.body, deps, ms: performance.now() - inicio };
});
