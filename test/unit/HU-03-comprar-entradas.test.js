const { Entrada, edadEn } = require('../../src/domain/Entrada');
const { FasePrecio } = require('../../src/domain/FasePrecio');
const { InMemoryRepository } = require('../../src/repositories/InMemoryRepository');
const { EntradaRepository } = require('../../src/repositories/EntradaRepository');
const { CompraEntradasService } = require('../../src/services/CompraEntradasService');
const { PasarelaPagoEnMemoria } = require('../../src/services/PasarelaPagoEnMemoria');
const { NotificadorEnMemoria } = require('../../src/services/NotificadorEnMemoria');
const { fixedClock } = require('../../src/clock');

// Pruebas unitarias de la HU-03 · Comprar varias entradas en una sola compra (CU-03).
// Mismos seis bloques que el tutorial:
//   1. Clases del dominio.  2. Un criterio, una prueba.  3. Particiones de equivalencia.
//   4. Valores límite.  5. Entradas inválidas.  6. Dobles de prueba para los servicios externos.
// Todas preparan sus propios datos y fijan «hoy» con fixedClock.

const HOY = '2027-03-15T10:00:00'; // dentro de la fase normal (1/3/2027 – 30/6/2027)

// El festival: viernes 2, sábado 3 de julio de 2027.
const TIPOS = [
  { id: 'DIA-VIE', nombre: 'Entrada de día · viernes', fecha: '2027-07-02' },
  { id: 'DIA-SAB', nombre: 'Entrada de día · sábado', fecha: '2027-07-03' },
];

function fases({ cupoRestante = 100, inicio = '2027-03-01T00:00:00' } = {}) {
  return [
    {
      id: 'F-VIE-N', tipoEntradaId: 'DIA-VIE', nombre: 'Normal', precio: 45, inicio, fin: '2027-06-30T23:59:59', cupoRestante,
    },
    {
      id: 'F-SAB-N', tipoEntradaId: 'DIA-SAB', nombre: 'Normal', precio: 50, inicio, fin: '2027-06-30T23:59:59', cupoRestante,
    },
  ];
}

// Prepara un servicio nuevo para cada prueba.
function setUp({
  cupoRestante, inicio, pasarelaPago = new PasarelaPagoEnMemoria(), notificador = new NotificadorEnMemoria(),
} = {}) {
  const entradas = new EntradaRepository({ fases: fases({ cupoRestante, inicio }) });
  const service = new CompraEntradasService({
    tiposEntrada: new InMemoryRepository(TIPOS),
    entradas,
    asistentes: new InMemoryRepository([{ id: 'A-1', correo: 'lucia@example.com' }]),
    pasarelaPago,
    notificador,
    clock: fixedClock(HOY),
  });
  return {
    service, entradas, pasarelaPago, notificador,
  };
}

function titular(n, fechaNacimiento = '1995-05-20') {
  return {
    nombre: `Titular ${n}`, apellidos: 'Pérez', documento: `0000000${n}X`, fechaNacimiento,
  };
}

// Una petición válida: cada prueba cambia solo lo que necesita.
// Si se dan los titulares, la cantidad es su número.
function peticion({ tipoEntradaId = 'DIA-SAB', titulares, cantidad = titulares?.length ?? 1 } = {}) {
  return {
    asistenteId: 'A-1',
    lineas: [{ tipoEntradaId, cantidad }],
    titulares: titulares ?? Array.from({ length: cantidad }, (_, i) => titular(i + 1)),
  };
}

// 1. Clases del dominio, sin servicio ni repositorios.
describe('HU-03 · Entrada y FasePrecio (dominio)', () => {
  test.each([
    ['2015-07-03', 11],
    ['2015-07-02', 12],
    ['1995-05-20', 32],
  ])('HU-03 RN-03 · nacido el %s tiene %i años el 2/7/2027', (fechaNacimiento, edad) => {
    expect(edadEn(fechaNacimiento, '2027-07-02')).toBe(edad);
  });

  test('HU-03 RN-05 · una fase está vigente entre su inicio y su fin', () => {
    const fase = new FasePrecio(fases()[0]);

    expect(fase.estaVigente(new Date('2027-03-15T10:00:00'))).toBe(true);
    expect(fase.estaVigente(new Date('2027-07-01T00:00:00'))).toBe(false);
  });

  test('HU-03 RN-07 · una entrada nace emitida y con su QR', () => {
    const entrada = new Entrada({ titular: titular(1), precio: 50, qr: 'QR-C-1-1' });

    expect(entrada).toMatchObject({ estado: 'EMITIDA', qr: 'QR-C-1-1', gratuita: false });
  });
});

describe('HU-03 · Comprar entradas (servicio)', () => {
  // 2. Un criterio, una prueba: los valores del SRS, el resultado y su efecto en los datos.
  test('HU-03 CA1 · 4 entradas de sábado pagadas: 4 QR distintos y el cupo baja en 4', () => {
    const { service, entradas, notificador } = setUp({ cupoRestante: 100 });

    const compra = service.comprar(peticion({ cantidad: 4 }));

    expect(compra.entradas).toHaveLength(4);
    expect(new Set(compra.entradas.map((e) => e.qr)).size).toBe(4);
    expect(compra.importe).toBe(200);
    expect(entradas.fases.findById('F-SAB-N').cupoRestante).toBe(96);
    expect(entradas.findAll()).toHaveLength(4);
    expect(notificador.enviados).toHaveLength(1);
  });

  test('HU-03 CA1 · cada entrada es nominal: lleva los datos de su titular', () => {
    const { service } = setUp();

    const compra = service.comprar(peticion({ cantidad: 2 }));

    expect(compra.entradas[0].titular).toMatchObject({ nombre: 'Titular 1', documento: '00000001X' });
    expect(compra.entradas[1].titular).toMatchObject({ nombre: 'Titular 2', documento: '00000002X' });
  });

  test('HU-03 CA2 · rechaza una quinta entrada con «Máximo 4 entradas por compra»', () => {
    const { service, entradas } = setUp({ cupoRestante: 100 });

    expect(() => service.comprar(peticion({ cantidad: 5 }))).toThrow('Máximo 4 entradas por compra');
    expect(entradas.fases.findById('F-SAB-N').cupoRestante).toBe(100);
    expect(entradas.findAll()).toHaveLength(0);
  });

  test('HU-03 CA3 · menor de 12 años el viernes: entrada nominal gratuita con QR', () => {
    const { service } = setUp();

    const compra = service.comprar(peticion({ tipoEntradaId: 'DIA-VIE', titulares: [titular(1, '2018-01-10')] }));

    expect(compra.entradas[0]).toMatchObject({ gratuita: true, precio: 0, titular: { nombre: 'Titular 1' } });
    expect(compra.entradas[0].qr).toBeTruthy();
    expect(compra.importe).toBe(0);
  });

  // 3. Particiones de equivalencia: entradas por compra (RN-02). De 1 a 4 se acepta;
  //    0 es una petición inválida (bloque 5) y 5 o más supera el máximo.
  test.each([
    ['una', 1, true],
    ['entre 2 y 3', 3, true],
    ['más de 4', 6, false],
  ])('HU-03 CA2 · compra de %s entradas (%i): aceptada = %s', (_clase, cantidad, aceptada) => {
    const { service } = setUp();
    const comprar = () => service.comprar(peticion({ cantidad }));

    if (aceptada) {
      expect(comprar().entradas).toHaveLength(cantidad);
    } else {
      expect(comprar).toThrow('Máximo 4 entradas por compra');
    }
  });

  test('HU-03 CA2 · el máximo cuenta todas las líneas de la compra (3 + 2 = 5)', () => {
    const { service } = setUp();
    const mixta = {
      asistenteId: 'A-1',
      lineas: [{ tipoEntradaId: 'DIA-SAB', cantidad: 3 }, { tipoEntradaId: 'DIA-VIE', cantidad: 2 }],
      titulares: [1, 2, 3, 4, 5].map((n) => titular(n)),
    };

    expect(() => service.comprar(mixta)).toThrow('Máximo 4 entradas por compra');
  });

  test('HU-03 CA3 · en una compra con un adulto y un menor solo se cobra la del adulto', () => {
    const { service, pasarelaPago } = setUp();

    const compra = service.comprar(peticion({ tipoEntradaId: 'DIA-VIE', titulares: [titular(1), titular(2, '2019-04-01')] }));

    expect(compra.importe).toBe(45);
    expect(pasarelaPago.cobros).toEqual([expect.objectContaining({ importe: 45, concepto: 'compra' })]);
  });

  // 4. Valores límite: cada regla con un número, a los dos lados del límite.
  //    RN-02: máximo 4 entradas por compra.
  test.each([
    [4, true],
    [5, false],
  ])('HU-03 CA2 · %i entradas en una compra: aceptada = %s', (cantidad, aceptada) => {
    const { service } = setUp();
    const comprar = () => service.comprar(peticion({ cantidad }));

    if (aceptada) {
      expect(comprar().entradas).toHaveLength(cantidad);
    } else {
      expect(comprar).toThrow('Máximo 4 entradas por compra');
    }
  });

  //    RN-03: gratis con menos de 12 años cumplidos el día de acceso.
  test.each([
    ['2015-07-03', 11, true], // cumple 12 el día siguiente
    ['2015-07-02', 12, false], // cumple 12 justo el día del acceso
  ])('HU-03 CA3 · nacido el %s (%i años el viernes): gratuita = %s', (fechaNacimiento, _edad, gratuita) => {
    const { service } = setUp();

    const [entrada] = service.comprar(peticion({ tipoEntradaId: 'DIA-VIE', titulares: [titular(1, fechaNacimiento)] })).entradas;

    expect(entrada.gratuita).toBe(gratuita);
    expect(entrada.precio).toBe(gratuita ? 0 : 45);
  });

  //    RN-05: no se vende más que el cupo de la fase.
  test.each([
    [4, true],
    [3, false],
  ])('HU-03 RN-05 · cupo restante de %i y compra de 4: aceptada = %s', (cupoRestante, aceptada) => {
    const { service } = setUp({ cupoRestante });
    const comprar = () => service.comprar(peticion({ cantidad: 4 }));

    if (aceptada) {
      expect(comprar().entradas).toHaveLength(4);
    } else {
      expect(comprar).toThrow('No quedan entradas suficientes en la fase vigente: quedan 3');
    }
  });

  test('HU-03 RN-05 · dos líneas del mismo tipo comparten el cupo (2 + 2 con cupo 3)', () => {
    const { service } = setUp({ cupoRestante: 3 });
    const dosLineas = {
      asistenteId: 'A-1',
      lineas: [{ tipoEntradaId: 'DIA-SAB', cantidad: 2 }, { tipoEntradaId: 'DIA-SAB', cantidad: 2 }],
      titulares: [1, 2, 3, 4].map((n) => titular(n)),
    };

    expect(() => service.comprar(dosLineas)).toThrow('No quedan entradas suficientes en la fase vigente: quedan 3');
  });

  // 5. Entradas inválidas: se rechazan antes de las demás reglas y no se guarda nada.
  test.each([
    ['sin entradas', { asistenteId: 'A-1', lineas: [], titulares: [] }, 'La compra debe incluir al menos una entrada'],
    ['con cantidad 0', { asistenteId: 'A-1', lineas: [{ tipoEntradaId: 'DIA-SAB', cantidad: 0 }], titulares: [] }, 'La compra debe incluir al menos una entrada'],
    ['con la cantidad en texto', { asistenteId: 'A-1', lineas: [{ tipoEntradaId: 'DIA-SAB', cantidad: 'dos' }], titulares: [] }, 'La compra debe incluir al menos una entrada'],
    ['con menos titulares que entradas', { ...peticion({ cantidad: 2 }), titulares: [titular(1)] }, 'Cada entrada necesita los datos de su titular'],
    ['con un titular sin documento', peticion({ titulares: [{ nombre: 'Ana', apellidos: 'Ruiz', fechaNacimiento: '1990-01-01' }] }), 'Cada entrada necesita los datos de su titular'],
    ['con una fecha de nacimiento que no es una fecha', peticion({ titulares: [titular(1, 'ayer')] }), 'Cada entrada necesita los datos de su titular'],
  ])('HU-03 · rechaza una compra %s', (_caso, invalida, motivo) => {
    const { service, entradas } = setUp();

    expect(() => service.comprar(invalida)).toThrow(motivo);
    expect(entradas.findAll()).toHaveLength(0);
  });

  test('HU-03 · rechaza un tipo de entrada que no existe', () => {
    const { service } = setUp();

    expect(() => service.comprar(peticion({ tipoEntradaId: 'VIP-LUN' }))).toThrow('No existe el tipo de entrada VIP-LUN');
  });

  test('HU-03 RN-05 · rechaza la compra si hoy no hay fase vigente', () => {
    const { service } = setUp({ inicio: '2027-04-01T00:00:00' });

    expect(() => service.comprar(peticion())).toThrow('No hay ninguna fase de venta vigente para este tipo de entrada');
  });

  // 6. Dobles de prueba: la pasarela de pago y el correo son servicios externos.
  //    Con jest.fn() se crea un doble que registra cómo se le llama (un mock).
  test('HU-03 CA1 · envía un correo al comprador con las entradas emitidas', () => {
    const notificador = { enviar: jest.fn() };
    const { service } = setUp({ notificador });

    service.comprar(peticion({ cantidad: 2 }));

    expect(notificador.enviar).toHaveBeenCalledTimes(1);
    expect(notificador.enviar).toHaveBeenCalledWith(
      ['lucia@example.com'],
      'entradaEmitida',
      expect.objectContaining({ compraId: 'C-1', entradas: expect.any(Array) }),
    );
  });

  test('HU-03 CA3 · una compra solo de menores no pasa por la pasarela de pago', () => {
    const pasarelaPago = { autorizarCobro: jest.fn() };
    const { service } = setUp({ pasarelaPago });

    service.comprar(peticion({ tipoEntradaId: 'DIA-VIE', titulares: [titular(1, '2018-01-10')] }));

    expect(pasarelaPago.autorizarCobro).not.toHaveBeenCalled();
  });

  //    Con la implementación falsa del propio backend (un fake) se mira lo que ha guardado.
  test('HU-03 CU-03 7a · pago rechazado: se libera el cupo y no se emite nada', () => {
    const { service, entradas, notificador } = setUp({
      cupoRestante: 100, pasarelaPago: new PasarelaPagoEnMemoria({ autoriza: false }),
    });

    expect(() => service.comprar(peticion({ cantidad: 2 }))).toThrow('El pago ha sido rechazado');
    expect(entradas.fases.findById('F-SAB-N').cupoRestante).toBe(100);
    expect(entradas.findAll()).toHaveLength(0);
    expect(notificador.enviados).toEqual([]);
  });

  test('HU-03 CA2 · una compra rechazada no cobra nada', () => {
    const { service, pasarelaPago } = setUp();

    expect(() => service.comprar(peticion({ cantidad: 5 }))).toThrow();
    expect(pasarelaPago.cobros).toEqual([]);
  });
});
