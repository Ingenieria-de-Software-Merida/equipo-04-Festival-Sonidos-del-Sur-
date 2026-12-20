# HU-12 · Alerta de aforo al 90 %

| | |
|---|---|
| **Responsable** | Illia Bilyi |
| **Caso de uso** | CU-10 · Control de aforo (SRS v1.2) |
| **Requisitos** | RF asociados al aforo del recinto |
| **Reglas** | RN-12 · aforo máximo 15.000 · RN-13 · alerta al 90 % = 13.500 y al 100 % |
| **Diseño** | SDD 2.2 `Aforo` · SDD 2.4 `AforoService.registrarEntrada` · SDD 5.3 `POST /aforo/entradas` |

**Como** organizador, **quiero** recibir una alerta al 90 % del aforo, **para** tomar medidas antes de llenarse.

## Criterios de aceptación

| # | Dado | Cuando | Entonces |
|---|---|---|---|
| CA-1 | hay 13.499 personas dentro | entra una persona más | los organizadores reciben «Aforo al 90 %: 13.500» |
| CA-2 | hay 15.000 personas dentro | se lee una pulsera en entrada | el lector muestra «Aforo completo, espere» y no la admite |

## Decisiones tomadas para el MVP

- El conteo es un único estado de ocupación del recinto (sin puertas ni zonas).
- La alerta del 90 % se dispara **solo** al cruzar 13.500 (no en cada entrada posterior).
- El rechazo al 100 % no modifica la ocupación ni notifica.
- El aviso usa `NotificadorEnMemoria` con plantilla `alertaAforo` (sin correo real).
- Fuera del MVP: reentradas VIP (HU-11), sincronización de terminales (HU-13).

## Endpoint

`POST /aforo/entradas`

```json
{ "pulseraId": "P-1" }
```

| Caso | Código | Respuesta |
|---|---|---|
| CA-1 · llega a 13.500 | 201 | `{ admitido: true, ocupacion: 13500, alerta: "Aforo al 90 %: 13.500", … }` |
| Entrada válida sin umbral | 201 | `{ admitido: true, ocupacion: N, alerta: null, … }` |
| CA-2 · aforo completo | 409 | `{ "reason": "Aforo completo, espere" }` |
| Sin `pulseraId` | 400 | `{ "reason": "La petición necesita el identificador de la pulsera" }` |
| Cuerpo que no es JSON | 400 | `{ "reason": "El cuerpo de la petición no es JSON válido" }` |
| Pulsera inexistente | 404 | `{ "reason": "No existe la pulsera P-X" }` |

## Particiones y valores límite

| Regla | Válida | Inválida | Valores que se prueban |
|---|---|---|---|
| Alerta 90 % · RN-13 | ocupación pasa a 13.500 | 13.499 o 13.501 tras la entrada | 13.498→13.499 sin alerta · 13.499→13.500 con alerta · 13.500→13.501 sin alerta |
| Capacidad · RN-12 | ocupación &lt; 15.000 | ocupación = 15.000 | 14.999 sí · 15.000 no |
| Pulsera | id existente | ausente o desconocida | 400 / 404 |

## Clases y ficheros (SDD)

| Capa | Fichero | Del SDD |
|---|---|---|
| HTTP | `src/http/aforoRoutes.js` | 5.3 · api-aplicacion |
| Servicio | `src/services/AforoService.js` | 2.4 · `registrarEntrada()` |
| Dominio | `src/domain/Aforo.js` | 2.2 · Aforo |
| Repositorio | `src/repositories/AforoRepository.js` | 2.4 · IAforoRepository |
| Puerto falso | `src/services/NotificadorEnMemoria.js` | 2.4 · INotificador (`alertaAforo`) |
| Datos | `aforo`, `pulserasAforo`, `organizadores` en `data/preloaded.json` | 3.1 |
