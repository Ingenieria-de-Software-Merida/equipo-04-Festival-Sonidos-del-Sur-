const { InMemoryRepository } = require('./InMemoryRepository');
const { exigir, centimos } = require('../domain/Cobro');

// Adaptador del puerto IPulseraRepository del SDD, sin definir la entidad de HU-14.
class PulseraCobroRepository extends InMemoryRepository {
  constructor(items, movimientos) {
    super(items);
    this.movimientos = movimientos;
  }

  porChip(chip) {
    const p = this.findAll(item => item.chipId === chip)[0];
    exigir(p, 404, 'PULSERA_DESCONOCIDA', 'Pulsera desconocida');
    return p;
  }

  descontarSaldo(pulseraId, importe, movimientoId) {
    const p = this.findById(pulseraId);
    exigir(p, 404, 'PULSERA_DESCONOCIDA', 'Pulsera desconocida');
    exigir(p.estado === 'ACTIVA', 409, 'PULSERA_BLOQUEADA', 'Pulsera bloqueada');
    exigir(!this.movimientos.has(movimientoId), 409, 'MOVIMIENTO_DUPLICADO', 'Movimiento duplicado');
    const coste = centimos(importe);
    exigir(coste > 0, 400, 'IMPORTE_INVALIDO', 'Importe inválido');
    const resto = centimos(p.saldo) - coste;
    exigir(resto >= 0, 409, 'SALDO_INSUFICIENTE',
      'Saldo insuficiente: ' + p.saldo.toFixed(2).replace('.', ',') + ' €');
    p.saldo = resto / 100;
    this.movimientos.set(movimientoId, { pulseraId, importe, saldoRestante: p.saldo });
    return p.saldo;
  }
}
module.exports = { PulseraCobroRepository };
