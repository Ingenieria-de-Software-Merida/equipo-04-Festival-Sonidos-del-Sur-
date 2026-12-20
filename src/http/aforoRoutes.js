const express = require('express');

/**
 * Rutas de la HU-12 · Alerta de aforo (SDD 5.3). Pasan la petición al servicio
 * y responden; createApp convierte BusinessRuleError en código y motivo.
 *
 * @param {import('../services/AforoService').AforoService} service
 * @returns {import('express').Router}
 */
function createAforoRoutes(service) {
  const routes = express.Router();

  routes.post('/entradas', (req, res) => {
    const resultado = service.registrarEntrada(req.body);
    res.status(201).json(resultado);
  });

  return routes;
}

module.exports = { createAforoRoutes };
