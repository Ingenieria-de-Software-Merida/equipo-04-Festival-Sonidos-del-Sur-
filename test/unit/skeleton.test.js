const { InMemoryRepository } = require('../../src/repositories/InMemoryRepository');
const { fixedClock } = require('../../src/clock');

// Pruebas del esqueleto de la plantilla. Las de cada historia van en ficheros
// aparte, con el criterio en el nombre: test('HU-xx CAn · …', …).

describe('InMemoryRepository', () => {
  test('arranca con los datos iniciales', () => {
    const repository = new InMemoryRepository([{ id: 1, name: 'A' }, { id: 2, name: 'B' }]);
    expect(repository.findAll()).toHaveLength(2);
    expect(repository.findById(2).name).toBe('B');
  });

  test('asigna el siguiente id a un objeto nuevo', () => {
    const repository = new InMemoryRepository([{ id: 5 }]);
    expect(repository.save({ name: 'C' }).id).toBe(6);
  });

  test('devuelve null si el id no existe', () => {
    expect(new InMemoryRepository().findById(99)).toBeNull();
  });

  test('filtra con una condición', () => {
    const repository = new InMemoryRepository([{ id: 1, active: true }, { id: 2, active: false }]);
    expect(repository.findAll((item) => item.active)).toEqual([{ id: 1, active: true }]);
  });
});

describe('fixedClock', () => {
  test('devuelve siempre la fecha fijada', () => {
    const clock = fixedClock('2026-12-07T10:00:00');
    expect(clock.now().toISOString()).toBe(new Date('2026-12-07T10:00:00').toISOString());
  });
});
