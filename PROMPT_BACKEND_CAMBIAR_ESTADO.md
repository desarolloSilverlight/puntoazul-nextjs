# Prompt Backend: Cambiar estado de un formulario (Reportes > Estado)

## Contexto
En **Reportes → Estado** (Línea Base y Literal B) la tabla tiene una columna **Acción** con un botón **Editar**. Al pulsarlo se abre un modal donde el administrador elige a qué estado pasar el formulario de esa empresa para el año consultado.

Estados permitidos (valor exacto que envía el front):

| Estado | Significado |
|---|---|
| `Guardado` | El formulario se va guardando pero aún no lo ve el personal de Punto Azul. |
| `Pendiente` | Pendiente de revisión por el personal de Punto Azul. |
| `Rechazado` | Devuelto por algún motivo que se especifica en el correo. |
| `Aprobado` | Pendiente de cargar la carta firmada de aprobación. |
| `Finalizado` | Terminó el proceso de reporte. |

El front solo ofrece 2 opciones según el estado actual: Finalizado → Aprobado o Rechazado; Rechazado → Aprobado o Finalizado; Aprobado → Rechazado o Finalizado; Guardado/Pendiente → Aprobado o Rechazado. El back puede aceptar cualquiera de los 5 valores o restringir a estas transiciones.

## Endpoints a crear

- `POST /informacion-f/cambiarEstado` → Línea Base
- `POST /informacion-b/cambiarEstado` → Literal B

Body (JSON), enviado con `credentials: "include"` (sesión por cookie):

```json
{ "nit": "900123456", "ano": 2025, "estado": "Aprobado" }
```

## Qué debe hacer
1. Validar sesión y perfil (solo perfiles administradores; 401/403 si no).
2. Validar que `estado` sea uno de los 5 valores (sin distinguir mayúsculas) y que `ano` sea un número válido → 400 si no.
3. Ubicar el formulario por **NIT + año** en el mismo origen de datos que usa `reporteEstado` (tabla actual; si el registro solo está en histórico, actualizar donde corresponda para que `reporteEstado` refleje el cambio).
4. Actualizar el estado y guardar la fecha/usuario del cambio si existe auditoría.
5. Responder 404 si no existe formulario para ese NIT y año.

## Puntos a definir por el back
- **Carta firmada:** si se pasa a `Finalizado` sin carta cargada, ¿se permite? (Hoy `Finalizado` solo se alcanza al subir la carta; ver `FLUJO_CARTA_FIRMADA.md`.) El front no valida esto; si debe bloquearse, responder 400 con `message` claro.
- **Salir de `Finalizado`:** decidir si se conserva o se borra la carta (`urlDoc`).
- **Correos:** este endpoint **no debería enviar correos** automáticamente (al menos que se defina lo contrario), ya que es un ajuste administrativo.

## Respuestas
- `200`: `{ "message": "Estado actualizado", "estado": "Aprobado" }`
- `400`: `{ "message": "Estado no válido" }`
- `401/403`: sin sesión o sin permiso
- `404`: `{ "message": "No existe formulario para el NIT y año indicados" }`

El front muestra `message` en un alert si la respuesta no es 200, y si es 200 actualiza la fila en la tabla sin reconsultar.
