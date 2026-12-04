const express = require('express');

/**
 * Rutas de la HU-12 (SDD 5.3). No tienen reglas: pasan la petición al servicio y
 * responden con lo que devuelve. Si el servicio lanza un BusinessRuleError, createApp
 * responde con su código y su motivo.
 *
 * @param {import('../services/RoomBookingService').RoomBookingService} service
 * @returns {import('express').Router} Las rutas, para montarlas en /room-bookings.
 */
function createRoomBookingRoutes(service) {
  const routes = express.Router();

  routes.post('/', (req, res) => {
    const booking = service.book(req.body);
    res.status(201).json(booking);
  });

  return routes;
}

module.exports = { createRoomBookingRoutes };
