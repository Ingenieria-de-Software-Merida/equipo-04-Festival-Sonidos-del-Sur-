const { Interval } = require('../../src/domain/Interval');
const { RoomBookingStatus } = require('../../src/domain/RoomBooking');
const { InMemoryRepository } = require('../../src/repositories/InMemoryRepository');
const { RoomBookingRepository } = require('../../src/repositories/RoomBookingRepository');
const { GeneralBookingPolicy } = require('../../src/services/GeneralBookingPolicy');
const { InMemoryNoticeService } = require('../../src/services/InMemoryNoticeService');
const { RoomBookingService } = require('../../src/services/RoomBookingService');
const { fixedClock } = require('../../src/clock');

// Pruebas unitarias del tutorial: HU-12 · Reservar sala (CU-11). Se borran antes de la v1.0.0.
// Cada bloque enseña un tipo de prueba, en este orden:
//   1. Una clase del dominio.
//   2. Un criterio de aceptación, una prueba.
//   3. Particiones de equivalencia.
//   4. Valores límite.
//   5. Entradas inválidas.
//   6. Dobles de prueba para un servicio externo.
// Todas preparan sus propios datos y fijan «hoy» con fixedClock: ninguna depende de otra,
// del día en que se ejecuta ni de data/preloaded.json.

const TODAY = '2026-12-07T10:00:00';

// Prepara un servicio nuevo para cada prueba, con la sala 3 (6 plazas) del SRS.
function setUp({ initialBookings = [], notices = new InMemoryNoticeService() } = {}) {
  const rooms = new InMemoryRepository([{ id: 3, capacity: 6 }]);
  const bookings = new RoomBookingRepository(initialBookings);
  const policy = new GeneralBookingPolicy({ clock: fixedClock(TODAY) });
  const service = new RoomBookingService({
    rooms, bookings, policy, notices,
  });
  return { service, bookings, notices };
}

// Una solicitud válida: la del CA1. Cada prueba cambia solo lo que necesita.
function bookingRequest(changes = {}) {
  return {
    room: 3, user: 'g1', start: '2026-12-07T10:00:00', end: '2026-12-07T12:00:00', people: 5, ...changes,
  };
}

// Una reserva activa de otro grupo en la sala 3, de 10:00 a 11:00 (la del CA2).
const OTHER_GROUP_BOOKING = {
  room: 3, user: 'g2', start: '2026-12-07T10:00:00', end: '2026-12-07T11:00:00', people: 4,
};

// 1. Una clase del dominio: se crea el objeto y se llama a su método, sin servicio ni
//    repositorios. Interval.overlaps es la comprobación en la que se apoya RN-07.
describe('HU-12 · Interval (dominio)', () => {
  test.each([
    ['10:00', '12:00', true],
    ['10:30', '11:30', true],
    ['09:00', '10:00', false],
    ['11:00', '12:00', false],
  ])('HU-12 RN-07 · de %s a %s frente a 10:00–11:00: se solapan = %s', (start, end, expected) => {
    const booked = new Interval('2026-12-07T10:00:00', '2026-12-07T11:00:00');
    const requested = new Interval(`2026-12-07T${start}:00`, `2026-12-07T${end}:00`);

    expect(requested.overlaps(booked)).toBe(expected);
  });
});

describe('HU-12 · Reservar sala (servicio)', () => {
  // 2. Un criterio, una prueba: los valores del SRS, el resultado y su efecto en los datos.
  //    Tres partes separadas por una línea en blanco: preparar, ejecutar y comprobar.
  test('HU-12 CA1 · crea la reserva si la sala está libre', () => {
    const { service, bookings } = setUp();

    const booking = service.book(bookingRequest());

    expect(booking).toMatchObject({
      id: 1, room: 3, user: 'g1', people: 5, status: RoomBookingStatus.PENDING_ARRIVAL,
    });
    expect(bookings.findAll()).toHaveLength(1);
  });

  test('HU-12 CA2 · rechaza una franja que se solapa con otra reserva', () => {
    const { service, bookings } = setUp({ initialBookings: [OTHER_GROUP_BOOKING] });

    expect(() => service.book(bookingRequest())).toThrow('La sala ya está reservada en esa franja');
    expect(bookings.findAll()).toHaveLength(1);
  });

  test('HU-12 CA2 · acepta la franja que empieza cuando acaba la otra', () => {
    const { service } = setUp({ initialBookings: [OTHER_GROUP_BOOKING] });

    const booking = service.book(bookingRequest({ start: '2026-12-07T11:00:00' }));

    expect(booking.id).toBe(2);
  });

  test('HU-12 CA3 · rechaza una franja de 3 horas', () => {
    const { service } = setUp();

    expect(() => service.book(bookingRequest({ end: '2026-12-07T13:00:00' })))
      .toThrow('La franja tiene que ser de 1 o 2 horas');
  });

  test('HU-12 CA4 · rechaza la tercera reserva activa del usuario', () => {
    const { service } = setUp({
      initialBookings: [
        { ...OTHER_GROUP_BOOKING, user: 'g1', start: '2026-12-08T10:00:00', end: '2026-12-08T11:00:00' },
        { ...OTHER_GROUP_BOOKING, user: 'g1', start: '2026-12-09T10:00:00', end: '2026-12-09T11:00:00' },
      ],
    });

    expect(() => service.book(bookingRequest())).toThrow('Máximo de 2 reservas activas');
  });

  test('HU-12 CA5 · rechaza una sala para 2 personas', () => {
    const { service } = setUp();

    expect(() => service.book(bookingRequest({ people: 2 }))).toThrow('La sala admite de 3 a 6 personas');
  });

  test('HU-12 CA5 · rechaza una reserva con más de 7 días de antelación', () => {
    const { service } = setUp();

    expect(() => service.book(bookingRequest({ start: '2026-12-15T10:00:00', end: '2026-12-15T12:00:00' })))
      .toThrow('No se puede reservar con más de 7 días de antelación');
  });

  // 3. Particiones de equivalencia: los valores posibles se dividen en clases que el
  //    sistema trata igual, y se prueba un representante de cada una. Duración (CU-11, 1a):
  //    1 hora y 2 horas se aceptan; menos de 1, entre 1 y 2, y más de 2, no.
  test.each([
    ['30 minutos', '10:30', false],
    ['1 hora', '11:00', true],
    ['1 hora y media', '11:30', false],
    ['2 horas', '12:00', true],
    ['3 horas', '13:00', false],
  ])('HU-12 CA3 · franja de %s: aceptada = %s', (_duration, endTime, accepted) => {
    const { service } = setUp();
    const book = () => service.book(bookingRequest({ end: `2026-12-07T${endTime}:00` }));

    if (accepted) {
      expect(book()).toHaveProperty('id');
    } else {
      expect(book).toThrow('La franja tiene que ser de 1 o 2 horas');
    }
  });

  // 4. Valores límite: cada regla con un número se prueba a los dos lados del límite.
  //    RN-13: de 3 personas a la capacidad de la sala (6).
  test.each([
    [2, false],
    [3, true],
    [6, true],
    [7, false],
  ])('HU-12 RN-13 · %i personas en la sala de 6 plazas: aceptada = %s', (people, accepted) => {
    const { service } = setUp();
    const book = () => service.book(bookingRequest({ people }));

    if (accepted) {
      expect(book()).toHaveProperty('id');
    } else {
      expect(book).toThrow('La sala admite de 3 a 6 personas');
    }
  });

  //    RN-13: antelación máxima de 7 días.
  test.each([
    [7, true],
    [8, false],
  ])('HU-12 CA5 · antelación de %i días: aceptada = %s', (days, accepted) => {
    const { service } = setUp();
    const start = new Date(2026, 11, 7 + days, 10);
    const end = new Date(2026, 11, 7 + days, 12);
    const book = () => service.book(bookingRequest({ start, end }));

    if (accepted) {
      expect(book()).toHaveProperty('id');
    } else {
      expect(book).toThrow('No se puede reservar con más de 7 días de antelación');
    }
  });

  // 5. Entradas inválidas: datos que faltan, con un tipo equivocado o imposibles. Se
  //    rechazan antes de mirar las demás reglas y no se guarda nada.
  test.each([
    ['sin sala', { room: undefined }],
    ['sin usuario', { user: undefined }],
    ['con las personas en texto', { people: 'cinco' }],
    ['con una fecha que no es una fecha', { start: 'mañana' }],
    ['que acaba antes de empezar', { end: '2026-12-07T09:00:00' }],
  ])('HU-12 · rechaza una solicitud %s', (_case, changes) => {
    const { service, bookings } = setUp();

    expect(() => service.book(bookingRequest(changes))).toThrow('Faltan datos de la reserva o no son válidos');
    expect(bookings.findAll()).toHaveLength(0);
  });

  test('HU-12 · rechaza una sala que no existe', () => {
    const { service } = setUp();

    expect(() => service.book(bookingRequest({ room: 9 }))).toThrow('No existe la sala 9');
  });

  // 6. Dobles de prueba: el aviso al usuario (CU-11, paso 5) va a un servicio externo.
  //    Con jest.fn() se crea un doble que registra cómo se le llama (un mock).
  test('HU-12 CU-11 · registra el aviso de la reserva creada', () => {
    const notices = { registerPendingNotice: jest.fn() };
    const { service } = setUp({ notices });

    service.book(bookingRequest());

    expect(notices.registerPendingNotice).toHaveBeenCalledTimes(1);
    expect(notices.registerPendingNotice).toHaveBeenCalledWith('g1', 'Reserva 1 de la sala 3 confirmada');
  });

  //    Con la implementación falsa del propio backend (un fake) se mira lo que ha guardado.
  test('HU-12 CU-11 · no registra ningún aviso si la reserva se rechaza', () => {
    const { service, notices } = setUp({ initialBookings: [OTHER_GROUP_BOOKING] });

    expect(() => service.book(bookingRequest())).toThrow();
    expect(notices.pending).toEqual([]);
  });
});
