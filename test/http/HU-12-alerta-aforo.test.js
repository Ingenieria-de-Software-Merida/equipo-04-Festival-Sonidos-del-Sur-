const request = require('supertest');
const { createApp } = require('../../src/app');
const { fixedClock } = require('../../src/clock');
const { InMemoryRepository } = require('../../src/repositories/InMemoryRepository');
const { AforoRepository } = require('../../src/repositories/AforoRepository');
const { NotificadorEnMemoria } = require('../../src/services/NotificadorEnMemoria');
const {
  MENSAJE_ALERTA_90, MENSAJE_AFORO_COMPLETO,
} = require('../../src/services/AforoService');

// Pruebas HTTP de la HU-12: POST /aforo/entradas.

function buildApp({ ocupacion = 0, notificador = new NotificadorEnMemoria() } = {}) {
  return {
    app: createApp({
      aforo: new AforoRepository({
        capacidad: 15000, ocupacion, umbralAlerta: 13500,
      }),
      pulserasAforo: new InMemoryRepository([
        { id: 'P-1', titular: 'Lucía Pérez', tipo: 'GENERAL' },
        { id: 'P-2', titular: 'Mario Gil', tipo: 'GENERAL' },
      ]),
      organizadores: new InMemoryRepository([
        { id: 'ORG-1', correo: 'org1@festival.example' },
      ]),
      notificador,
      clock: fixedClock('2027-07-03T20:00:00'),
    }),
    notificador,
  };
}

describe('HU-12 · Alerta de aforo (POST /aforo/entradas)', () => {
  test('HU-12 CA1 · con 13.499 responde 201 y alerta al 90 %', async () => {
    const { app, notificador } = buildApp({ ocupacion: 13499 });

    const response = await request(app).post('/aforo/entradas').send({ pulseraId: 'P-1' });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      admitido: true, ocupacion: 13500, alerta: MENSAJE_ALERTA_90,
    });
    expect(notificador.enviados).toHaveLength(1);
    expect(notificador.enviados[0].datos.mensaje).toBe(MENSAJE_ALERTA_90);
  });

  test('HU-12 CA2 · con 15.000 responde 409 «Aforo completo, espere»', async () => {
    const { app } = buildApp({ ocupacion: 15000 });

    const response = await request(app).post('/aforo/entradas').send({ pulseraId: 'P-1' });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ reason: MENSAJE_AFORO_COMPLETO });
  });

  test.each([
    [13499, 201],
    [15000, 409],
  ])('HU-12 · ocupación %i: responde %i', async (ocupacion, status) => {
    const { app } = buildApp({ ocupacion });

    const response = await request(app).post('/aforo/entradas').send({ pulseraId: 'P-2' });

    expect(response.status).toBe(status);
  });

  test('HU-12 límite · 14.999 admite y deja ocupación en 15.000', async () => {
    const { app } = buildApp({ ocupacion: 14999 });

    const response = await request(app).post('/aforo/entradas').send({ pulseraId: 'P-1' });

    expect(response.status).toBe(201);
    expect(response.body.ocupacion).toBe(15000);
    expect(response.body.alerta).toBeNull();
  });

  test('HU-12 · pulsera inexistente: 404', async () => {
    const { app } = buildApp();

    const response = await request(app).post('/aforo/entradas').send({ pulseraId: 'P-X' });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ reason: 'No existe la pulsera P-X' });
  });

  test('HU-12 · sin pulseraId: 400', async () => {
    const { app } = buildApp();

    const response = await request(app).post('/aforo/entradas').send({});

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      reason: 'La petición necesita el identificador de la pulsera',
    });
  });

  test('HU-12 · cuerpo que no es JSON: 400', async () => {
    const { app } = buildApp();

    const response = await request(app)
      .post('/aforo/entradas')
      .set('Content-Type', 'application/json')
      .send('{ no es json');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'El cuerpo de la petición no es JSON válido' });
  });
});
