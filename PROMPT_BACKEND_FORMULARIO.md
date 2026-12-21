# Prompt Backend: Reporte "Registro Formulario XLSX" (Reportes)

> **Actualización:** el Excel ahora solo lleva los datos de registro ("Información sobre el vinculado" en Línea Base, "Información sobre el Afiliado" en Literal B). Basta con devolver `{ "formularios": [...] }`, una fila por vinculado/afiliado. **Los arreglos de detalle (primarios, secundarios, plásticos, productos, etc.) ya no se usan** y se pueden quitar de la respuesta para que sea más liviana. Las secciones de abajo sobre el detalle quedan sin efecto.

## Contexto
En **Reportes** se agregó la opción **Formulario** (Línea Base y Literal B). El usuario elige el **año reportado**, pulsa Buscar y el front descarga un Excel con **todo lo digitado en los formularios de ese año**. El front arma el Excel; el backend solo debe devolver los datos.

| Literal | Endpoint nuevo |
|---|---|
| Línea Base | `POST /informacion-f/reporteFormulario` |
| Literal B | `POST /informacion-b/reporteFormulario` |

## Request
```json
{ "literal": "linea_base", "reporte": "formulario", "ano": 2024 }
```
`ano` llega como número = **año reportado** (`anioReportado` en Línea Base, `anoReporte` en Literal B).

## Qué debe devolver
Todos los formularios de ese año, **una fila por formulario** (un Vinculado/Asociado = una fila), con los datos del vinculado/asociado y lo que digitó. Incluir formularios de la tabla actual **y del histórico** (los Finalizados), sin duplicar por `nit` + año (la tabla actual tiene prioridad), igual que en `reporteEstado`.

### Línea Base
```json
{
  "formularios": [ { ...una fila por formulario: datos del vinculado + datos del formulario (nombre, nit, dirección, ciudad, país, correoFacturacion, personaContacto, teléfono, celular, cargo, correoElectronico, fechaDiligenciamiento, anioReportado, empresasRepresentadas, reporte, estado)... } ],
  "primarios":   [ { "nit": "...", "nombre": "...", ...todas las columnas de cada empaque primario... } ],
  "secundarios": [ { "nit": "...", "nombre": "...", ...todas las columnas... } ],
  "plasticos":   [ { "nit": "...", "nombre": "...", ...todas las columnas... } ],
  "retornables": [ { "nit": "...", "nombre": "...", ...todas las columnas... } ],
  "distribucion": [ { "nit": "...", "nombre": "...", ... } ],
  "distribucionGeografica": [ { "nit": "...", "nombre": "...", ... } ]
}
```
Cada arreglo corresponde a lo que hoy devuelven `getEmpaquesPrimarios`, `getEmpaquesSecundarios`, `getEmpaquesPlasticos`, `getEnvasesRetornables`, `getDistribucion` y `getDistribucionGeografica`, pero de **todos** los formularios del año a la vez.

### Literal B
```json
{
  "formularios": [ { ...una fila por formulario: nombre, nit, dirección, ciudad, teléfono, representante, telefonoRe, contactoRe, cargo, correoRe, ano, anoReporte, titulares, origen, correoFacturacion, tipoAsociado, observacion, estado... } ],
  "productos": [ { "nit": "...", "nombre": "...", ...todas las columnas de productoB (razonSocial=Titular de registro, marca, nombreGenerico, numeroRegistros, codigoEstandarDatos, pesos, fabricacion, totales)... } ]
}
```

## Reglas importantes
1. **Cada fila de detalle debe llevar `nit` y `nombre`** (razón social) del formulario al que pertenece: así, en el Excel, se sabe de quién es cada fila sin ver ids.
2. Devolver **todas las columnas** tal cual existen (el front arma encabezados y hojas dinámicamente; no hay que avisarle si cambian). Los ids internos (`idInformacionF`, `idUsuario`, `idEmpaque…`, etc.) pueden ir; el front los oculta.
3. Los campos que hoy se guardan como JSON en texto (p. ej. `liquidos`, `otros`, `construccion` de plásticos) pueden ir como vienen; el front los convierte a texto legible. Mejor aún si llegan ya como objeto.
4. Si no hay formularios para el año: `{ "formularios": [] }` (no un error).
5. `400` si el año es inválido. `401/403` si el perfil no es administrador (F o B según el módulo, o Administrador/Superadministrador).
6. No requiere cambios de base de datos.

## Resultado en el front
Excel `Formulario_Linea_Base_{año}.xlsx` / `Formulario_Literal_B_{año}.xlsx`: hoja **Formulario** con una fila por vinculado/asociado y una hoja adicional por cada arreglo de detalle.
