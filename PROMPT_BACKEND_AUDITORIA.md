# Prompt Backend: Reporte de Auditoría (Reportes > Auditoría)

## Contexto
En **Reportes** se agregó la opción **Auditoría** en el selector "Seleccione Reporte", tanto para **Literal B** como para **Línea Base**. El usuario elige el año y el front muestra una tabla con los registros de auditoría de ese año.

Las tablas ya existen en la base de datos; **solo falta el endpoint de consulta**:

| Literal | Endpoint | Tabla |
|---|---|---|
| Literal B | `POST /informacion-b/reporteAuditoria` | `auditoriaB` |
| Línea Base | `POST /informacion-f/reporteAuditoria` | `auditoriaF` |

## Request
Enviado con el mismo estilo que `reporteEstado`:

```json
{ "literal": "literal_b", "reporte": "auditoria", "ano": 2024 }
```
(`literal` es `literal_b` o `linea_base`; lo que importa es `ano`, que llega como número.)

## Qué debe hacer
1. Consultar la tabla de auditoría correspondiente (`auditoriaB` o `auditoriaF`) filtrando por el **año** recibido (usar el campo de año/fecha que tenga la tabla).
2. **Devolver todos los campos** de la tabla, sin transformar ni quitar columnas (por ahora). Más adelante se definirá cuáles se ocultan.
3. Ordenar de más reciente a más antiguo (por fecha/id).
4. Devolver `[]` si no hay registros para ese año (no un error).

## Respuesta
Un arreglo de objetos, o `{ "data": [...] }` (el front acepta ambos):

```json
[
  { "idAuditoria": 1, "nit": "860002693", "campo": "estado", "valorAnterior": "Pendiente", "valorNuevo": "Aprobado", "usuario": "admin", "fecha": "2024-05-01T10:00:00.000Z" }
]
```
(Los nombres de columnas son los reales de la tabla; el front arma las columnas dinámicamente a partir de las llaves del primer registro y siguientes, así que no hay que avisarle nada cuando cambien.)

- `400`: año inválido.
- `401/403`: sin permiso (la información de auditoría debe ser solo para perfiles administradores).

## Notas
- Si la tabla es grande, paginar en el servidor es opcional por ahora; el front pagina y busca en memoria.
- Las fechas conviene enviarlas en ISO o ya formateadas; el front las muestra tal cual.
