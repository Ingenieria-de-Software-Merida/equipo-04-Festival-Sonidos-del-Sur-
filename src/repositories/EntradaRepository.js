const { InMemoryRepository } = require('./InMemoryRepository');
const { Entrada } = require('../domain/Entrada');
const { FasePrecio } = require('../domain/FasePrecio');

/** Resultados de reservarCupo (SDD 2.4: cupoReservado · CUPO_INSUFICIENTE · FASE_CERRADA). */
const ResultadoCupo = Object.freeze({
  RESERVADO: 'RESERVADO',
  INSUFICIENTE: 'CUPO_INSUFICIENTE',
  FASE_CERRADA: 'FASE_CERRADA',
});

/**
 * Entradas, fases y cupos en memoria (SDD 2.4, IEntradaRepository: buscar, reservarCupo y
 * emitir). Comprobar el cupo y descontarlo ocurren seguidos, sin que nada se intercale: en
 * el SDD 3.2 es el UPDATE … WHERE cupo_restante >= n dentro de una transacción.
 */
class EntradaRepository extends InMemoryRepository {
  /**
   * @param {object} [datos]
   * @param {Array<object>} [datos.fases] Fases de precio con su cupo (datos precargados o de una prueba).
   * @param {Array<object>} [datos.entradas] Entradas ya emitidas.
   */
  constructor({ fases = [], entradas = [] } = {}) {
    super(entradas.map((e) => (e instanceof Entrada ? e : new Entrada(e))));
    this.fases = new InMemoryRepository(fases.map((f) => (f instanceof FasePrecio ? f : new FasePrecio(f))));
  }

  /**
   * @param {string} tipoEntradaId Tipo de entrada.
   * @param {Date} ahora «Hoy», dado por el reloj.
   * @returns {FasePrecio|null} La fase vigente de ese tipo (RN-05: solo hay una), o null.
   */
  buscarFaseVigente(tipoEntradaId, ahora) {
    return this.fases.findAll((f) => f.tipoEntradaId === tipoEntradaId && f.estaVigente(ahora))[0] ?? null;
  }

  /**
   * Reserva cupo en una fase solo si alcanza (SDD 2.4, reservarCupo; SDD 3.2, RNF-02).
   *
   * @param {string} fasePrecioId Fase de la que se descuenta.
   * @param {number} cantidad Entradas que se reservan.
   * @returns {{resultado: string, cupoRestante?: number}} RESERVADO, CUPO_INSUFICIENTE con
   *   el cupo que queda, o FASE_CERRADA si la fase no existe. Si no es RESERVADO, no cambia nada.
   */
  reservarCupo(fasePrecioId, cantidad) {
    const fase = this.fases.findById(fasePrecioId);
    if (!fase) {
      return { resultado: ResultadoCupo.FASE_CERRADA };
    }
    if (!fase.tieneCupo(cantidad)) {
      return { resultado: ResultadoCupo.INSUFICIENTE, cupoRestante: fase.cupoRestante };
    }
    fase.descontarCupo(cantidad);
    return { resultado: ResultadoCupo.RESERVADO, cupoRestante: fase.cupoRestante };
  }

  /**
   * Devuelve al cupo lo reservado (CU-03 7a: pago rechazado).
   *
   * @param {string} fasePrecioId Fase.
   * @param {number} cantidad Entradas que vuelven al cupo.
   */
  liberarCupo(fasePrecioId, cantidad) {
    this.fases.findById(fasePrecioId)?.liberarCupo(cantidad);
  }

  /**
   * Guarda una entrada emitida (SDD 2.4, emitir).
   *
   * @param {Entrada} entrada Entrada nueva, sin id.
   * @returns {Entrada} La entrada guardada, con su id.
   */
  emitir(entrada) {
    return this.save(entrada);
  }
}

module.exports = { EntradaRepository, ResultadoCupo };
