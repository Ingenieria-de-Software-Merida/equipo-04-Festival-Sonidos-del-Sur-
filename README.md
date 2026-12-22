# Festival Sonidos del Sur · MVP

Backend del sistema de gestión del Festival Sonidos del Sur. Este MVP construye cuatro historias: comprar entradas (HU-03), alertar del aforo (HU-12), recargar saldo por internet (HU-14) y cobrar con la pulsera en la barra (HU-15), cada una con sus pruebas unitarias y HTTP y con integración continua en GitHub Actions.

Equipo 4: Illia Bilyi, Javier Méndez González, Isaac Moreno Duaso y Hugo Sastre Cuesta · Ingeniería del Software · Centro Universitario de Mérida · Curso 2026–2027

## 1. Qué hace

Backend del festival: en el MVP, compra de entradas, aforo, recargas y cobros con la pulsera. Especificación completa de cada historia en `docs/HU-xx-especificacion.md`.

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

### HU-14 · Recargar saldo por internet

Como asistente, quiero recargar saldo por internet, para no hacer cola en el recinto. Responsable: Javier Méndez González. Ver `docs/HU-14-especificacion.md`.

- **CA1.** Con la entrada aún sin pulsera, recargo 20 € con tarjeta: el saldo de 20 € aparece al vincular la pulsera en la puerta.
- **CA2.** Con 290 € en la pulsera, una recarga de 20 € se rechaza indicando el saldo máximo de 300 €.
- **CA3.** Al introducir 3 €, el sistema indica que la recarga mínima es de 10 €.

Reglas: RN-14 (el saldo nunca es negativo, recarga mínima de 10 € y saldo máximo de 300 €) y RN-30 (una pulsera bloqueada no se recarga). Si el pago se rechaza, el saldo no cambia (CU-12).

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

### `POST /recargas` · HU-14

Petición aceptada (CA-1: la entrada E-1 aún no tiene pulsera):

```http
POST /recargas
Content-Type: application/json

{ "entradaId": "E-1", "importe": 20 }
```

Respuesta: `201`

```json
{ "recargaId": "R-1", "entradaId": "E-1", "pulseraId": "P-3", "importe": 20, "saldo": 20, "estadoPulsera": "PENDIENTE_VINCULACION", "pagoId": "PAGO-1", "repetida": false }
```

Peticiones rechazadas (CA-2: E-2 tiene 290 €; CA-3: 3 €):

```http
POST /recargas
Content-Type: application/json

{ "entradaId": "E-2", "importe": 20 }
```

Respuesta: `409`

```json
{ "reason": "El saldo máximo de la pulsera es de 300 €: puedes recargar como máximo 10,00 €", "code": "SALDO_MAXIMO" }
```

Con `{ "entradaId": "E-1", "importe": 3 }` responde `400` con `{ "reason": "La recarga mínima es de 10 €", "code": "RECARGA_MINIMA" }`. Otros rechazos: `400` importe inválido o cuerpo que no es JSON · `402` pago rechazado · `404` entrada inexistente · `409` pulsera bloqueada. Están en `docs/HU-14-especificacion.md`.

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

### Cobertura de HU-14

`test/unit/HU-14-recargar-saldo.test.js` (42 pruebas) y `test/http/HU-14-recargar-saldo.test.js` (16 pruebas).

| Prueba | Tipo | Criterio que comprueba |
|---|---|---|
| `HU-14 CA1 · con la entrada sin pulsera, recargo 20 € y el saldo de 20 € aparece al vincular la pulsera` | Unitaria | HU-14 CA1 |
| `HU-14 CA1 · dos recargas antes de vincular se acumulan en la misma pulsera pendiente` | Unitaria | HU-14 CA1 |
| `HU-14 CA1 · cobra el importe en la pasarela con el concepto «recarga»` (mock) | Unitaria | HU-14 CA1 |
| `HU-14 CA2 · con 290 € en la pulsera, recargar 20 € se rechaza indicando el saldo máximo de 300 €` | Unitaria | HU-14 CA2 |
| `HU-14 CA2 · saldo máximo: con %d €, recargar %d € se acepta = %s` (290 + 10 sí, + 10,01 no) | Unitaria | HU-14 CA2 · RN-14 (límite) |
| `HU-14 CA3 · al introducir 3 € se indica que la recarga mínima es de 10 €` | Unitaria | HU-14 CA3 |
| `HU-14 CA3 · recarga mínima: %d € se acepta = %s` (10 sí, 9,99 no) | Unitaria | HU-14 CA3 · RN-14 (límite) |
| `HU-14 CU-12 · si el pago se rechaza, el saldo no cambia y no se crea la pulsera` (fake) | Unitaria | HU-14 CU-12 |
| `HU-14 RN-30 · una pulsera bloqueada no se recarga` | Unitaria | HU-14 RN-30 |
| `HU-14 CA1 · con la entrada sin pulsera, recargar 20 € responde 201 y el saldo aparece al vincular` | HTTP | HU-14 CA1 |
| `HU-14 CA2 · con 290 €, recargar 20 € responde 409 indicando el saldo máximo de 300 €` | HTTP | HU-14 CA2 |
| `HU-14 CA2 · valor límite: con 290 €, recargar %d € responde %i y deja %d €` | HTTP | HU-14 CA2 (límite) |
| `HU-14 CA3 · recargar 3 € responde 400 indicando que la recarga mínima es de 10 €` | HTTP | HU-14 CA3 |
| `HU-14 CA3 · valor límite: recargar %d € responde %i` | HTTP | HU-14 CA3 (límite) |
| `HU-14 CU-12 · si el pago se rechaza responde 402 y el saldo no cambia` | HTTP | HU-14 CU-12 |
| `HU-14 CA1 · una entrada que no existe responde 404` · `…sin cuerpo se rechaza con 400` · `…un cuerpo que no es JSON responde 400` | HTTP | HU-14 (entradas inválidas) |

Solo las de la HU-14: `npx jest -t "HU-14"`.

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
| `entradas` · `pulseras` | Entradas `E-1` (sin pulsera), `E-2` y `E-3`; pulseras `P-1` (290 €, activa) y `P-2` (25 €, bloqueada). Con `E-2` se prueba el saldo máximo y con `P-2` la pulsera bloqueada | HU-14 |
| `data/hu15.json` · `pulseras` y `entradas` | `G10` es general con 10 € y `V4` es VIP con 4 €. Las entradas enlazadas permiten comprobar la edad. | HU-15 |
| `data/hu15.json` · `barras` | GENERAL y VIP tienen cada una 10 unidades de MENU a 6 € y 10 de CERVEZA a 3 €. V4 puede comprar una CERVEZA en la barra VIP. | HU-15 |

Los cobros de HU-15 usan datos locales en memoria que se reinician al arrancar el servidor. Son independientes de las recargas de HU-14.
