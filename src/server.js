const { crearBarraDeps } = require('./barraDeps');
const data = require('../data/preloaded.json');
const { createApp } = require('./app');
const { systemClock } = require('./clock');
const { InMemoryRepository } = require('./repositories/InMemoryRepository');
// Tutorial HU-12: estas dos líneas se borran antes de la v1.0.0.
const { RoomBookingRepository } = require('./repositories/RoomBookingRepository');
const { InMemoryNoticeService } = require('./services/InMemoryNoticeService');

const PORT = process.env.PORT || 3000;

// Aquí se crean los repositorios en memoria con los datos precargados, el reloj real
// y las implementaciones falsas de los servicios externos.
const app = createApp({
  // Tutorial HU-12: rooms, bookings y notices se borran antes de la v1.0.0.
  rooms: new InMemoryRepository(data.rooms),
  bookings: new RoomBookingRepository(data.bookings),
  notices: new InMemoryNoticeService(),
  barraDeps: crearBarraDeps(require('../data/hu15.json'), systemClock),
  clock: systemClock,
});

app.listen(PORT, () => {
  console.log(`Backend en marcha en http://localhost:${PORT}`);
});
