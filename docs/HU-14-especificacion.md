# HU-14 · Recargar saldo por internet

| | |
|---|---|
| **Responsable** | Javier Méndez González |
| **Caso de uso** | CU-12 · Recargar saldo (SRS v1.2, tabla 20) |
| **Requisitos** | RF-17 · recarga por internet asociada a una entrada (y a su pulsera cuando exista) |
| **Reglas** | RN-14 · el saldo nunca es negativo, la recarga mínima es de 10 € y el saldo máximo por pulsera es de 300 € · RN-30 · la pulsera perdida se bloquea |
| **Diseño** | SDD 2.1 tarjetas Pulsera, MovimientoSaldo y MonederoService · SDD 2.4 IPulseraRepository e IPasarelaPago · SDD 3.1 PULSERA y MOVIMIENTO_SALDO · SDD 3.2 `CHECK saldo >= 0 AND saldo <= 300` y `importe_recarga >= 10` · ADR-02 pagos solo por la pasarela |

**Como** asistente, **quiero** recargar saldo por internet, **para** no hacer cola en el recinto.

## Criterios de aceptación (SRS v1.2, tabla 36)

| # | Dado | Cuando | Entonces |
|---|---|---|---|
| CA-1 | mi entrada sin pulsera todavía | recargo 20 € con tarjeta | el saldo de 20 € aparece al vincular la pulsera en puerta |
| CA-2 | mi pulsera tiene 290 € | intento recargar 20 € | el sistema lo rechaza indicando el saldo máximo de 300 € |
| CA-3 | estoy recargando | introduzco 3 € | el sistema indica que la recarga mínima es de 10 € |

## Decisiones tomadas para el MVP

- **Saldo antes de tener pulsera (CA-1):** la recarga se asocia a la entrada (RF-17). Si la entrada aún no tiene pulsera, el saldo se guarda en una pulsera **pendiente de vincular** (`PENDIENTE_VINCULACION`, sin chip). Al canjear el QR en la puerta (CU-08), `Pulsera.vincular(chipId)` le pone el chip, la activa y conserva el saldo. El canje de la puerta no es del MVP, así que las pruebas llaman a `vincular` directamente.
- **Saldo máximo (CA-2):** se mira el saldo **después** de la recarga: con 290 € se pueden recargar 10 € y no 10,01 €. El mensaje dice además cuánto cabe todavía.
- **Céntimos:** el saldo se suma en céntimos enteros para que 0,10 € + 10,20 € den 10,30 € exactos. Un importe con más de dos decimales no es válido.
- **Primero se comprueba y después se cobra (CU-12, pasos 3 y 4):** `Pulsera.comprobarRecarga` valida el importe sin cambiar nada; solo si vale se llama a la pasarela. Si el pago se rechaza, el saldo no cambia y no se crea la pulsera pendiente.
- **Respuesta de pago repetida (CU-12, alternativa):** la petición puede traer una `referencia`. Si llega otra vez la misma, se devuelve la recarga ya hecha con `200` y `repetida: true`, sin cobrar ni sumar de nuevo (UNIQUE `id_idempotencia` de MOVIMIENTO_SALDO, SDD 3.1).
- **Pulsera bloqueada (RN-30):** no se recarga (`409`). Su saldo se traspasa al reponerla (HU-17, fuera del MVP).
- **Fuera del MVP:** la recarga en el recinto por el personal (RF-18; la corrección del SRS señala que HU-14 no la cubre), la consulta de movimientos (RF-20) y la devolución (RF-21).
- **Sin servicios reales:** el pago es `PasarelaPagoEnMemoria` (IPasarelaPago) con el concepto `recarga`.

## Contrato añadido al SDD 2.4

La operación aparecía en el SDD 3.2 (`RecargaService.recargar`), pero no en la tabla de contratos:

| Operación | Entradas | Resultado y errores | Consumidor |
|---|---|---|---|
| `RecargaService.recargar(entradaId, importe, referencia)` | entrada; importe en euros con dos decimales; referencia idempotente opcional | Éxito: `recargaId` + `saldo` + `estadoPulsera`. Errores: IMPORTE_INVALIDO · RECARGA_MINIMA · SALDO_MAXIMO · PULSERA_BLOQUEADA · ENTRADA_DESCONOCIDA · PAGO_RECHAZADO | UI web del monedero / CU-12 |

## Endpoint

`POST /recargas`

```json
{ "entradaId": "E-1", "importe": 20, "referencia": "WEB-123" }
```

| Caso | Código | Respuesta |
|---|---|---|
| CA-1 · recarga válida | 201 | `{ recargaId, entradaId, pulseraId, importe, saldo, estadoPulsera, pagoId, repetida: false }` |
| Misma `referencia` repetida | 200 | la misma recarga, con `repetida: true` |
| CA-3 · menos de 10 € | 400 | `{ "reason": "La recarga mínima es de 10 €" }` |
| Importe que no es un número positivo con dos decimales | 400 | `{ "reason": "El importe de la recarga no es válido" }` |
| Sin `entradaId` | 400 | `{ "reason": "Falta la entrada a la que se asocia la recarga" }` |
| Cuerpo que no es JSON | 400 | `{ "reason": "El cuerpo de la petición no es JSON válido" }` |
| Pago rechazado (CU-12) | 402 | `{ "reason": "El pago ha sido rechazado" }` |
| Entrada que no existe | 404 | `{ "reason": "No existe la entrada E-99" }` |
| CA-2 · se pasaría de 300 € | 409 | `{ "reason": "El saldo máximo de la pulsera es de 300 €: puedes recargar como máximo 10,00 €" }` |
| Pulsera bloqueada (RN-30) | 409 | `{ "reason": "La pulsera está bloqueada" }` |

## Particiones y valores límite

| Regla | Válida | Inválida | Valores que se prueban |
|---|---|---|---|
| Recarga mínima · RN-14 | 10 € o más | menos de 10 € | 9,99 € no · 10 € sí · 10,01 € sí · 3 € no (CA-3) |
| Saldo máximo · RN-14 | saldo + recarga ≤ 300 € | saldo + recarga > 300 € | con 290 €: 10 € sí · 10,01 € no · 20 € no (CA-2) · con 0 €: 300 € sí · 300,01 € no · con 295 €: 10 € no · con 300 €: nada |
| Estado de la pulsera | sin pulsera (pendiente) o activa | bloqueada | E-1 sin pulsera · E-2 activa · E-3 bloqueada |
| Entradas inválidas | — | importe de texto, `null`, negativo, 0, NaN, infinito, con 3 decimales; sin entrada; entrada inexistente; no JSON | 400 y 404, con su motivo |

## Clases y ficheros (SDD)

| Capa | Fichero | Del SDD |
|---|---|---|
| HTTP | `src/http/recargaRoutes.js` | 5.3 · api-aplicacion |
| Servicio | `src/services/RecargaService.js` (`recargar`; separado del `MonederoService` de la HU-15) | 2.1 · MonederoService · 2.4 |
| Dominio | `src/domain/Pulsera.js` (`comprobarRecarga`, `recargar`, `cobrar`, `vincular`), `src/domain/MovimientoSaldo.js` | 2.1 · Pulsera, MovimientoSaldo · 3.2 · RN-14 |
| Repositorio | `src/repositories/PulseraRepository.js` (`porEntrada`, `porChip`, `guardar`, `registrarMovimiento`, `buscarMovimiento`, `descontarSaldo`) | 2.4 · IPulseraRepository · 3.1 · PULSERA, MOVIMIENTO_SALDO |
| Puerto falso | `src/services/PasarelaPagoEnMemoria.js` (de la HU-03) | 2.4 · IPasarelaPago · ADR-02 |
| Datos | `entradas` y `pulseras` en `data/preloaded.json` | 3.1 |

`Pulsera` es una clase compartida con un solo dueño (HU-14). La HU-15 cobra con `Pulsera.cobrar` a través de `PulseraRepository.descontarSaldo(pulseraId, importe, movimientoId)`, el contrato del SDD 2.4.

## Pruebas

- `test/unit/HU-14-recargar-saldo.test.js`: 42 pruebas en los seis bloques del tutorial.
- `test/http/HU-14-recargar-saldo.test.js`: 16 pruebas HTTP, con el código y el cuerpo de cada caso.
