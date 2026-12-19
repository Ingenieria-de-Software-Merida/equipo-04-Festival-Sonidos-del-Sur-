const { Aforo } = require('../../src/domain/Aforo');
const { InMemoryRepository } = require('../../src/repositories/InMemoryRepository');
const { AforoRepository } = require('../../src/repositories/AforoRepository');
const {
  AforoService, MENSAJE_ALERTA_90, MENSAJE_AFORO_COMPLETO,
} = require('../../src/services/AforoService');
const { NotificadorEnMemoria } = require('../../src/services/NotificadorEnMemoria');
const { fixedClock } = require('../../src/clock');

// Pruebas unitarias de la HU-12 · Alerta de aforo al 90 % (CU-10).
// Mismos seis bloques que el tutorial / HU-03.

const AHORA = '2027-07-03T20:00:00';

function setUp({ ocupacion = 0, notificador = new NotificadorEnMemoria() } = {}) {
  const aforoRepo = new AforoRepository({
    capacidad: 15000, ocupacion, umbralAlerta: 13500,
  });
  const service = new AforoService({
    aforoRepo,
    pulseras: new InMemoryRepository([
      { id: 'P-1', titular: 'Lucía Pérez', tipo: 'GENERAL' },
      { id: 'P-2', titular: 'Mario Gil', tipo: 'GENERAL' },
    ]),
    organizadores: new InMemoryRepository([
      { id: 'ORG-1', correo: 'org1@festival.example' },
      { id: 'ORG-2', correo: 'org2@festival.example' },
    ]),
    notificador,
    clock: fixedClock(AHORA),
  });
  return {
    service, aforoRepo, notificador,
  };
}

// 1. Clase del dominio
describe('HU-12 · Aforo (dominio)', () => {
  test('HU-12 RN-12 · capacidad por defecto 15.000 y umbral 13.500', () => {
    const aforo = new Aforo();

    expect(aforo.capacidad).toBe(15000);
    expect(aforo.umbralAlerta).toBe(13500);
    expect(aforo.ocupacion).toBe(0);
  });

  test.each([
    [14999, true],
    [15000, false],
  ])('HU-12 RN-12 · con ocupación %i puedeEntrar = %s', (ocupacion, esperado) => {
    const aforo = new Aforo({ ocupacion });

    expect(aforo.puedeEntrar()).toBe(esperado);
  });

  test('HU-12 RN-13 · al llegar a 13.500 marca el umbral de alerta', () => {
    const aforo = new Aforo({ ocupacion: 13499 });

    expect(aforo.registrarEntrada()).toEqual({
      ocupacion: 13500, alcanzoUmbralAlerta: true,
    });
  });

  test('HU-12 RN-13 · 13.499 no dispara la alerta todavía', () => {
    const aforo = new Aforo({ ocupacion: 13498 });

    expect(aforo.registrarEntrada()).toEqual({
      ocupacion: 13499, alcanzoUmbralAlerta: false,
    });
  });
});

describe('HU-12 · Alerta de aforo (servicio)', () => {
  // 2. Un criterio, una prueba
  test('HU-12 CA1 · con 13.499, la siguiente entrada alerta «Aforo al 90 %: 13.500»', () => {
    const { service, notificador, aforoRepo } = setUp({ ocupacion: 13499 });

    const resultado = service.registrarEntrada({ pulseraId: 'P-1' });

    expect(resultado).toMatchObject({
      admitido: true, ocupacion: 13500, alerta: MENSAJE_ALERTA_90,
    });
    expect(aforoRepo.obtener().ocupacion).toBe(13500);
    expect(notificador.enviados).toHaveLength(1);
    expect(notificador.enviados[0]).toMatchObject({
      plantilla: 'alertaAforo',
      destinatarios: ['org1@festival.example', 'org2@festival.example'],
      datos: { mensaje: MENSAJE_ALERTA_90, ocupacion: 13500 },
    });
  });

  test('HU-12 CA2 · con 15.000 rechaza con «Aforo completo, espere»', () => {
    const { service, aforoRepo, notificador } = setUp({ ocupacion: 15000 });

    expect(() => service.registrarEntrada({ pulseraId: 'P-1' }))
      .toThrow(MENSAJE_AFORO_COMPLETO);
    expect(aforoRepo.obtener().ocupacion).toBe(15000);
    expect(notificador.enviados).toHaveLength(0);
  });

  // 3. Particiones de equivalencia
  test.each([
    [0, true, null],
    [13498, true, null],
    [13499, true, MENSAJE_ALERTA_90],
    [14999, true, null],
  ])('HU-12 · ocupación %i: admitida = %s, alerta = %s', (ocupacion, admitida, alerta) => {
    const { service } = setUp({ ocupacion });

    if (!admitida) {
      expect(() => service.registrarEntrada({ pulseraId: 'P-1' })).toThrow();
      return;
    }
    const resultado = service.registrarEntrada({ pulseraId: 'P-1' });
    expect(resultado.admitido).toBe(true);
    expect(resultado.alerta).toBe(alerta);
    expect(resultado.ocupacion).toBe(ocupacion + 1);
  });

  // 4. Valores límite (a ambos lados del umbral y de la capacidad)
  test.each([
    [13498, 13499, null],
    [13499, 13500, MENSAJE_ALERTA_90],
    [13500, 13501, null],
    [14999, 15000, null],
  ])('HU-12 límite · de %i a %i: alerta = %s', (antes, despues, alerta) => {
    const { service } = setUp({ ocupacion: antes });

    const resultado = service.registrarEntrada({ pulseraId: 'P-1' });

    expect(resultado.ocupacion).toBe(despues);
    expect(resultado.alerta).toBe(alerta);
  });

  test('HU-12 límite · 15.000 no admite; 14.999 sí', () => {
    const lleno = setUp({ ocupacion: 15000 });
    expect(() => lleno.service.registrarEntrada({ pulseraId: 'P-1' }))
      .toThrow(MENSAJE_AFORO_COMPLETO);

    const casi = setUp({ ocupacion: 14999 });
    expect(casi.service.registrarEntrada({ pulseraId: 'P-2' }).ocupacion).toBe(15000);
  });

  // 5. Entradas inválidas
  test.each([
    ['sin cuerpo', {}],
    ['sin pulseraId', { puerta: 1 }],
    ['pulseraId vacío', { pulseraId: '' }],
  ])('HU-12 · rechaza petición %s', (_caso, body) => {
    const { service } = setUp();

    expect(() => service.registrarEntrada(body))
      .toThrow('La petición necesita el identificador de la pulsera');
  });

  test('HU-12 · rechaza una pulsera que no existe', () => {
    const { service } = setUp();

    expect(() => service.registrarEntrada({ pulseraId: 'P-NO' }))
      .toThrow('No existe la pulsera P-NO');
  });

  // 6. Dobles de prueba (notificador)
  test('HU-12 CA1 · no notifica si la ocupación no llega a 13.500', () => {
    const { service, notificador } = setUp({ ocupacion: 100 });

    service.registrarEntrada({ pulseraId: 'P-1' });

    expect(notificador.enviados).toHaveLength(0);
  });

  test('HU-12 CA2 · al rechazar por aforo completo no llama al notificador', () => {
    const notificador = new NotificadorEnMemoria();
    const spy = jest.spyOn(notificador, 'enviar');
    const { service } = setUp({ ocupacion: 15000, notificador });

    expect(() => service.registrarEntrada({ pulseraId: 'P-1' })).toThrow();
    expect(spy).not.toHaveBeenCalled();
  });
});
