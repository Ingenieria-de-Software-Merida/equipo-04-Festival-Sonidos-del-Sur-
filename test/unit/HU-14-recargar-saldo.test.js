const { Pulsera, EstadoPulsera } = require('../../src/domain/Pulsera');
const { PulseraRepository } = require('../../src/repositories/PulseraRepository');
const { EntradaRepository } = require('../../src/repositories/EntradaRepository');
const { RecargaService } = require('../../src/services/RecargaService');
const { PasarelaPagoEnMemoria } = require('../../src/services/PasarelaPagoEnMemoria');
const { BusinessRuleError } = require('../../src/domain/BusinessRuleError');
const { fixedClock } = require('../../src/clock');

// Pruebas unitarias de la HU-14 · Recargar saldo por internet (CU-12).
// Mismos seis bloques que el tutorial:
//   1. Clases del dominio.  2. Un criterio, una prueba.  3. Particiones de equivalencia.
//   4. Valores límite.  5. Entradas inválidas.  6. Dobles de prueba para los servicios externos.
// Todas preparan sus propios datos y fijan «hoy» con fixedClock.

const HOY = '2027-06-20T18:00:00';

// Tres entradas: E-1 sin pulsera, E-2 con una pulsera activa y E-3 con una bloqueada.
function entrada(id) {
  return {
    id,
    compraId: 'C-1',
    tipoEntradaId: 'DIA-SAB',
    fasePrecioId: 'F-SAB-N',
    titular: {
      nombre: 'Lucía', apellidos: 'Pérez', documento: '12345678Z', fechaNacimiento: '1999-04-12',
    },
    precio: 50,
    qr: `QR-${id}`,
  };
}

// Prepara un servicio nuevo para cada prueba. saldo es el de la pulsera activa de E-2.
function setUp({ saldo = 0, pasarelaPago = new PasarelaPagoEnMemoria() } = {}) {
  const entradas = new EntradaRepository({ entradas: ['E-1', 'E-2', 'E-3'].map(entrada) });
  const pulseras = new PulseraRepository({
    pulseras: [
      {
        id: 'P-1', entradaId: 'E-2', chipId: 'CHIP-0001', saldo, estado: EstadoPulsera.ACTIVA,
      },
      {
        id: 'P-2', entradaId: 'E-3', chipId: 'CHIP-0002', saldo: 25, estado: EstadoPulsera.BLOQUEADA,
      },
    ],
  });
  const service = new RecargaService({
    entradas, pulseras, pasarelaPago, clock: fixedClock(HOY),
  });
  return { service, pulseras, pasarelaPago };
}

// Comprueba que una función lanza un BusinessRuleError con su código HTTP y su motivo.
function expectRechazo(fn, status, reason) {
  let error;
  try {
    fn();
  } catch (e) {
    error = e;
  }
  expect(error).toBeInstanceOf(BusinessRuleError);
  expect(error.status).toBe(status);
  expect(error.message).toBe(reason);
}

const MINIMA = 'La recarga mínima es de 10 €';
const maxima = (puede) => `El saldo máximo de la pulsera es de 300 €: puedes recargar como máximo ${puede} €`;

// 1. La clase del dominio, sin servicio ni repositorios.
describe('HU-14 · Pulsera (dominio)', () => {
  test('HU-14 RN-14 · la pulsera de una entrada sin pulsera nace pendiente de vincular y con 0 €', () => {
    const pulsera = Pulsera.paraEntrada('E-1');

    expect(pulsera).toMatchObject({
      entradaId: 'E-1', chipId: null, saldo: 0, estado: EstadoPulsera.PENDIENTE_VINCULACION,
    });
  });

  test('HU-14 RN-14 · recargar suma el importe al saldo', () => {
    const pulsera = new Pulsera({ id: 'P-1', entradaId: 'E-2', chipId: 'CHIP-0001', saldo: 12.5 });

    expect(pulsera.recargar(10.25)).toBe(22.75);
    expect(pulsera.saldo).toBe(22.75);
  });

  test('HU-14 RN-14 · suma en céntimos: 0,10 € + 10,20 € son 10,30 €', () => {
    const pulsera = new Pulsera({ id: 'P-1', entradaId: 'E-2', chipId: 'CHIP-0001', saldo: 0.1 });

    expect(pulsera.recargar(10.2)).toBe(10.3);
  });

  test('HU-14 RN-14 · vincular el chip activa la pulsera y conserva el saldo', () => {
    const pulsera = Pulsera.paraEntrada('E-1');
    pulsera.recargar(20);

    pulsera.vincular('CHIP-0009');

    expect(pulsera).toMatchObject({ chipId: 'CHIP-0009', saldo: 20, estado: EstadoPulsera.ACTIVA });
  });

  test('HU-14 RN-14 · una pulsera ya vinculada no se vuelve a vincular', () => {
    const pulsera = new Pulsera({ id: 'P-1', entradaId: 'E-2', chipId: 'CHIP-0001' });

    expectRechazo(() => pulsera.vincular('CHIP-0009'), 409, 'La pulsera ya está vinculada');
  });

  test('HU-14 RN-14 · cobrar nunca deja el saldo en negativo', () => {
    const pulsera = new Pulsera({ id: 'P-1', entradaId: 'E-2', chipId: 'CHIP-0001', saldo: 5 });

    expect(pulsera.cobrar(5)).toBe(0);
    expectRechazo(() => pulsera.cobrar(0.01), 409, 'Saldo insuficiente: 0,00 €');
    expect(pulsera.saldo).toBe(0);
  });

  test('HU-14 RN-30 · una pulsera bloqueada no se recarga', () => {
    const pulsera = new Pulsera({
      id: 'P-2', entradaId: 'E-3', chipId: 'CHIP-0002', saldo: 25, estado: EstadoPulsera.BLOQUEADA,
    });

    expectRechazo(() => pulsera.recargar(20), 409, 'La pulsera está bloqueada');
    expect(pulsera.saldo).toBe(25);
  });
});

// 2. Un criterio, una prueba: los tres criterios de la HU-14 con los valores del SRS.
describe('HU-14 · Recargar saldo (servicio)', () => {
  test('HU-14 CA1 · con la entrada sin pulsera, recargo 20 € y el saldo de 20 € aparece al vincular la pulsera', () => {
    const { service, pulseras } = setUp();

    const recarga = service.recargar({ entradaId: 'E-1', importe: 20 });
    const pulsera = pulseras.porEntrada('E-1');
    pulsera.vincular('CHIP-0100');

    expect(recarga).toMatchObject({ entradaId: 'E-1', importe: 20, saldo: 20 });
    expect(pulseras.porChip('CHIP-0100')).toMatchObject({ saldo: 20, estado: EstadoPulsera.ACTIVA });
  });

  test('HU-14 CA2 · con 290 € en la pulsera, recargar 20 € se rechaza indicando el saldo máximo de 300 €', () => {
    const { service, pulseras } = setUp({ saldo: 290 });

    expectRechazo(() => service.recargar({ entradaId: 'E-2', importe: 20 }), 409, maxima('10,00'));
    expect(pulseras.findById('P-1').saldo).toBe(290);
  });

  test('HU-14 CA3 · al introducir 3 € se indica que la recarga mínima es de 10 €', () => {
    const { service, pulseras } = setUp();

    expectRechazo(() => service.recargar({ entradaId: 'E-1', importe: 3 }), 400, MINIMA);
    expect(pulseras.porEntrada('E-1')).toBeNull();
  });
});

// 3. Particiones de equivalencia: el importe, el saldo resultante y el estado de la pulsera.
describe('HU-14 · Particiones de equivalencia', () => {
  test.each([
    ['menor que el mínimo', 5, 400],
    ['entre el mínimo y lo que cabe hasta 300 €', 50, 201],
    ['mayor que lo que cabe hasta 300 €', 250, 409],
  ])('HU-14 CA2 CA3 · con 100 € en la pulsera, un importe %s (%d €) da %i', (_, importe, status) => {
    const { service } = setUp({ saldo: 100 });

    let resultado = 201;
    try {
      service.recargar({ entradaId: 'E-2', importe });
    } catch (e) {
      resultado = e.status;
    }

    expect(resultado).toBe(status);
  });

  test('HU-14 CA1 · con la pulsera activa, la recarga va a su saldo y no crea otra', () => {
    const { service, pulseras } = setUp({ saldo: 15 });

    const recarga = service.recargar({ entradaId: 'E-2', importe: 10 });

    expect(recarga).toMatchObject({ pulseraId: 'P-1', saldo: 25, estadoPulsera: EstadoPulsera.ACTIVA });
    expect(pulseras.findAll((p) => p.entradaId === 'E-2')).toHaveLength(1);
  });

  test('HU-14 CA1 · dos recargas antes de vincular se acumulan en la misma pulsera pendiente', () => {
    const { service, pulseras } = setUp();

    service.recargar({ entradaId: 'E-1', importe: 20 });
    const segunda = service.recargar({ entradaId: 'E-1', importe: 15 });

    expect(segunda).toMatchObject({ saldo: 35, estadoPulsera: EstadoPulsera.PENDIENTE_VINCULACION });
    expect(pulseras.findAll((p) => p.entradaId === 'E-1')).toHaveLength(1);
  });

  test('HU-14 RN-30 · con la pulsera bloqueada, la recarga se rechaza y el saldo no cambia', () => {
    const { service, pulseras } = setUp();

    expectRechazo(() => service.recargar({ entradaId: 'E-3', importe: 20 }), 409, 'La pulsera está bloqueada');
    expect(pulseras.findById('P-2').saldo).toBe(25);
  });
});

// 4. Valores límite, a los dos lados de cada frontera.
describe('HU-14 · Valores límite', () => {
  test.each([
    [9.99, false],
    [10, true],
    [10.01, true],
  ])('HU-14 CA3 · recarga mínima: %d € se acepta = %s', (importe, aceptada) => {
    const { service } = setUp();
    const recargar = () => service.recargar({ entradaId: 'E-1', importe });

    if (aceptada) {
      expect(recargar().saldo).toBe(importe);
    } else {
      expectRechazo(recargar, 400, MINIMA);
    }
  });

  test.each([
    [290, 10, true],
    [290, 10.01, false],
    [0, 300, true],
    [0, 300.01, false],
    [295, 10, false],
  ])('HU-14 CA2 · saldo máximo: con %d €, recargar %d € se acepta = %s', (saldo, importe, aceptada) => {
    const { service } = setUp({ saldo });
    const recargar = () => service.recargar({ entradaId: 'E-2', importe });

    if (aceptada) {
      expect(recargar().saldo).toBe(300);
    } else {
      expect(recargar).toThrow(/El saldo máximo de la pulsera es de 300 €/);
    }
  });

  test('HU-14 CA2 · con 300 € ya no cabe ninguna recarga', () => {
    const { service } = setUp({ saldo: 300 });

    expectRechazo(() => service.recargar({ entradaId: 'E-2', importe: 10 }), 409, maxima('0,00'));
  });
});

// 5. Entradas inválidas: lo que no es un importe o no identifica una entrada.
describe('HU-14 · Entradas inválidas', () => {
  test.each([
    ['un texto', '20'],
    ['null', null],
    ['sin importe', undefined],
    ['negativo', -20],
    ['cero', 0],
    ['NaN', NaN],
    ['infinito', Infinity],
    ['con más de dos decimales', 10.005],
  ])('HU-14 CA3 · un importe %s se rechaza con 400', (_, importe) => {
    const { service } = setUp();

    expectRechazo(() => service.recargar({ entradaId: 'E-1', importe }), 400, 'El importe de la recarga no es válido');
  });

  test.each([
    ['sin entrada', undefined],
    ['con la entrada vacía', '  '],
  ])('HU-14 CA1 · una recarga %s se rechaza con 400', (_, entradaId) => {
    const { service } = setUp();

    expectRechazo(() => service.recargar({ entradaId, importe: 20 }), 400, 'Falta la entrada a la que se asocia la recarga');
  });

  test('HU-14 CA1 · una entrada que no existe responde 404', () => {
    const { service } = setUp();

    expectRechazo(() => service.recargar({ entradaId: 'E-99', importe: 20 }), 404, 'No existe la entrada E-99');
  });

  test('HU-14 CA1 · sin cuerpo se rechaza con 400', () => {
    const { service } = setUp();

    expectRechazo(() => service.recargar(), 400, 'Falta la entrada a la que se asocia la recarga');
  });
});

// 6. Dobles de prueba: la pasarela de pago (IPasarelaPago) es un servicio externo.
describe('HU-14 · Dobles de prueba de la pasarela de pago', () => {
  test('HU-14 CA1 · cobra el importe en la pasarela con el concepto «recarga» (mock)', () => {
    const pasarelaPago = { autorizarCobro: jest.fn(() => ({ estado: 'AUTORIZADO', pagoId: 'PAGO-7' })) };
    const { service } = setUp({ pasarelaPago });

    const recarga = service.recargar({ entradaId: 'E-1', importe: 20 });

    expect(pasarelaPago.autorizarCobro).toHaveBeenCalledTimes(1);
    expect(pasarelaPago.autorizarCobro).toHaveBeenCalledWith(20, 'recarga', recarga.recargaId);
    expect(recarga.pagoId).toBe('PAGO-7');
  });

  test('HU-14 CA2 CA3 · si el importe no vale, no se llega a cobrar (mock)', () => {
    const pasarelaPago = { autorizarCobro: jest.fn() };
    const { service } = setUp({ saldo: 290, pasarelaPago });

    expect(() => service.recargar({ entradaId: 'E-1', importe: 3 })).toThrow(MINIMA);
    expect(() => service.recargar({ entradaId: 'E-2', importe: 20 })).toThrow(BusinessRuleError);
    expect(pasarelaPago.autorizarCobro).not.toHaveBeenCalled();
  });

  test('HU-14 CU-12 · si el pago se rechaza, el saldo no cambia y no se crea la pulsera (fake)', () => {
    const { service, pulseras } = setUp({ saldo: 100, pasarelaPago: new PasarelaPagoEnMemoria({ autoriza: false }) });

    expectRechazo(() => service.recargar({ entradaId: 'E-2', importe: 20 }), 402, 'El pago ha sido rechazado');
    expectRechazo(() => service.recargar({ entradaId: 'E-1', importe: 20 }), 402, 'El pago ha sido rechazado');
    expect(pulseras.findById('P-1').saldo).toBe(100);
    expect(pulseras.porEntrada('E-1')).toBeNull();
  });

  test('HU-14 CU-12 · una respuesta de pago repetida no duplica la recarga (fake)', () => {
    const pasarelaPago = new PasarelaPagoEnMemoria();
    const { service } = setUp({ saldo: 100, pasarelaPago });

    const primera = service.recargar({ entradaId: 'E-2', importe: 20, referencia: 'WEB-123' });
    const repetida = service.recargar({ entradaId: 'E-2', importe: 20, referencia: 'WEB-123' });

    expect(repetida).toEqual({ ...primera, repetida: true });
    expect(repetida.saldo).toBe(120);
    expect(pasarelaPago.cobros).toHaveLength(1);
  });

  test('HU-14 CU-12 · la recarga queda registrada como movimiento con la hora del reloj', () => {
    const { service, pulseras } = setUp({ saldo: 100 });

    const recarga = service.recargar({ entradaId: 'E-2', importe: 20 });

    expect(pulseras.movimientosDe('P-1')).toEqual([expect.objectContaining({
      id: recarga.recargaId, tipo: 'RECARGA', importe: 20, saldoResultante: 120, fecha: new Date(HOY).toISOString(),
    })]);
  });
});
