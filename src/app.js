const express = require('express');
const { MonederoService } = require('./services/MonederoService');
const { createCobroRoutes } = require('./http/cobroRoutes');
const { BusinessRuleError } = require('./domain/BusinessRuleError');
// Tutorial HU-12: estas tres líneas se borran antes de la v1.0.0.
const { GeneralBookingPolicy } = require('./services/GeneralBookingPolicy');
const { RoomBookingService } = require('./services/RoomBookingService');
const { createRoomBookingRoutes } = require('./http/roomBookingRoutes');
// HU-03 · Comprar entradas
const { CompraEntradasService } = require('./services/CompraEntradasService');
const { createCompraRoutes } = require('./http/compraRoutes');
// HU-12 · Alerta de aforo
const { AforoService } = require('./services/AforoService');
const { createAforoRoutes } = require('./http/aforoRoutes');
// HU-14 · Recargar saldo
const { RecargaService } = require('./services/RecargaService');
const { createRecargaRoutes } = require('./http/recargaRoutes');

/**
 * Crea la aplicación Express sin ponerla en marcha.
 * Así las pruebas HTTP la reciben con sus propios datos y la usan con Supertest
 * sin abrir ningún puerto.
 *
 * @param {object} dependencies Repositorios en memoria, reloj y servicios externos
 *   que necesitan las rutas de cada historia.
 * @returns {import('express').Express} La aplicación, lista para escuchar o para probar.
 */
function createApp(dependencies = {}) {
  const app = express();
  app.use(express.json());
  if (dependencies.barraDeps) {
    app.use('/barras', createCobroRoutes(new MonederoService(dependencies.barraDeps)));
  }

  // Rutas de cada historia (capa http): se crea su servicio con sus dependencias y se
  // montan sus rutas.
  // Tutorial HU-12 · Reservar sala: este bloque se borra antes de la v1.0.0.
  const roomBookingService = new RoomBookingService({
    rooms: dependencies.rooms,
    bookings: dependencies.bookings,
    notices: dependencies.notices,
    policy: new GeneralBookingPolicy({ clock: dependencies.clock }),
  });
  app.use('/room-bookings', createRoomBookingRoutes(roomBookingService));

  // HU-03 · Comprar entradas (CU-03)
  const compraEntradasService = new CompraEntradasService({
    tiposEntrada: dependencies.tiposEntrada,
    entradas: dependencies.entradas,
    asistentes: dependencies.asistentes,
    pasarelaPago: dependencies.pasarelaPago,
    notificador: dependencies.notificador,
    clock: dependencies.clock,
  });
  app.use('/compras', createCompraRoutes(compraEntradasService));

  // HU-12 · Alerta de aforo al 90 % (CU-10)
  if (dependencies.aforo) {
    const aforoService = new AforoService({
      aforoRepo: dependencies.aforo,
      pulseras: dependencies.pulserasAforo,
      organizadores: dependencies.organizadores,
      notificador: dependencies.notificador,
      clock: dependencies.clock,
    });
    app.use('/aforo', createAforoRoutes(aforoService));
  }

  // HU-14 · Recargar saldo (CU-12)
  if (dependencies.pulseras) {
    const recargaService = new RecargaService({
      entradas: dependencies.entradas,
      pulseras: dependencies.pulseras,
      pasarelaPago: dependencies.pasarelaPago,
      clock: dependencies.clock,
    });
    app.use('/recargas', createRecargaRoutes(recargaService));
  }

  app.use((req, res) => {
    res.status(404).json({ reason: `No existe ${req.method} ${req.path}` });
  });

  // Convierte los errores en respuestas: un BusinessRuleError lleva su código y su motivo.
  // eslint-disable-next-line no-unused-vars
  app.use((error, req, res, next) => {
    if (error instanceof BusinessRuleError) {
      res.status(error.status).json({ reason: error.message, code: error.code });
    } else if (error.type === 'entity.parse.failed') {
      res.status(400).json({ reason: 'El cuerpo de la petición no es JSON válido' });
    } else {
      console.error(error);
      res.status(500).json({ reason: 'Error interno del servidor' });
    }
  });

  return app;
}

module.exports = { createApp };
