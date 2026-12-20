const request = require('supertest');
const { createApp } = require('../../src/app');
const { fixedClock } = require('../../src/clock');
const { EntradaRepository } = require('../../src/repositories/EntradaRepository');
const { PulseraRepository } = require('../../src/repositories/PulseraRepository');
const { PasarelaPagoEnMemoria } = require('../../src/services/PasarelaPagoEnMemoria');

// Pruebas HTTP de la HU-14: POST /recargas, sin abrir ningún puerto. Cada una comprueba el
// código de estado y el cuerpo de la respuesta.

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

// Crea la aplicación con sus propios datos y «hoy» fijado. saldo es el de la pulsera de E-2.
function buildApp({ saldo = 0, autoriza = true } = {}) {
  const pulseras = new PulseraRepository({
    pulseras: [
      {
        id: 'P-1', entradaId: 'E-2', chipId: 'CHIP-0001', saldo, estado: 'ACTIVA',
      },
      {
        id: 'P-2', entradaId: 'E-3', chipId: 'CHIP-0002', saldo: 25, estado: 'BLOQUEADA',
      },
    ],
  });
  const app = createApp({
    entradas: new EntradaRepository({ entradas: ['E-1', 'E-2', 'E-3'].map(entrada) }),
    pulseras,
    pasarelaPago: new PasarelaPagoEnMemoria({ autoriza }),
    clock: fixedClock('2027-06-20T18:00:00'),
  });
  return { app, pulseras };
}

const MINIMA = { reason: 'La recarga mínima es de 10 €' };

describe('HU-14 · Recargar saldo (POST /recargas)', () => {
  test('HU-14 CA1 · con la entrada sin pulsera, recargar 20 € responde 201 y el saldo aparece al vincular', async () => {
    const { app, pulseras } = buildApp();

    const response = await request(app).post('/recargas').send({ entradaId: 'E-1', importe: 20 });
    pulseras.porEntrada('E-1').vincular('CHIP-0100');

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      entradaId: 'E-1', importe: 20, saldo: 20, estadoPulsera: 'PENDIENTE_VINCULACION', repetida: false,
    });
    expect(pulseras.porChip('CHIP-0100').saldo).toBe(20);
  });

  test('HU-14 CA2 · con 290 €, recargar 20 € responde 409 indicando el saldo máximo de 300 €', async () => {
    const { app, pulseras } = buildApp({ saldo: 290 });

    const response = await request(app).post('/recargas').send({ entradaId: 'E-2', importe: 20 });

    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({
      reason: 'El saldo máximo de la pulsera es de 300 €: puedes recargar como máximo 10,00 €',
    });
    expect(pulseras.findById('P-1').saldo).toBe(290);
  });

  test('HU-14 CA3 · recargar 3 € responde 400 indicando que la recarga mínima es de 10 €', async () => {
    const { app } = buildApp();

    const response = await request(app).post('/recargas').send({ entradaId: 'E-1', importe: 3 });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject(MINIMA);
  });

  test.each([
    [9.99, 400],
    [10, 201],
  ])('HU-14 CA3 · valor límite: recargar %d € responde %i', async (importe, status) => {
    const { app } = buildApp();

    const response = await request(app).post('/recargas').send({ entradaId: 'E-1', importe });

    expect(response.status).toBe(status);
  });

  test.each([
    [10, 201, 300],
    [10.01, 409, 290],
  ])('HU-14 CA2 · valor límite: con 290 €, recargar %d € responde %i y deja %d €', async (importe, status, saldo) => {
    const { app, pulseras } = buildApp({ saldo: 290 });

    const response = await request(app).post('/recargas').send({ entradaId: 'E-2', importe });

    expect(response.status).toBe(status);
    expect(pulseras.findById('P-1').saldo).toBe(saldo);
  });

  test.each([
    ['un importe de texto', { entradaId: 'E-1', importe: '20' }, 400, 'El importe de la recarga no es válido'],
    ['un importe negativo', { entradaId: 'E-1', importe: -20 }, 400, 'El importe de la recarga no es válido'],
    ['un importe con tres decimales', { entradaId: 'E-1', importe: 10.005 }, 400, 'El importe de la recarga no es válido'],
    ['sin entrada', { importe: 20 }, 400, 'Falta la entrada a la que se asocia la recarga'],
    ['una entrada que no existe', { entradaId: 'E-99', importe: 20 }, 404, 'No existe la entrada E-99'],
    ['una pulsera bloqueada', { entradaId: 'E-3', importe: 20 }, 409, 'La pulsera está bloqueada'],
  ])('HU-14 CA1 · %s responde %i con su motivo', async (_, cuerpo, status, reason) => {
    const { app } = buildApp();

    const response = await request(app).post('/recargas').send(cuerpo);

    expect(response.status).toBe(status);
    expect(response.body).toMatchObject({ reason });
  });

  test('HU-14 CA1 · un cuerpo que no es JSON responde 400', async () => {
    const { app } = buildApp();

    const response = await request(app).post('/recargas').set('Content-Type', 'application/json').send('{ importe: 20');

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ reason: 'El cuerpo de la petición no es JSON válido' });
  });

  test('HU-14 CU-12 · si el pago se rechaza responde 402 y el saldo no cambia', async () => {
    const { app, pulseras } = buildApp({ saldo: 100, autoriza: false });

    const response = await request(app).post('/recargas').send({ entradaId: 'E-2', importe: 20 });

    expect(response.status).toBe(402);
    expect(response.body).toMatchObject({ reason: 'El pago ha sido rechazado' });
    expect(pulseras.findById('P-1').saldo).toBe(100);
  });

  test('HU-14 CU-12 · la misma recarga repetida responde 200 con la primera y no suma dos veces', async () => {
    const { app } = buildApp({ saldo: 100 });
    const cuerpo = { entradaId: 'E-2', importe: 20, referencia: 'WEB-123' };

    const primera = await request(app).post('/recargas').send(cuerpo);
    const repetida = await request(app).post('/recargas').send(cuerpo);

    expect(primera.status).toBe(201);
    expect(repetida.status).toBe(200);
    expect(repetida.body).toMatchObject({ recargaId: primera.body.recargaId, saldo: 120, repetida: true });
  });
});
