const data = require('../data/preloaded.json');
const { createApp } = require('./app');
const { systemClock } = require('./clock');
const { InMemoryRepository } = require('./repositories/InMemoryRepository');
// Tutorial HU-12: estas dos líneas se borran antes de la v1.0.0.
const { RoomBookingRepository } = require('./repositories/RoomBookingRepository');
const { InMemoryNoticeService } = require('./services/InMemoryNoticeService');
// HU-03 · Comprar entradas
const { EntradaRepository } = require('./repositories/EntradaRepository');
const { PasarelaPagoEnMemoria } = require('./services/PasarelaPagoEnMemoria');
const { NotificadorEnMemoria } = require('./services/NotificadorEnMemoria');
// HU-12 · Alerta de aforo
const { AforoRepository } = require('./repositories/AforoRepository');

// HU-15 · Cobrar con la pulsera
const { crearBarraDeps } = require('./barraDeps');
// HU-14 · Recargar saldo
const { PulseraRepository } = require('./repositories/PulseraRepository');

const PORT = process.env.PORT || 3000;

// Aquí se crean los repositorios en memoria con los datos precargados, el reloj real
// y las implementaciones falsas de los servicios externos.
const app = createApp({
  // Tutorial HU-12: rooms, bookings y notices se borran antes de la v1.0.0.
  rooms: new InMemoryRepository(data.rooms),
  bookings: new RoomBookingRepository(data.bookings),
  notices: new InMemoryNoticeService(),
  // HU-03 · Comprar entradas
  tiposEntrada: new InMemoryRepository(data.tiposEntrada),
  entradas: new EntradaRepository({ fases: data.fasesPrecio, entradas: data.entradas }),
  asistentes: new InMemoryRepository(data.asistentes),
  pasarelaPago: new PasarelaPagoEnMemoria(),
  notificador: new NotificadorEnMemoria(),
  // HU-12 · Alerta de aforo
  aforo: new AforoRepository(data.aforo),
  pulserasAforo: new InMemoryRepository(data.pulserasAforo),
  organizadores: new InMemoryRepository(data.organizadores),
  // HU-15 · Cobrar con la pulsera
  barraDeps: crearBarraDeps(require('../data/hu15.json'), systemClock),
  // HU-14 · Recargar saldo
  pulseras: new PulseraRepository({ pulseras: data.pulseras }),
  clock: systemClock,
});

app.listen(PORT, () => {
  console.log(`Backend en marcha en http://localhost:${PORT}`);
});
