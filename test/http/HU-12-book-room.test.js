const request = require('supertest');
const { createApp } = require('../../src/app');
const { InMemoryRepository } = require('../../src/repositories/InMemoryRepository');
const { RoomBookingRepository } = require('../../src/repositories/RoomBookingRepository');
const { InMemoryNoticeService } = require('../../src/services/InMemoryNoticeService');
const { fixedClock } = require('../../src/clock');

// Pruebas HTTP del tutorial: HU-12 · Reservar sala (CU-11). Se borran antes de la v1.0.0.
// Comprueban el endpoint completo (ruta, servicio, política y repositorio) a través de
// peticiones reales con Supertest, sin arrancar el servidor ni abrir ningún puerto.
// Cada una comprueba el código de estado y el cuerpo de la respuesta, incluido el texto
// del criterio en los rechazos.

// Crea la aplicación con sus propios datos para cada prueba.
function buildApp(initialBookings = []) {
  return createApp({
    rooms: new InMemoryRepository([{ id: 3, capacity: 6 }]),
    bookings: new RoomBookingRepository(initialBookings),
    notices: new InMemoryNoticeService(),
    clock: fixedClock('2026-12-07T10:00:00'),
  });
}

// El cuerpo de la petición del CA1. Cada prueba cambia solo lo que necesita.
const body = {
  room: 3, user: 'g1', start: '2026-12-07T10:00:00', end: '2026-12-07T12:00:00', people: 5,
};

describe('HU-12 · POST /room-bookings', () => {
  // Éxito: 201 y la reserva completa, con su id y su estado.
  test('HU-12 CA1 · responde 201 con la reserva creada', async () => {
    const response = await request(buildApp()).post('/room-bookings').send(body);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ id: 1, ...body, status: 'PENDING_ARRIVAL' });
  });

  // Rechazos: un código 4xx y el texto del criterio en «reason».
  test('HU-12 CA2 · responde 409 si la franja se solapa con otra reserva', async () => {
    const app = buildApp([
      { room: 3, user: 'g2', start: '2026-12-07T10:00:00', end: '2026-12-07T11:00:00', people: 4 },
    ]);

    const response = await request(app).post('/room-bookings').send(body);

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ reason: 'La sala ya está reservada en esa franja' });
  });

  test('HU-12 CA2 · responde 201 a la franja que empieza cuando acaba la otra', async () => {
    const app = buildApp([
      { room: 3, user: 'g2', start: '2026-12-07T10:00:00', end: '2026-12-07T11:00:00', people: 4 },
    ]);

    const response = await request(app)
      .post('/room-bookings')
      .send({ ...body, start: '2026-12-07T11:00:00' });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ id: 2, start: '2026-12-07T11:00:00' });
  });

  test('HU-12 CA3 · responde 400 a una franja de 3 horas', async () => {
    const response = await request(buildApp())
      .post('/room-bookings')
      .send({ ...body, end: '2026-12-07T13:00:00' });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'La franja tiene que ser de 1 o 2 horas' });
  });

  test('HU-12 CA4 · responde 409 con el mensaje del criterio', async () => {
    const app = buildApp([
      { room: 3, user: 'g1', start: '2026-12-08T10:00:00', end: '2026-12-08T11:00:00', people: 4 },
      { room: 3, user: 'g1', start: '2026-12-09T10:00:00', end: '2026-12-09T11:00:00', people: 4 },
    ]);

    const response = await request(app).post('/room-bookings').send(body);

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ reason: 'Máximo de 2 reservas activas' });
  });

  test('HU-12 CA5 · responde 400 a una sala para 2 personas', async () => {
    const response = await request(buildApp())
      .post('/room-bookings')
      .send({ ...body, people: 2 });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'La sala admite de 3 a 6 personas' });
  });

  test('HU-12 CA5 · responde 400 con más de 7 días de antelación', async () => {
    const response = await request(buildApp())
      .post('/room-bookings')
      .send({ ...body, start: '2026-12-15T10:00:00', end: '2026-12-15T12:00:00' });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'No se puede reservar con más de 7 días de antelación' });
  });

  // Entradas inválidas: lo que llegaría de un cliente que se equivoca.
  test('HU-12 · responde 400 a una petición sin cuerpo', async () => {
    const response = await request(buildApp()).post('/room-bookings');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'Faltan datos de la reserva o no son válidos' });
  });

  test('HU-12 · responde 400 a una sala que no existe', async () => {
    const response = await request(buildApp())
      .post('/room-bookings')
      .send({ ...body, room: 9 });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'No existe la sala 9' });
  });
});
