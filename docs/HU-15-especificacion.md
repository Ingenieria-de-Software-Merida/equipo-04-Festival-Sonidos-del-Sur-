# HU-15 · Cobrar con la pulsera

Como personal de barra, quiero cobrar con la pulsera para atender rápido sin manejar efectivo.
La operación en línea corresponde al CU-13, tabla 37 del SRS del equipo 04.

| Criterio | Condición | Resultado |
|---|---|---|
| CA1 | Saldo 10 €, pedido 6 € | 201 en 2 s o menos, ticket, saldo 4 € y stock actualizado |
| CA2 | Saldo 4 €, pedido 6 € | 409 SALDO_INSUFICIENTE, «Saldo insuficiente: 4,00 €» |
| CA3 | Pulsera general en barra VIP | 403 VIP_REQUERIDA, «Barra exclusiva VIP» |

## Contrato en línea

`POST /barras/:barraId/cobros` recibe un objeto JSON con `pulseraChipId` y `lineasPedido`.
Cada línea contiene `productoId` y `unidades` enteras positivas. Los identificadores son cadenas.
El catálogo de cada barra fija el precio. Se agrupan las líneas repetidas antes de comprobar existencias.
La respuesta 201 incluye `ticketId`, `saldoRestante` en euros y `stock` con las unidades restantes por producto.
Los rechazos incluyen `code` y `reason`. Un pedido inválido devuelve 400, una referencia desconocida 404,
una restricción de acceso o edad 403 y los conflictos de saldo, estado o stock 409.

## Correspondencia con el SDD

- §2.3 y §2.4. MonederoService.cobrarEnBarra coordina el pedido, PoliticaAlcohol y el puerto IPulseraRepository.descontarSaldo. El cargo consume saldo previamente recargado. No genera un segundo cargo de tarjeta ni envía avisos.
- §3.1 y §3.2. RN-14 impide saldos negativos. RN-22 exige stock suficiente en esa barra. Los importes se calculan en céntimos. La sección de escritura es síncrona en un único proceso en memoria. El movimiento se identifica por el ticket. Repetir un POST crea una operación nueva.
- §4.1. RN-24 reserva la barra VIP a pulseras VIP. RN-28 bloquea el alcohol a menores de 18 y registra el intento. Los rechazos conservan saldo y stock.
- §5.3. Express expone la operación HTTP. Las pruebas usan Supertest, sin arrancar el servidor de producción.

## Alcance e integración

Se usa un adaptador en memoria con registros de pulsera y entradas de demostración independientes de HU-14.
Para compartir las recargas hay que conectar ambas historias al mismo repositorio con el contrato de §2.4.
Los datos se reinician al arrancar. La sincronización sin conexión de CU-11 queda fuera de esta historia.
El umbral de CA1 se comprueba por petición en las pruebas, sin simular carga real del festival.
