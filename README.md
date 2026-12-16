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

<Una subsección por historia implementada, con su identificador, su texto y sus criterios de aceptación con los valores del SRS. La especificación completa de cada historia está en `docs/HU-xx-especificacion.md`.>

### HU-xx · <título>

Como <rol>, quiero <acción> para <beneficio>.

- **CA1.** <criterio con sus valores>
- **CA2.** <criterio con sus valores>

## 2. Endpoints

<Para cada operación: una petición de éxito y otra de rechazo, con sus respuestas. Este apartado hace de manual de usuario.>

### `<MÉTODO> /<ruta>` · HU-xx

Petición aceptada:

```http
<MÉTODO> /<ruta>
Content-Type: application/json

{ <cuerpo> }
```

Respuesta: `<código>`

```json
{ <respuesta> }
```

Petición rechazada (CAn):

```http
<MÉTODO> /<ruta>
Content-Type: application/json

{ <cuerpo que incumple el criterio> }
```

Respuesta: `<código 4xx>`

```json
{ "reason": "<texto del criterio del SRS>" }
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
| `<nombre de la prueba>` | Unitaria | HU-xx CAn |
| `<nombre de la prueba>` | HTTP | HU-xx CAn |

## 5. Evidencias de CI

- Ejecución correcta: <enlace a la ejecución de Actions>
- Ejecución roja que impidió fusionar: <enlace a la ejecución> · <enlace a la pull request>
- Corrección en verde: <enlace a la ejecución>

## 6. Datos precargados

<Qué datos trae `data/preloaded.json` y para qué sirve cada uno: con qué historia y con qué petición del apartado 2 se pueden probar.>

| Colección | Qué contiene | Historia que lo usa |
|---|---|---|
| `<colección>` | <por ejemplo, 3 salas y 2 reservas activas del grupo G1> | HU-xx |

## HU-15 · Cobrar con la pulsera

El personal de barra cobra un pedido del catálogo local. [Especificación de CU-13](docs/HU-15-especificacion.md).

### Ejemplos con el servidor recién iniciado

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

### Datos y cobertura

En `data/hu15.json`, G10 es general con 10 € y V4 es VIP con 4 €. GENERAL y VIP tienen cada una 10 unidades de MENU a 6 € y 10 de CERVEZA a 3 €. V4 puede comprar una CERVEZA en la barra VIP. Las pulseras usan datos locales hasta conectar la recarga de HU-14.

`npm test -- --ci HU-15` ejecuta las suites [unitaria](test/unit/HU-15-cobro.test.js) y [HTTP](test/http/HU-15-cobro.test.js) con [escenarios compartidos](test/hu15.js) y fixedClock.

| Criterio | Casos cubiertos | Unitarias | HTTP |
|---|---|---:|---:|
| CA1 | Cobro en ≤ 2 s, saldo exacto y +0,01 €, stock, entradas inválidas, edad y movimiento duplicado | 14 | 13 |
| CA2 | Saldo de 4 €, 5,99 € y 0 € ante un pedido de 6 € | 3 | 3 |
| CA3 | General y VIP en ambas barras, prioridad VIP y chip desconocido | 5 | 5 |

### Evidencias de integración

- [Pruebas en rojo, 69d7936](https://github.com/Ingenieria-de-Software-Merida/equipo-04-Festival-Sonidos-del-Sur-/actions/runs/49816606102)
- [PR #19 con las tareas #13 a #18](https://github.com/Ingenieria-de-Software-Merida/equipo-04-Festival-Sonidos-del-Sur-/pull/19)
- [Implementación en verde, b9bba04](https://github.com/Ingenieria-de-Software-Merida/equipo-04-Festival-Sonidos-del-Sur-/actions/runs/49816814737)

