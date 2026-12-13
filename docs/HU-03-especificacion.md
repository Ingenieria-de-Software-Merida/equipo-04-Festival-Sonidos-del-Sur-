# HU-03 · Comprar varias entradas en una sola compra

| | |
|---|---|
| **Responsable** | Hugo Sastre Cuesta |
| **Caso de uso** | CU-03 · Comprar entradas (SRS v1.2, §4.4) |
| **Requisitos** | RF-03, RF-05 |
| **Reglas** | RN-02 · máximo 4 entradas por compra · RN-03 · menores de 12 años gratis · RN-05 · fase vigente y cupo · RN-06 · entradas nominales · RN-07 · un QR por entrada |
| **Diseño** | SDD 2.4 `CompraEntradasService.comprar` · SDD 3.2 reserva de cupo `cupo_restante >= n` · Secuencia 1 (CU-03) |

**Como** asistente, **quiero** comprar varias entradas en una sola compra, **para** ir al festival con mi grupo.

## Criterios de aceptación (SRS v1.2, tabla 25)

| # | Dado | Cuando | Entonces |
|---|---|---|---|
| CA-1 | estoy en mi turno de compra | elijo 4 entradas de sábado y pago con éxito | recibo 4 QR distintos por correo y el cupo baja en 4 |
| CA-2 | llevo 4 entradas en el carrito | intento añadir una quinta | no se permite y se muestra «Máximo 4 entradas por compra» |
| CA-3 | una entrada de menor de 12 años para el viernes | se completa una compra válida | se emite una entrada nominal gratuita con QR |

## Decisiones tomadas para el MVP

- **P-05 (cómputo de gratuitas):** las entradas gratuitas de menores **cuentan** para el máximo de 4, porque el límite es de entradas por operación (RN-02).
- **Edad (RN-03):** la edad cumplida el día de acceso del tipo de entrada. Quien cumple 12 justo ese día ya paga.
- **Cupo:** todas las entradas, también las gratuitas, consumen cupo, porque ocupan plaza.
- **Fuera del MVP:** la sala de espera (HU-04, se supone que ya es tu turno), el acompañante PMR (HU-28) y la reserva de 10 minutos (P-29).
- **Sin servicios reales:** el pago y el correo son implementaciones falsas de `IPasarelaPago` e `INotificador` (SDD 2.4).
- **Orden de la secuencia 1 (SDD 4.2):** se reserva el cupo, se cobra y, si el pago se rechaza, se libera el cupo y no se emite nada (CU-03 7a).

## Endpoint

`POST /compras`

```json
{
  "asistenteId": "A-1",
  "lineas": [{ "tipoEntradaId": "DIA-SAB", "cantidad": 2 }],
  "titulares": [
    { "nombre": "Lucía", "apellidos": "Pérez", "documento": "12345678Z", "fechaNacimiento": "1999-04-12" },
    { "nombre": "Mario", "apellidos": "Gil", "documento": "87654321X", "fechaNacimiento": "2000-11-02" }
  ]
}
```

| Caso | Código | Respuesta |
|---|---|---|
| CA-1 · compra válida | 201 | `{ compraId, importe, entradas: [{ id, titular, precio, gratuita, qr, … }] }` |
| CA-3 · menor de 12 años | 201 | la entrada con `gratuita: true` y `precio: 0` |
| CA-2 · más de 4 entradas | 400 | `{ "reason": "Máximo 4 entradas por compra" }` |
| Sin entradas o con cantidad 0 | 400 | `{ "reason": "La compra debe incluir al menos una entrada" }` |
| Faltan datos de algún titular | 400 | `{ "reason": "Cada entrada necesita los datos de su titular" }` |
| Cuerpo que no es JSON | 400 | `{ "reason": "El cuerpo de la petición no es JSON válido" }` |
| Pago rechazado (CU-03 7a) | 402 | `{ "reason": "El pago ha sido rechazado" }` |
| Tipo de entrada que no existe | 404 | `{ "reason": "No existe el tipo de entrada VIP-LUN" }` |
| No hay fase vigente | 409 | `{ "reason": "No hay ninguna fase de venta vigente para este tipo de entrada" }` |
| Cupo insuficiente | 409 | `{ "reason": "No quedan entradas suficientes en la fase vigente: quedan 3" }` |

## Particiones y valores límite

| Regla | Válida | Inválida | Valores que se prueban |
|---|---|---|---|
| Entradas por compra · RN-02 | de 1 a 4 | 0, o 5 o más | 0 no · 1 sí · 4 sí · 5 no · 3 + 2 en dos líneas no |
| Edad gratuita · RN-03 | menos de 12 el día de acceso | 12 o más | 11 años (cumple al día siguiente) gratis · 12 años (cumple ese día) paga |
| Cupo · RN-05 | cupo ≥ entradas | cupo < entradas | cupo 4 y 4 entradas sí · cupo 3 y 4 entradas no |
| Fase · RN-05 | fase vigente hoy | sin fase vigente | 15/3 dentro de la fase · fase que empieza el 1/4 |
| Entradas inválidas | — | tipo inexistente, faltan titulares, sin documento, no JSON | 404 y 400, con su motivo |

## Clases y ficheros (SDD)

| Capa | Fichero | Del SDD |
|---|---|---|
| HTTP | `src/http/compraRoutes.js` | 5.3 · api-aplicacion |
| Servicio | `src/services/CompraEntradasService.js` | 2.4 · `comprar()` |
| Dominio | `src/domain/Entrada.js`, `src/domain/FasePrecio.js` | 2.2 · Entrada, FasePrecio |
| Repositorio | `src/repositories/EntradaRepository.js` (`buscarFaseVigente`, `reservarCupo`, `liberarCupo`, `emitir`) | 2.4 · IEntradaRepository · 3.2 · reserva de cupo |
| Puertos falsos | `src/services/PasarelaPagoEnMemoria.js`, `src/services/NotificadorEnMemoria.js` | 2.4 · IPasarelaPago, INotificador |
| Datos | `tiposEntrada` y `asistentes` en `InMemoryRepository` | 3.1 · TIPO_ENTRADA, ASISTENTE |
