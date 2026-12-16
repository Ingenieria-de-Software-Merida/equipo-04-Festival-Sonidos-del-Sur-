const { Router } = require('express');

function createCobroRoutes(service) {
  const router = Router();
  router.post('/:barraId/cobros', (req, res) => {
    const { pulseraChipId, lineasPedido } = req.body || {};
    const ticket = service.cobrarEnBarra(req.params.barraId, pulseraChipId, lineasPedido);
    res.status(201).json(ticket);
  });
  return router;
}
module.exports = { createCobroRoutes };
