const request = require('supertest');
const { createApp } = require('../../src/app');

// Las pruebas HTTP crean la aplicación con sus propios datos y le envían
// peticiones con Supertest, sin arrancar el servidor ni abrir un puerto.

describe('createApp', () => {
  test('responde 404 con un motivo a una ruta que no existe', async () => {
    const response = await request(createApp()).get('/no-existe');
    expect(response.status).toBe(404);
    expect(response.body.reason).toBe('No existe GET /no-existe');
  });

  test('responde 400 si el cuerpo no es JSON válido', async () => {
    const response = await request(createApp())
      .post('/no-existe')
      .set('Content-Type', 'application/json')
      .send('{ esto no es JSON');
    expect(response.status).toBe(400);
    expect(response.body.reason).toBe('El cuerpo de la petición no es JSON válido');
  });
});
