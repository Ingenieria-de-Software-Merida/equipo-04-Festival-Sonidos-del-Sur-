# Festival Sonidos del Sur · MVP

<Una frase: qué sistema es y qué parte se ha construido en este MVP.>

Equipo 4: Illia Bilyi, Javier Méndez González, Isaac Moreno Duaso y Hugo Sastre Cuesta · Ingeniería del Software · Centro Universitario de Mérida · Curso 2026–2027

> **Plantilla.** Los apartados A a D explican qué trae la plantilla, qué se hace el primer día y el tutorial. El tutorial no es parte de vuestro trabajo: se borra antes de la v1.0.0, y con él este recuadro y los apartados A a D. Los apartados 1 a 6 son vuestro README: sustituid cada texto entre `< >` y no dejéis ninguno vacío.

## A. Qué trae la plantilla

Un backend en Node.js 22 y Express, con los datos en memoria. Las pruebas unitarias (Jest) y HTTP (Supertest) se ejecutan con una sola orden: `npm test`.

| Fichero | Qué es |
|---|---|
| `src/app.js` | `createApp(dependencies)`: monta las rutas de cada historia sin abrir ningún puerto, y convierte un `BusinessRuleError` en su código y `{ "reason": "…" }` |
| `src/server.js` · `data/preloaded.json` | Arranca el backend con los datos precargados: `npm start`, puerto 3000 |
| `src/repositories/InMemoryRepository.js` | Repositorio en un `Map`: `save`, `findById`, `findAll(condición)` y `delete` |
| `src/domain/BusinessRuleError.js` | Error con el código HTTP y el texto del criterio |
| `src/clock.js` | `systemClock`, la hora real, y `fixedClock(fecha)`, una hora fija para las pruebas |
| `test/unit/skeleton.test.js` · `test/http/app.test.js` | Las 7 pruebas del esqueleto |
| `.github/workflows/ci.yml` | Solo comentarios: la integración continua la escribís vosotros (apartado B) |
| `.github/ISSUE_TEMPLATE/` · `.github/pull_request_template.md` | Plantillas de las tarjetas (historia y tarea) y de la pull request |

El resto es el **tutorial**: la HU-12 · Reservar sala de ATENEA, con una clase por cada pieza del SDD y una prueba de cada tipo.

| Fichero | En el SDD | Qué hace |
|---|---|---|
| `src/domain/Interval.js` | Intervalo | Franja [inicio, fin); `overlaps` dice si se solapa con otra (RN-07) |
| `src/domain/RoomBooking.js` | Reserva de sala | Nace «pendiente de llegada» (`PENDING_ARRIVAL`) |
| `src/services/GeneralBookingPolicy.js` | PoliticaGeneral (Strategy) | Datos completos, 1 o 2 horas, 7 días de antelación como máximo, de 3 personas a la capacidad de la sala → `400` |
| `src/repositories/RoomBookingRepository.js` | RepositorioReservas (ADR-02) | Solape y máximo de 2 reservas activas por usuario, comprobados al registrar → `409` |
| `src/services/InMemoryNoticeService.js` | ServicioAvisos | Implementación falsa del aviso al usuario |
| `src/services/RoomBookingService.js` | ServicioReservas | Coordina la política, el repositorio y el aviso |
| `src/http/roomBookingRoutes.js` | Módulo Salas | `POST /room-bookings` → `201` con la reserva |
| `test/unit/HU-12-book-room.test.js` | — | 30 pruebas en seis bloques: una clase del dominio, un criterio una prueba, particiones de equivalencia, valores límite, entradas inválidas y dobles de prueba (mock y fake) |
| `test/http/HU-12-book-room.test.js` | — | 9 pruebas HTTP: el código de estado y el cuerpo de cada criterio |

Criterios de la HU-12 (SRS v1.2): **CA1** la sala 3 (6 plazas), libre de 10:00 a 12:00, se reserva de 10:00 a 12:00 para 5 personas. **CA2** con la sala reservada de 10:00 a 11:00, de 10:00 a 12:00 se rechaza y de 11:00 a 12:00 se acepta. **CA3** una franja de 3 horas no se permite. **CA4** con 2 reservas activas, otra se rechaza con «Máximo de 2 reservas activas». **CA5** 2 personas, o más de 7 días de antelación, no se permiten.

## B. El primer día

1. **Invitación e instalación (cada miembro).** Aceptad la invitación a la organización `<organización>` que llega a vuestro correo `@alumnos.unex.es` (o en `https://github.com/orgs/<organización>/invitation`). Instalad Node.js 22, que trae npm (<https://nodejs.org/en/download>, eligiendo la v22), y Git (<https://git-scm.com/downloads>). En una terminal nueva, comprobad `node --version` (v22), `npm --version` y `git --version`.
2. **Repositorio.** En `https://github.com/<organización>/plantilla-mvp`, **Use this template → Create a new repository**: Owner `<organización>`, nombre `equipo-XX-nombre-del-proyecto` en minúsculas, con guiones y sin tildes (en global, `global-biblioteca-universitaria-atenea`), **Private**. Después, **Settings → Collaborators and teams → Add teams**: vuestro equipo, con rol **Write**.
3. **Integración continua.** Abrid `.github/workflows/ci.yml` con el lápiz, escribid el YAML debajo de cada comentario sin borrarlos y guardad con **Commit changes** en `main`: es el único commit sin pull request. En **Actions**, el trabajo **Construir y probar** muestra sus cinco pasos: los cuatro primeros en verde y el de las pruebas **en rojo, con 4 pruebas que fallan**. Es lo esperado: son las del tutorial (apartado C).
4. **Proteger `main`.** **Settings → Rules → Rulesets → New branch ruleset**: nombre `Proteger main`, **Active**, sin nadie en Bypass list, **Add target → Include default branch**. Reglas: Restrict deletions, Block force pushes, **Require a pull request before merging** con 1 aprobación y **Require status checks to pass** con `Construir y probar`. Comprobad que el lápiz de `README.md` ya no deja guardar en `main`.
5. **El tutorial** (apartado C): vuestra primera pull request.
6. **Tablero.** En la organización, **Projects → New project → Board**, con el nombre `MVP · <repositorio>`. En **Manage access**, vuestro equipo con **Write**, y en el repositorio, **Projects → Link a project**.
   - Columnas (campo Status): Product Backlog, Sprint Backlog, En curso, En revisión y Hecho.
   - Campos: Prioridad (Must, Should, Could, Won't), Puesto (número), Sprint (iteración semanal desde el 5/12), Inicio, Fin y SDD (texto).
   - Vistas: «Tablero» y «Product Backlog» (tabla con `label:historia`, ordenada por Puesto).
   - Workflows: Item added to project → Product Backlog; Auto-add to project con `is:issue`; Item closed → Hecho; Auto-close issue.
   - Etiquetas del repositorio: `historia`, `tarea`, `tarea común` y `MVP`.
7. **Product Backlog.** Una tarjeta por historia (plantilla **Historia de usuario**) con Prioridad y Puesto; las del MVP, con la etiqueta `MVP` y su responsable. Las tareas (plantilla **Tarea del sprint**, título `[HU-xx] …`) son sub-issues de su historia, con Sprint, Inicio, Fin y SDD. Las tareas comunes llevan la etiqueta `tarea común`.

Después, cada cambio sigue el mismo camino: rama `feature/HU-xx-…`, primero el commit de la prueba (en rojo) y después el del código (en verde), pull request con `Closes #n`, y fusión con la CI en verde y la aprobación de otra persona. Una vez, con vuestro código, una pull request en rojo que GitHub no deja fusionar y su corrección: sus enlaces van en el apartado 5.

Lo que añadís vosotros va en `docs/`: la especificación de cada historia en `docs/HU-xx-especificacion.md` (historia, criterios con sus valores, reglas, apartados del SDD y endpoints), los diagramas del SDD en `docs/modelos/` y las capturas de la vista «Tablero» en `docs/tablero/`: `01-product-backlog.png` (4/12), `02-inicio-sprint-1.png` (6/12), `03-inicio-sprint-2.png` (12/12) y `04-v1.0.0.png` (20/12).

## C. Tutorial: de rojo a verde

La plantilla trae una línea mal a propósito. Cada miembro clona el repositorio y ejecuta las pruebas:

```text
git config --global user.name "Nombre Apellido"
git config --global user.email "el-correo-de-vuestra-cuenta-de-GitHub"
git clone https://github.com/<organización>/<repositorio>.git
cd <repositorio>
npm install
npm test
```

`npm install` instala las dependencias en `node_modules/`, que no se sube. Si avisa de vulnerabilidades, son de las dependencias de Jest y no del backend: no ejecutéis `npm audit fix`, que cambia `package-lock.json`.

Fallan 4 pruebas de 46, y sus nombres dicen qué se incumple:

- `HU-12 RN-07 · de 09:00 a 10:00 frente a 10:00–11:00: se solapan = false`, y la misma de 11:00 a 12:00.
- `HU-12 CA2 · acepta la franja que empieza cuando acaba la otra`, en la prueba unitaria y en la HTTP.

El error está en `src/domain/Interval.js`, línea 41: `overlaps` compara con `<=`. Las franjas son [inicio, fin): el fin no forma parte de la franja, así que de 10:00 a 11:00 y de 11:00 a 12:00 no se solapan. Lo arregla un miembro con la primera pull request, y otro la revisa:

1. `git switch -c tutorial/franjas-contiguas`
2. En este README, poned el nombre del proyecto (línea 1) y el del equipo (línea 5). Después, `git commit -am "Pone el nombre del proyecto y del equipo"` y `git push -u origin tutorial/franjas-contiguas`.
3. En GitHub, **Compare & pull request**, sin la línea `Closes` (no cierra ninguna tarjeta). **Construir y probar** sale en rojo y GitHub no deja fusionar.
4. En la línea 41, los dos `<=` pasan a `<`: `return this.start < other.end && other.start < this.end;`. Con `npm test`, 46 en verde. Después, `git commit -am "HU-12 CA2: una franja puede empezar cuando acaba otra"` y `git push`.
5. La CI sale en verde. Otro miembro la aprueba (**Files changed → Review changes → Approve**) y se fusiona. Cada miembro hace `git switch main`, `git pull` y `npm test`: 46 en verde.

Del tutorial se copia la forma, no el código. Cada regla va en la clase donde la pone vuestro SDD y el servicio solo coordina. Las pruebas siguen los seis bloques de `test/unit/HU-12-book-room.test.js`, y las HTTP comprueban el código y el cuerpo de la respuesta. Cada prueba prepara sus propios datos (`setUp`, `buildApp`), fija «hoy» con `fixedClock` y empieza su nombre por el criterio: `'HU-xx CAn · …'`.

## D. Antes de la v1.0.0 (domingo 20/12, 23:59)

1. **Quitar el tutorial**, con una pull request:

   ```text
   git rm src/domain/Interval.js src/domain/RoomBooking.js src/services/GeneralBookingPolicy.js src/services/RoomBookingService.js src/services/InMemoryNoticeService.js src/repositories/RoomBookingRepository.js src/http/roomBookingRoutes.js test/unit/HU-12-book-room.test.js test/http/HU-12-book-room.test.js
   ```

   Quitad también las líneas marcadas «Tutorial HU-12» en `src/app.js` y `src/server.js`, con su comentario, y las colecciones `rooms` y `bookings` de `data/preloaded.json`. Si vuestro dominio usa una de estas clases, como `Interval`, se queda, con sus pruebas en el fichero de vuestra historia. `git grep -n "HU-12" -- src test data` no tiene que encontrar nada, y `npm test`, terminar en verde.
2. **Cerrar el README y el tablero**, con la última pull request: el README sin este recuadro ni los apartados A a D y sin ningún texto entre `< >`, todas las tarjetas del MVP en Hecho y la captura `docs/tablero/04-v1.0.0.png`.
3. **Etiquetar y entregar.** Con `main` actualizada y en verde, `git tag v1.0.0` y `git push origin v1.0.0`. La URL del repositorio, en el Campus Virtual. Si antes del plazo hay que cambiar algo, el cambio entra por pull request y la etiqueta se vuelve a poner: `git tag -d v1.0.0`, `git push origin --delete v1.0.0` y otra vez las dos órdenes anteriores.

## 1. Qué hace

Backend del festival (entradas, aforo y cobros en el MVP). Especificación completa de cada historia en `docs/HU-xx-especificacion.md`.

### HU-03 · Comprar varias entradas en una compra

Como asistente, quiero comprar varias entradas en una sola compra, para ir al festival con mi grupo. Responsable: Hugo Sastre Cuesta. Ver `docs/HU-03-especificacion.md`.

- **CA1.** En mi turno de compra, elijo 4 entradas de sábado y pago con éxito: recibo 4 QR distintos por correo y el cupo baja en 4.
- **CA2.** Con 4 entradas en el carrito, una quinta no se permite: «Máximo 4 entradas por compra».
- **CA3.** Una entrada de menor de 12 años para el viernes se emite nominal, gratuita y con QR.

Reglas: RN-02 (máximo 4 por compra), RN-03 (menores de 12 años gratis, con la edad del día de acceso), RN-05 (fase vigente y cupo, sin sobreventa), RN-06 y RN-07 (entrada nominal con un único QR). Si el pago se rechaza, se libera el cupo y no se emite nada (CU-03 7a).

### HU-12 · Alerta de aforo al 90 %

Como organizador, quiero recibir una alerta al 90 % del aforo, para tomar medidas antes de llenarse. Ver `docs/HU-12-especificacion.md`.

- **CA1.** Con 13.499 personas dentro, al entrar una más se notifica «Aforo al 90 %: 13.500».
- **CA2.** Con 15.000 personas dentro, la lectura en entrada responde «Aforo completo, espere» y no admite.

### HU-15 · Cobrar con la pulsera

Como personal de barra, quiero cobrar con la pulsera para atender rápido sin manejar efectivo. Responsable de la historia: Isaac Moreno Duaso. [Especificación de CU-13](docs/HU-15-especificacion.md).

- **CA1.** Al cobrar 6 € de un saldo de 10 €, se emite un ticket, quedan 4 € y se actualiza el stock en un máximo de 2 segundos.
- **CA2.** Si solo quedan 4 €, el pedido de 6 € se rechaza sin modificar el saldo ni el stock.
- **CA3.** Una pulsera general se rechaza en una barra VIP aunque tenga saldo suficiente.

## 2. Endpoints

### `POST /compras` · HU-03

Petición aceptada (CA-1 y CA-3: un adulto y un menor de 12 años, viernes):

```http
POST /compras
Content-Type: application/json

{
  "asistenteId": "A-1",
  "lineas": [{ "tipoEntradaId": "DIA-VIE", "cantidad": 2 }],
  "titulares": [
    { "nombre": "Lucía", "apellidos": "Pérez", "documento": "12345678Z", "fechaNacimiento": "1999-04-12" },
    { "nombre": "Pablo", "apellidos": "Pérez", "documento": "11111111H", "fechaNacimiento": "2018-03-05" }
  ]
}
```

Respuesta: `201` (el menor no paga: importe 40)

```json
{ "compraId": "C-1", "importe": 40, "entradas": [
  { "id": 1, "tipoEntradaId": "DIA-VIE", "fasePrecioId": "F-VIE-A", "precio": 40, "gratuita": false, "qr": "QR-C-1-1", "estado": "EMITIDA", "titular": { "nombre": "Lucía", "…": "…" } },
  { "id": 2, "tipoEntradaId": "DIA-VIE", "fasePrecioId": "F-VIE-A", "precio": 0, "gratuita": true, "qr": "QR-C-1-2", "estado": "EMITIDA", "titular": { "nombre": "Pablo", "…": "…" } }
] }
```

Petición rechazada (CA-2: 5 entradas en una compra, con 5 titulares):

```http
POST /compras
Content-Type: application/json

{ "asistenteId": "A-1", "lineas": [{ "tipoEntradaId": "DIA-VIE", "cantidad": 5 }], "titulares": [ …5 titulares… ] }
```

Respuesta: `400`

```json
{ "reason": "Máximo 4 entradas por compra" }
```

Otros rechazos: `400` sin entradas o con datos de titular incompletos · `402` «El pago ha sido rechazado» · `404` tipo de entrada inexistente · `409` sin fase vigente o «No quedan entradas suficientes en la fase vigente: quedan N». Están todos en `docs/HU-03-especificacion.md`.

### `POST /aforo/entradas` · HU-12

Petición aceptada (CA-1, llega a 13.500):

```http
POST /aforo/entradas
Content-Type: application/json

{ "pulseraId": "P-1" }
```

Respuesta: `201`

```json
{ "admitido": true, "ocupacion": 13500, "alerta": "Aforo al 90 %: 13.500", "registradoEn": "2027-07-03T20:00:00.000Z" }
```

Petición rechazada (CA-2, aforo completo):

```http
POST /aforo/entradas
Content-Type: application/json

{ "pulseraId": "P-1" }
```

(con ocupación precargada o de prueba en 15.000)

Respuesta: `409`

```json
{ "reason": "Aforo completo, espere" }
```

### `POST /barras/:barraId/cobros` · HU-15

Con el servidor recién iniciado, la pulsera `G10` tiene 10 € y el menú cuesta 6 €.

```http
POST /barras/GENERAL/cobros
Content-Type: application/json

{"pulseraChipId":"G10","lineasPedido":[{"productoId":"MENU","unidades":1}]}
```

CA1 devuelve 201 con un identificador de ticket único. Ejemplo de respuesta

```json
{"ticketId":"0cacec22-3a15-4f3d-b8bf-203ddcd5ce13","saldoRestante":4,"stock":[{"productoId":"MENU","unidades":9}]}
```

Repetir la petición con los 4 € restantes activa CA2 y devuelve 409.

```json
{"reason":"Saldo insuficiente: 4,00 €","code":"SALDO_INSUFICIENTE"}
```

```http
POST /barras/VIP/cobros
Content-Type: application/json

{"pulseraChipId":"G10","lineasPedido":[{"productoId":"MENU","unidades":1}]}
```

CA3 devuelve 403 incluso si además falta saldo.

```json
{"reason":"Barra exclusiva VIP","code":"VIP_REQUERIDA"}
```

## 3. Construir y probar

Requisitos: Node.js 22, que trae npm (<https://nodejs.org/en/download>), y Git.

| Paso | Orden |
|---|---|
| Instalar las dependencias | `npm install` |
| Ejecutar todas las pruebas (unitarias y HTTP) | `npm test` |
| Arrancar el backend | `npm start` · http://localhost:3000 |

Estructura del código:

| Carpeta | Capa | Apartado del SDD |
|---|---|---|
| `src/http/` | Rutas de Express: reciben la petición, llaman al servicio y responden | 5.3 |
| `src/services/` | Reglas de negocio de cada historia | 2.4 |
| `src/domain/` | Clases del dominio y sus estados | 2.2 |
| `src/repositories/` | Datos en memoria (`InMemoryRepository`) | 3 |
| `data/preloaded.json` | Datos con los que arranca el backend | 3 |
| `test/unit/` · `test/http/` | Pruebas con Jest y con Supertest | — |

## 4. Pruebas

| Prueba | Tipo | Criterio que comprueba |
|---|---|---|
| `HU-03 CA1 · 4 entradas de sábado pagadas: 4 QR distintos y el cupo baja en 4` | Unitaria | HU-03 CA1 |
| `HU-03 CA1 · cada entrada es nominal: lleva los datos de su titular` | Unitaria | HU-03 CA1 · RN-06 |
| `HU-03 CA1 · envía un correo al comprador con las entradas emitidas` (mock) | Unitaria | HU-03 CA1 |
| `HU-03 CA2 · rechaza una quinta entrada con «Máximo 4 entradas por compra»` | Unitaria | HU-03 CA2 |
| `HU-03 CA2 · %i entradas en una compra: aceptada = %s` (4 sí, 5 no) | Unitaria | HU-03 CA2 · RN-02 (límite) |
| `HU-03 CA2 · compra de %s entradas…` (1, 3 y 6) · `…el máximo cuenta todas las líneas de la compra (3 + 2 = 5)` | Unitaria | HU-03 CA2 (particiones) |
| `HU-03 CA3 · menor de 12 años el viernes: entrada nominal gratuita con QR` | Unitaria | HU-03 CA3 |
| `HU-03 CA3 · nacido el %s (%i años el viernes): gratuita = %s` (11 sí, 12 no) | Unitaria | HU-03 CA3 · RN-03 (límite) |
| `HU-03 CA3 · en una compra con un adulto y un menor solo se cobra la del adulto` | Unitaria | HU-03 CA3 |
| `HU-03 RN-05 · cupo restante de %i y compra de 4: aceptada = %s` (4 sí, 3 no) | Unitaria | HU-03 RN-05 (límite) |
| `HU-03 CU-03 7a · pago rechazado: se libera el cupo y no se emite nada` (fake) | Unitaria | HU-03 CU-03 7a |
| `HU-03 · rechaza una compra %s` (sin entradas, cantidad 0 o en texto, titulares incompletos, fecha inválida) | Unitaria | HU-03 (entradas inválidas) |
| `HU-03 CA1 · responde 201 con 4 entradas y 4 QR distintos` | HTTP | HU-03 CA1 |
| `HU-03 CA2 · %i entradas: responde %i` (4 → 201, 5 → 400) | HTTP | HU-03 CA2 |
| `HU-03 CA3 · menor de 12 años el viernes: 201 con la entrada gratuita` | HTTP | HU-03 CA3 |
| `HU-03 RN-05 · sin cupo suficiente: 409 con el motivo` · `HU-03 CU-03 7a · pago rechazado: 402 con el motivo` | HTTP | HU-03 RN-05 · CU-03 7a |
| `HU-03 · tipo de entrada que no existe: 404` · `…faltan los datos de un titular: 400` · `…cuerpo que no es JSON: 400` | HTTP | HU-03 (entradas inválidas) |
| `HU-12 CA1 · con 13.499, la siguiente entrada alerta…` | Unitaria | HU-12 CA1 |
| `HU-12 CA2 · con 15.000 rechaza con «Aforo completo, espere»` | Unitaria | HU-12 CA2 |
| `HU-12 límite · de 13498/13499/13500/14999…` | Unitaria | HU-12 RN-12 / RN-13 |
| `HU-12 CA1 · con 13.499 responde 201 y alerta al 90 %` | HTTP | HU-12 CA1 |
| `HU-12 CA2 · con 15.000 responde 409…` | HTTP | HU-12 CA2 |
| `HU-15 CA1 · 10 € menos 6 €`, saldo exacto, céntimo sobrante, stock, líneas repetidas, entradas inválidas y edad | Unitaria y HTTP | HU-15 CA1 · cobro en ≤ 2 s |
| `HU-15 CA1 · un movimiento repetido no descuenta dos veces` | Unitaria | HU-15 CA1 · movimiento duplicado |
| `HU-15 CA2 · faltan dos euros`, falta un céntimo y saldo cero | Unitaria y HTTP | HU-15 CA2 · saldo insuficiente |
| `HU-15 CA3 · general en VIP`, VIP en ambas barras, prioridad de acceso y chip desconocido | Unitaria y HTTP | HU-15 CA3 · barra VIP |

### Cobertura de HU-15

`npm test -- --ci HU-15` ejecuta las suites [unitaria](test/unit/HU-15-cobro.test.js) y [HTTP](test/http/HU-15-cobro.test.js) con [escenarios compartidos](test/hu15.js) y fixedClock.

| Criterio | Casos cubiertos | Unitarias | HTTP |
|---|---|---:|---:|
| CA1 | Cobro en ≤ 2 s, saldo exacto y +0,01 €, stock, entradas inválidas, edad y movimiento duplicado | 14 | 13 |
| CA2 | Saldo de 4 €, 5,99 € y 0 € ante un pedido de 6 € | 3 | 3 |
| CA3 | General y VIP en ambas barras, prioridad VIP y chip desconocido | 5 | 5 |

## 5. Evidencias de CI

### HU-03 · Hugo

- Ejecución roja que impidió fusionar (máximo subido a 5: fallan 6 pruebas de la HU-03): https://github.com/Ingenieria-de-Software-Merida/equipo-04-Festival-Sonidos-del-Sur-/actions/runs/50475325957 · pull request https://github.com/Ingenieria-de-Software-Merida/equipo-04-Festival-Sonidos-del-Sur-/pull/49
- Corrección en verde (máximo restaurado a 4): https://github.com/Ingenieria-de-Software-Merida/equipo-04-Festival-Sonidos-del-Sur-/actions/runs/50475741207 · https://github.com/Ingenieria-de-Software-Merida/equipo-04-Festival-Sonidos-del-Sur-/actions/runs/50475735235
- Historia completa, fusionada con la CI en verde: https://github.com/Ingenieria-de-Software-Merida/equipo-04-Festival-Sonidos-del-Sur-/pull/12

### HU-12 · Illia

- Ejecución correcta: https://github.com/Ingenieria-de-Software-Merida/equipo-04-Festival-Sonidos-del-Sur-/actions/runs/50342430979
- Ejecución roja que impidió fusionar: https://github.com/Ingenieria-de-Software-Merida/equipo-04-Festival-Sonidos-del-Sur-/actions/runs/50342404273 · https://github.com/Ingenieria-de-Software-Merida/equipo-04-Festival-Sonidos-del-Sur-/pull/47
- Corrección en verde: https://github.com/Ingenieria-de-Software-Merida/equipo-04-Festival-Sonidos-del-Sur-/actions/runs/50342430979

### HU-15 · Isaac

- [Pruebas en rojo, 69d7936](https://github.com/Ingenieria-de-Software-Merida/equipo-04-Festival-Sonidos-del-Sur-/actions/runs/49816606102)
- [PR #19 con las tareas #13 a #18](https://github.com/Ingenieria-de-Software-Merida/equipo-04-Festival-Sonidos-del-Sur-/pull/19)
- [Implementación en verde, b9bba04](https://github.com/Ingenieria-de-Software-Merida/equipo-04-Festival-Sonidos-del-Sur-/actions/runs/49816814737)

### HU-14 · Javier

| Evidencia | URL |
|---|---|
| Ejecución en rojo (saldo máximo cambiado a 400 €) | https://github.com/Ingenieria-de-Software-Merida/equipo-04-Festival-Sonidos-del-Sur-/actions/runs/50689717006 |
| Pull request | https://github.com/Ingenieria-de-Software-Merida/equipo-04-Festival-Sonidos-del-Sur-/pull/51 |
| Ejecución en verde (restaurado a 300 €, RN-14) | https://github.com/Ingenieria-de-Software-Merida/equipo-04-Festival-Sonidos-del-Sur-/actions/runs/50690102061 |

**Qué hace:** `POST /recargas` recarga saldo en la pulsera de una entrada (CU-12). Si la entrada aún no tiene pulsera, el saldo aparece al vincularla en la puerta.

- Aceptada: `{ "entradaId": "E-1", "importe": 20 }` → `201` con `"saldo": 20`.
- Rechazada: `{ "entradaId": "E-2", "importe": 20 }` (E-2 tiene 290 €) → `409` «El saldo máximo de la pulsera es de 300 €: puedes recargar como máximo 10,00 €».
- Rechazada: `{ "entradaId": "E-1", "importe": 3 }` → `400` «La recarga mínima es de 10 €».

**Pruebas:** `test/unit/HU-14-recargar-saldo.test.js` y `test/http/HU-14-recargar-saldo.test.js`. CA1: recarga sin pulsera y vinculación. CA2: con 290 €, 10 € sí y 10,01 € / 20 € no. CA3: 9,99 € no, 10 € sí y 3 € no. También prueban las entradas inválidas.

**Datos precargados:** entradas E-1 (sin pulsera), E-2 y E-3; pulseras P-1 (290 €, activa) y P-2 (25 €, bloqueada). Detalle completo en [docs/HU-14-especificacion.md](docs/HU-14-especificacion.md).

## 6. Datos precargados

| Colección | Qué contiene | Historia que lo usa |
|---|---|---|
| `tiposEntrada` · `fasesPrecio` · `asistentes` | Entradas de día del viernes y del sábado y abono; fases anticipadas vigentes del 1/12/2026 al 28/2/2027 (viernes 40 €, sábado 45 €, abono 95 €); el asistente `A-1` (Lucía). La fase del sábado (`F-SAB-A`) tiene **cupo 3** a propósito: pedir 4 entradas de sábado da el `409` de cupo | HU-03 |
| `aforo` | Capacidad 15.000, ocupación inicial 0, umbral 13.500 | HU-12 |
| `pulserasAforo` | Pulseras `P-1` y `P-2` para probar entradas | HU-12 |
| `organizadores` | Correos que reciben la alerta al 90 % | HU-12 |
| `data/hu15.json` · `pulseras` y `entradas` | `G10` es general con 10 € y `V4` es VIP con 4 €. Las entradas enlazadas permiten comprobar la edad. | HU-15 |
| `data/hu15.json` · `barras` | GENERAL y VIP tienen cada una 10 unidades de MENU a 6 € y 10 de CERVEZA a 3 €. V4 puede comprar una CERVEZA en la barra VIP. | HU-15 |

Los cobros de HU-15 usan datos locales en memoria que se reinician al arrancar el servidor. Son independientes de las recargas de HU-14.
