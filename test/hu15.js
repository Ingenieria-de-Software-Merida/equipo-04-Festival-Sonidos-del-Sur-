const { fixedClock } = require('../src/clock');

// Mismos escenarios para el contrato de dominio y la interfaz HTTP.
function escenarios(ejecutar) {
  const casos = [
    ['CA1 · 10 € menos 6 €', {}, 201, 4],
    ['CA1 · saldo exacto', { saldo: 6 }, 201, 0],
    ['CA1 · sobra un céntimo', { saldo: 6.01 }, 201, 0.01],
    ['CA1 · última unidad', { stock: 1 }, 201, 4],
    ['CA1 · producto agotado', { stock: 0 }, 409, 'Sin stock suficiente'],
    ['CA1 · suma las líneas repetidas', { repetir: true, stock: 1 }, 409, 'Sin stock suficiente'],
    ['CA1 · cero unidades', { unidades: 0 }, 400, 'Línea de pedido inválida'],
    ['CA1 · unidades fraccionarias', { unidades: 0.5 }, 400, 'Línea de pedido inválida'],
    ['CA1 · pedido vacío', { vacio: true }, 400, 'Pedido inválido'],
    ['CA1 · producto ajeno', { productoId: 'X' }, 404, 'Producto desconocido'],
    ['CA1 · pulsera bloqueada', { estado: 'BLOQUEADA' }, 409, 'Pulsera bloqueada'],
    ['CA1 · alcohol con 17 años', { alcohol: true, nacimiento: '2008-12-17' }, 403, 'Alcohol prohibido a menores'],
    ['CA1 · cumple 18 hoy', { alcohol: true }, 201, 4],
    ['CA2 · faltan dos euros', { saldo: 4 }, 409, 'Saldo insuficiente: 4,00 €'],
    ['CA2 · falta un céntimo', { saldo: 5.99 }, 409, 'Saldo insuficiente: 5,99 €'],
    ['CA2 · saldo cero', { saldo: 0 }, 409, 'Saldo insuficiente: 0,00 €'],
    ['CA3 · general en VIP', { vip: true }, 403, 'Barra exclusiva VIP'],
    ['CA3 · VIP en VIP', { vip: true, esVip: true }, 201, 4],
    ['CA3 · VIP en general', { esVip: true }, 201, 4],
    ['CA3 · VIP prevalece sobre saldo', { vip: true, saldo: 0 }, 403, 'Barra exclusiva VIP'],
    ['CA3 · chip desconocido', { chip: 'X' }, 404, 'Pulsera desconocida'],
  ];
  test.each(casos)('HU-15 %s', async (_, opciones, status, esperado) => {
    const { saldo = 10, stock = 2, unidades = 1, estado = 'ACTIVA', esVip = false,
      vip = false, alcohol = false, nacimiento = '2008-12-16', productoId = 'P',
      chip = 'C', repetir, vacio } = opciones;
    const pulsera = { id: '1', chipId: 'C', entradaId: 'E', saldo, estado, esVip };
    const producto = { id: 'P', precio: 6, stock, alcohol };
    const datos = { pulseras: [pulsera], barras: [{ id: 'B', esVip: vip, productos: [producto] }],
      entradas: [{ id: 'E', fechaNacimiento: nacimiento }] };
    const linea = { productoId, unidades };
    const body = { pulseraChipId: chip, lineasPedido: vacio ? [] : repetir ? [linea, linea] : [linea] };
    const clock = fixedClock('2026-12-16T12:00:00Z');
    const { resultado, deps, ms } = await ejecutar(datos, clock, body, status);
    expect(ms).toBeLessThanOrEqual(2000);
    if (status === 201) {
      expect(resultado).toMatchObject({ saldoRestante: esperado, ticketId: expect.any(String),
        stock: [{ productoId: 'P', unidades: stock - 1 }] });
    } else {
      expect(resultado.reason).toBe(esperado);
    }
    expect(pulsera.saldo).toBe(status === 201 ? esperado : saldo);
    expect(producto.stock).toBe(status === 201 ? stock - 1 : stock);
    expect(deps.movimientos.size).toBe(status === 201 ? 1 : 0);
    expect(deps.auditoria).toHaveLength(esperado === 'Alcohol prohibido a menores' ? 1 : 0);
  });
}
module.exports = { escenarios };
