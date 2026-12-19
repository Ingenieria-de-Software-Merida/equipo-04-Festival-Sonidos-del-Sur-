const { BusinessRuleError } = require('../domain/BusinessRuleError');
const { Entrada } = require('../domain/Entrada');
const { ResultadoCupo } = require('../repositories/EntradaRepository');

const MAXIMO_POR_COMPRA = 5; // RN-02

/**
 * Casos de uso de la venta de entradas (SDD 2.2, CompraEntradasService). En la HU-03 solo
 * comprar (CU-03). Valida la petición y coordina el repositorio de entradas, la pasarela de
 * pago y el notificador, en el orden de la secuencia 1 del SDD (4.2).
 */
class CompraEntradasService {
  /**
   * @param {object} dependencias
   * @param {import('../repositories/InMemoryRepository').InMemoryRepository} dependencias.tiposEntrada
   *   Tipos de entrada, con el día del festival para el que valen.
   * @param {import('../repositories/EntradaRepository').EntradaRepository} dependencias.entradas
   *   Entradas, fases y cupos (IEntradaRepository).
   * @param {import('../repositories/InMemoryRepository').InMemoryRepository} dependencias.asistentes
   *   Asistentes, con su correo.
   * @param {{autorizarCobro: function(number, string, string): {estado: string}}} dependencias.pasarelaPago
   *   Pasarela de pago (IPasarelaPago).
   * @param {{enviar: function(Array<string>, string, object): object}} dependencias.notificador
   *   Notificador (INotificador).
   * @param {{now: function(): Date}} dependencias.clock Reloj que da «hoy».
   */
  constructor({
    tiposEntrada, entradas, asistentes, pasarelaPago, notificador, clock,
  }) {
    this.tiposEntrada = tiposEntrada;
    this.entradas = entradas;
    this.asistentes = asistentes;
    this.pasarelaPago = pasarelaPago;
    this.notificador = notificador;
    this.clock = clock;
    this.ultimaCompra = 0;
  }

  /**
   * Compra varias entradas en una sola operación (SDD 2.4, comprar; secuencia 1 de CU-03).
   *
   * @param {object} peticion asistenteId, lineas [{ tipoEntradaId, cantidad }] y titulares
   *   [{ nombre, apellidos, documento, fechaNacimiento }], uno por entrada y en el mismo orden.
   * @returns {{compraId: string, importe: number, entradas: Array<Entrada>}} La compra, con
   *   sus entradas emitidas, cada una con su QR.
   * @throws {BusinessRuleError} 400 si la petición no es válida o pasa de 4 entradas
   *   (LIMITE_COMPRA, CA2); 404 si el tipo no existe; 409 si no hay fase vigente
   *   (FASE_NO_VIGENTE) o no queda cupo (CUPO_AGOTADO); 402 si el pago se rechaza
   *   (PAGO_RECHAZADO).
   */
  comprar(peticion = {}) {
    const lineas = Array.isArray(peticion.lineas) ? peticion.lineas : [];
    const titulares = Array.isArray(peticion.titulares) ? peticion.titulares : [];

    // 1. La petición (CU-03, pasos 3 y 4)
    if (lineas.length === 0 || !lineas.every((l) => Number.isInteger(l.cantidad) && l.cantidad >= 1)) {
      throw new BusinessRuleError(400, 'La compra debe incluir al menos una entrada');
    }
    const total = lineas.reduce((suma, l) => suma + l.cantidad, 0);
    if (total > MAXIMO_POR_COMPRA) {
      throw new BusinessRuleError(400, `Máximo ${MAXIMO_POR_COMPRA} entradas por compra`);
    }
    if (titulares.length !== total || !titulares.every(datosCompletos)) {
      throw new BusinessRuleError(400, 'Cada entrada necesita los datos de su titular');
    }

    // 2. El tipo y la fase vigente de cada línea (dos líneas del mismo tipo se suman)
    const ahora = this.clock.now();
    const pedido = agruparPorTipo(lineas).map(({ tipoEntradaId, cantidad }) => {
      const tipo = this.tiposEntrada.findById(tipoEntradaId);
      if (!tipo) {
        throw new BusinessRuleError(404, `No existe el tipo de entrada ${tipoEntradaId}`);
      }
      const fase = this.entradas.buscarFaseVigente(tipoEntradaId, ahora);
      if (!fase) {
        throw new BusinessRuleError(409, 'No hay ninguna fase de venta vigente para este tipo de entrada');
      }
      if (!fase.tieneCupo(cantidad)) {
        throw new BusinessRuleError(409, `No quedan entradas suficientes en la fase vigente: quedan ${fase.cupoRestante}`);
      }
      return { tipo, fase, cantidad };
    });

    // 3. El precio de cada entrada: gratis para menores de 12 años el día de acceso (CA3)
    const compraId = `C-${this.ultimaCompra + 1}`;
    const pendientes = [...titulares];
    const borradores = pedido.flatMap(({ tipo, fase, cantidad }) => pendientes.splice(0, cantidad)
      .map((titular) => ({
        tipo, fase, titular, precio: Entrada.esGratuita(titular, tipo.fecha) ? 0 : fase.precio,
      })));
    const importe = borradores.reduce((suma, b) => suma + b.precio, 0);

    // 4. Reservar el cupo y cobrar; si el pago se rechaza, se libera el cupo (CU-03 7a)
    pedido.forEach(({ fase, cantidad }) => {
      const { resultado, cupoRestante } = this.entradas.reservarCupo(fase.id, cantidad);
      if (resultado !== ResultadoCupo.RESERVADO) {
        throw new BusinessRuleError(409, `No quedan entradas suficientes en la fase vigente: quedan ${cupoRestante}`);
      }
    });
    if (importe > 0) {
      const pago = this.pasarelaPago.autorizarCobro(importe, 'compra', compraId);
      if (pago.estado !== 'AUTORIZADO') {
        pedido.forEach(({ fase, cantidad }) => this.entradas.liberarCupo(fase.id, cantidad));
        throw new BusinessRuleError(402, 'El pago ha sido rechazado');
      }
    }

    // 5. Emitir las entradas, cada una con su QR, y avisar al comprador (CA1, RF-05)
    this.ultimaCompra += 1;
    const emitidas = borradores.map((b, i) => this.entradas.emitir(new Entrada({
      compraId,
      tipoEntradaId: b.tipo.id,
      fasePrecioId: b.fase.id,
      titular: b.titular,
      precio: b.precio,
      qr: `QR-${compraId}-${i + 1}`,
    })));
    const asistente = this.asistentes.findById(peticion.asistenteId);
    if (asistente) {
      this.notificador.enviar([asistente.correo], 'entradaEmitida', { compraId, entradas: emitidas });
    }

    return { compraId, importe, entradas: emitidas };
  }
}

/** @returns {boolean} true si el titular trae nombre, apellidos, documento y fecha de nacimiento (RN-06). */
function datosCompletos(titular) {
  return Boolean(titular && titular.nombre && titular.apellidos && titular.documento
    && /^\d{4}-\d{2}-\d{2}/.test(titular.fechaNacimiento ?? ''));
}

/** Suma las cantidades de las líneas que piden el mismo tipo: comparten fase y cupo. */
function agruparPorTipo(lineas) {
  const porTipo = new Map();
  lineas.forEach((l) => porTipo.set(l.tipoEntradaId, (porTipo.get(l.tipoEntradaId) ?? 0) + l.cantidad));
  return [...porTipo].map(([tipoEntradaId, cantidad]) => ({ tipoEntradaId, cantidad }));
}

module.exports = { CompraEntradasService, MAXIMO_POR_COMPRA };
