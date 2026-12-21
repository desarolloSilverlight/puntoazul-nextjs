# Prompt Backend: Registro Formatos (Línea Base)

## Contexto
En **Reportes → Línea Base → Estado** hay una columna **Registro Formatos** (PDF por vinculado) y un botón **Generar ZIP Formatos** (PDF de todos). El front arma los PDF y el ZIP; el back solo entrega **todo lo registrado**.

## Endpoint
`POST /informacion-f/reporteFormatos`

```json
{ "ano": 2024, "idInformacionF": 123 }
```
- `ano`: año reportado (el mismo de `reporteEstado`).
- `idInformacionF`: opcional. Si llega, solo ese vinculado; si no, todos los del año.

El front lo llama sin cookie de sesión, igual que los demás endpoints nuevos.

## Respuesta `200`
```json
{
  "data": [
    {
      "idInformacionF": 123,
      "informacion": { },
      "primarios": [ ],
      "secundarios": [ ],
      "plasticos": [ ],
      "retornables": [ ],
      "distribucionGeografica": [ ]
    }
  ]
}
```
- `idInformacionF` debe ser **el mismo valor que devuelve `reporteEstado`**: con él se cruza cada fila.
- Cada campo usa **exactamente el formato de los endpoints actuales**: `getInformacion`, `getEmpaquesPrimarios`, `getEmpaquesSecundarios`, `getEmpaquesPlasticos`, `getEnvasesRetornables` y `getDistribucionGeografica` (mismos nombres de columnas, los JSON en texto pueden ir como vienen).
- Si una sección no tiene datos: arreglo vacío.

## Lo más importante: los Finalizados
Hoy, para un `idInformacionF` en estado **Finalizado** (año 2024), `getInformacion` responde **500** y los `getEmpaques…` devuelven `[]`, mientras que en Aprobado sí devuelven datos. El detalle parece haber pasado al **histórico**. Este endpoint debe leer de la tabla actual **y del histórico** (sin duplicar; la actual tiene prioridad), igual que `reporteEstado`. De paso conviene revisar ese 500.

## Errores
- `400` año inválido.
- `{ "data": [] }` si no hay registros (no es error).

## Notas
- Son unos 240 vinculados por año: resolver con consultas por lote (`IN (...)`), no una consulta por vinculado.
- Devuelve datos de contacto y de producto de todas las empresas: conviene definir qué protección tendrá.
- No requiere cambios de base de datos (salvo que el histórico no guarde el detalle; en ese caso avisar).
