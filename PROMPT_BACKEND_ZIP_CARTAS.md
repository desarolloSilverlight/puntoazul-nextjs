# Backend: descargar en ZIP las cartas firmadas de empresas finalizadas

Necesito dos endpoints nuevos, uno por literal. Tienen la misma lógica y solo cambia el módulo. El front los llama desde **Reportes → (Línea Base o Literal B) → Estado → Año**, con el botón **Generar ZIP**.

| Literal | Endpoint | Módulo / reporte de referencia |
|---|---|---|
| Línea Base | `POST /informacion-f/descargarCartasZip` | `POST /informacion-f/reporteEstado` |
| Literal B | `POST /informacion-b/descargarCartasZip` | `POST /informacion-b/reporteEstado` |

Se envía con `credentials: "include"` (cookie de sesión).

```json
{ "ano": 2025 }
```

Conviene una sola función compartida que reciba el módulo, para no duplicar código.

## Qué debe hacer

1. Buscar los formularios del módulo correspondiente, del año `ano`, en estado **Finalizado**. Usar la misma fuente de datos que su `reporteEstado` (tabla actual e histórico) para que coincida con lo que se ve en pantalla.
2. Dejar un solo registro por empresa (NIT). Si está en la tabla actual y en el histórico, tiene prioridad la actual.
3. Tomar la carta firmada de cada registro: el mismo archivo que hoy abre el botón **Ver Carta** (campo `urlDoc` de `reporteEstado`).
4. Armar un ZIP con esos PDF y devolverlo.
   - Nombre de cada archivo: `NIT_NombreEmpresa.pdf`, sin caracteres inválidos (`/ \ : * ? " < > |`).
5. Si una empresa finalizada no tiene carta o el archivo no existe, no fallar: omitirla y listarla en un `faltantes.txt` dentro del ZIP (NIT, nombre y motivo).

## Respuestas

| Caso | Estado | Contenido |
|---|---|---|
| Correcto | 200 | El ZIP en binario, `Content-Type: application/zip`, `Content-Disposition: attachment; filename="cartas_linea_base_2025.zip"` (o `cartas_literal_b_2025.zip`) |
| `ano` ausente o inválido | 400 | `{ "message": "..." }` |
| Sin sesión / sin permiso | 401 / 403 | `{ "message": "..." }` |
| No hay ninguna carta para ese año | 404 | `{ "message": "No hay cartas de empresas finalizadas para el año 2025" }` |

El front muestra al usuario el texto de `message`.

## A tener en cuenta

- Solo perfiles con acceso a Reportes de ese literal (Administrador, AdministradorF para Línea Base, AdministradorB para Literal B y los que correspondan). El ZIP contiene documentos de todas las empresas, así que validar la sesión y el perfil en el servidor.
- Pueden ser cientos de PDF: generar el ZIP en streaming (por ejemplo con `archiver`) y revisar el tiempo límite del servidor o del proxy.
- CORS igual que en el resto de la API, con credenciales permitidas.
