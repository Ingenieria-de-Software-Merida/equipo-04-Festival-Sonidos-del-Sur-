/**
 * Repositorio en memoria: guarda los objetos en un Map, por su id.
 * Los datos duran mientras el backend está en marcha; no hay base de datos.
 *
 * Cada historia crea el suyo con los datos que necesita, por ejemplo:
 *   const asistentes = new InMemoryRepository(data.asistentes);
 * y el servicio lo recibe en su constructor, sin saber cómo se guardan los datos.
 */
class InMemoryRepository {
  /**
   * @param {Array<object>} initialItems Objetos con los que arranca (datos precargados
   *   o datos preparados por una prueba). Los que no traen id reciben uno nuevo.
   */
  constructor(initialItems = []) {
    this.items = new Map();
    this.lastId = 0;
    initialItems.forEach((item) => this.save(item));
  }

  /**
   * Guarda un objeto nuevo o sustituye el que tiene el mismo id.
   *
   * @param {object} item Objeto que se guarda; si no tiene id, se le asigna el siguiente.
   * @returns {object} El objeto guardado, con su id.
   */
  save(item) {
    if (item.id === undefined) {
      item.id = this.lastId + 1;
    }
    if (typeof item.id === 'number' && item.id > this.lastId) {
      this.lastId = item.id;
    }
    this.items.set(item.id, item);
    return item;
  }

  /**
   * @param {string|number} id Identificador del objeto.
   * @returns {object|null} El objeto, o null si no existe.
   */
  findById(id) {
    return this.items.get(id) ?? null;
  }

  /**
   * @param {function(object): boolean} [condition] Filtro; sin él, devuelve todos.
   * @returns {Array<object>} Los objetos que cumplen la condición.
   */
  findAll(condition = () => true) {
    return [...this.items.values()].filter(condition);
  }

  /**
   * @param {string|number} id Identificador del objeto.
   * @returns {boolean} true si existía y se ha borrado.
   */
  delete(id) {
    return this.items.delete(id);
  }
}

module.exports = { InMemoryRepository };
