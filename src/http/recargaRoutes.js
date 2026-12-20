const express = require('express');

/**
 * Rutas de la HU-14 (SDD 5.3, api-aplicacion). No tienen reglas: pasan la petición al
 * servicio y responden con lo que devuelve. Si el servicio lanza un BusinessRuleError,
 * createApp responde con su código y su motivo.
 *
 * @param {import('../services/RecargaService').RecargaService} service
 * @returns {import('express').Router} Las rutas, para montarlas en /recargas.
 */
function createRecargaRoutes(service) {
  const routes = express.Router();

  // 201 con la recarga nueva; 200 si es la repetición de una ya hecha (misma referencia).
  routes.post('/', (req, res) => {
    const recarga = service.recargar(req.body);
    res.status(recarga.repetida ? 200 : 201).json(recarga);
  });

  return routes;
}

module.exports = { createRecargaRoutes };
