const express = require('express');

/**
 * Rutas de la HU-03 (SDD 5.3, api-aplicacion). No tienen reglas: pasan la petición al
 * servicio y responden con lo que devuelve. Si el servicio lanza un BusinessRuleError,
 * createApp responde con su código y su motivo.
 *
 * @param {import('../services/CompraEntradasService').CompraEntradasService} service
 * @returns {import('express').Router} Las rutas, para montarlas en /compras.
 */
function createCompraRoutes(service) {
  const routes = express.Router();

  routes.post('/', (req, res) => {
    const compra = service.comprar(req.body);
    res.status(201).json(compra);
  });

  return routes;
}

module.exports = { createCompraRoutes };
