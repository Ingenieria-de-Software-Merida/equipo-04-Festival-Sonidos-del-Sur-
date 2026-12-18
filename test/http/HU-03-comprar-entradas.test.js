const request = require('supertest');
const { createApp } = require('../../src/app');
const { fixedClock } = require('../../src/clock');
const { InMemoryRepository } = require('../../src/repositories/InMemoryRepository');
const { EntradaRepository } = require('../../src/repositories/EntradaRepository');
const { PasarelaPagoEnMemoria } = require('../../src/services/PasarelaPagoEnMemoria');
const { NotificadorEnMemoria } = require('../../src/services/NotificadorEnMemoria');

// Pruebas HTTP de la HU-03: POST /compras, sin abrir ningún puerto. Cada una comprueba el
// código de estado y el cuerpo de la respuesta.

// Crea la aplicación con sus propios datos y «hoy» fijado.
function buildApp({ cupoRestante = 100, autoriza = true } = {}) {
  const fase = (id, tipoEntradaId, precio) => ({
    id, tipoEntradaId, nombre: 'Normal', precio, inicio: '2027-03-01T00:00:00', fin: '2027-06-30T23:59:59', cupoRestante,
  });
  return createApp({
    tiposEntrada: new InMemoryRepository([
      { id: 'DIA-VIE', nombre: 'Entrada de día · viernes', fecha: '2027-07-02' },
      { id: 'DIA-SAB', nombre: 'Entrada de día · sábado', fecha: '2027-07-03' },
    ]),
    entradas: new EntradaRepository({ fases: [fase('F-VIE-N', 'DIA-VIE', 45), fase('F-SAB-N', 'DIA-SAB', 50)] }),
    asistentes: new InMemoryRepository([{ id: 'A-1', correo: 'lucia@example.com' }]),
    pasarelaPago: new PasarelaPagoEnMemoria({ autoriza }),
    notificador: new NotificadorEnMemoria(),
    clock: fixedClock('2027-03-15T10:00:00'),
  });
}

// El cuerpo de una compra válida (la del CA1 con 1 entrada).
function cuerpo({ tipoEntradaId = 'DIA-SAB', cantidad = 1, fechaNacimiento = '1995-05-20' } = {}) {
  return {
    asistenteId: 'A-1',
    lineas: [{ tipoEntradaId, cantidad }],
    titulares: Array.from({ length: cantidad }, (_, i) => ({
      nombre: `Titular ${i + 1}`, apellidos: 'Pérez', documento: `0000000${i + 1}X`, fechaNacimiento,
    })),
  };
}

describe('HU-03 · Comprar entradas (POST /compras)', () => {
  test('HU-03 CA1 · responde 201 con 4 entradas y 4 QR distintos', async () => {
    const app = buildApp();

    const response = await request(app).post('/compras').send(cuerpo({ cantidad: 4 }));

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ compraId: 'C-1', importe: 200 });
    expect(response.body.entradas).toHaveLength(4);
    expect(new Set(response.body.entradas.map((e) => e.qr)).size).toBe(4);
  });

  test.each([
    [4, 201],
    [5, 400],
  ])('HU-03 CA2 · %i entradas: responde %i', async (cantidad, status) => {
    const app = buildApp();

    const response = await request(app).post('/compras').send(cuerpo({ cantidad }));

    expect(response.status).toBe(status);
    if (status === 400) {
      expect(response.body).toEqual({ reason: 'Máximo 4 entradas por compra' });
    }
  });

  test('HU-03 CA3 · menor de 12 años el viernes: 201 con la entrada gratuita', async () => {
    const app = buildApp();

    const response = await request(app).post('/compras').send(cuerpo({ tipoEntradaId: 'DIA-VIE', fechaNacimiento: '2018-01-10' }));

    expect(response.status).toBe(201);
    expect(response.body.entradas[0]).toMatchObject({ gratuita: true, precio: 0 });
    expect(response.body.importe).toBe(0);
  });

  test('HU-03 RN-05 · sin cupo suficiente: 409 con el motivo', async () => {
    const app = buildApp({ cupoRestante: 3 });

    const response = await request(app).post('/compras').send(cuerpo({ cantidad: 4 }));

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ reason: 'No quedan entradas suficientes en la fase vigente: quedan 3' });
  });

  test('HU-03 CU-03 7a · pago rechazado: 402 con el motivo', async () => {
    const app = buildApp({ autoriza: false });

    const response = await request(app).post('/compras').send(cuerpo({ cantidad: 2 }));

    expect(response.status).toBe(402);
    expect(response.body).toEqual({ reason: 'El pago ha sido rechazado' });
  });

  test('HU-03 · tipo de entrada que no existe: 404', async () => {
    const app = buildApp();

    const response = await request(app).post('/compras').send(cuerpo({ tipoEntradaId: 'VIP-LUN' }));

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ reason: 'No existe el tipo de entrada VIP-LUN' });
  });

  test('HU-03 · faltan los datos de un titular: 400', async () => {
    const app = buildApp();

    const response = await request(app).post('/compras').send({ ...cuerpo({ cantidad: 2 }), titulares: [] });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'Cada entrada necesita los datos de su titular' });
  });

  test('HU-03 · cuerpo que no es JSON: 400', async () => {
    const app = buildApp();

    const response = await request(app).post('/compras').set('Content-Type', 'application/json').send('{ no es json');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ reason: 'El cuerpo de la petición no es JSON válido' });
  });
});
