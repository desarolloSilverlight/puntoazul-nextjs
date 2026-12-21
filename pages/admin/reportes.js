import React, { useState, useEffect } from "react";
import Admin from "layouts/Admin.js";
import { API_BASE_URL } from "../../utils/config";
import ConsolidadoF from "components/Reports/ConsolidadoF";
import ConsolidadoB from "components/Reports/ConsolidadoB";
import { Bar, Pie, Line, Doughnut } from 'react-chartjs-2';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import html2canvas from 'html2canvas';
import ExcelJS from 'exceljs';
import { pedirFormatos, pedirFormatoConEndpointsActuales, crearFormatoPdf, nombreArchivoFormato } from "../../utils/formatoLineaBase";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  Filler
} from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, Title, Tooltip, Legend, ArcElement, Filler);

export default function Reportes() {
  const [literal, setLiteral] = useState("");
  const [reporte, setReporte] = useState("");
  const [cliente, setCliente] = useState("");
  const [ano, setAno] = useState(""); // Nuevo estado para año
  const [generandoFormulario, setGenerandoFormulario] = useState(false); // Ventana "Generando Excel"
  const [perfilUsuario, setPerfilUsuario] = useState(""); // Perfil actual del usuario
  const [clientes, setClientes] = useState([]);
  const [anosDisponibles, setAnosDisponibles] = useState([]); // Nuevo estado para años
  const [tablaDatos, setTablaDatos] = useState([]);
  const [datosReporte, setDatosReporte] = useState(null); // Para almacenar respuesta del backend
  // Consolidado states
  const [consolidadoF, setConsolidadoF] = useState(null); // { resumenBase, resumenPlasticos }
  const [consolidadoB, setConsolidadoB] = useState(null); // { filas, total }
  const [cargandoConsolidado, setCargandoConsolidado] = useState(false);
  // Año con el que se hizo la última búsqueda (el selector puede cambiar sin volver a buscar)
  const [anoConsultado, setAnoConsultado] = useState("");
  const [generandoZip, setGenerandoZip] = useState(false);
  // Registro Formatos (Línea Base): id que se está descargando y avance del ZIP
  const [descargandoFormato, setDescargandoFormato] = useState(null);
  const [avanceFormatos, setAvanceFormatos] = useState("");
  // Modal para cambiar el estado de un formulario
  const [empresaEditar, setEmpresaEditar] = useState(null);
  const [nuevoEstado, setNuevoEstado] = useState("");
  const [guardandoEstado, setGuardandoEstado] = useState(false);
  
  // Estados para paginación y búsqueda de la tabla
  const [paginaActual, setPaginaActual] = useState(1);
  const [filasPorPagina, setFilasPorPagina] = useState(10);
  const [busquedaTabla, setBusquedaTabla] = useState("");
  
  // Estados para el reporte de rangos
  const [datosRangos, setDatosRangos] = useState(null);
  const [cargandoRangos, setCargandoRangos] = useState(false);
  // Estados para el reporte de facturación
  const [datosFacturacion, setDatosFacturacion] = useState(null);
  const [cargandoFacturacion, setCargandoFacturacion] = useState(false);

  // Helper: formato moneda COP
  const formatCOP = (val, options = {}) => {
    const n = Number(val);
    const safe = isNaN(n) ? 0 : n;
    return safe.toLocaleString('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
      ...options
    });
  };

  // useEffect para cargar datos de rangos cuando sea necesario
  useEffect(() => {
    const cargarDatosRangos = async () => {
      if (datosReporte && literal === "linea_base" && reporte === "rangos" && ano) {
        setCargandoRangos(true);
        const datos = await procesarDatosRangosToneladas();
        setDatosRangos(datos);
        setCargandoRangos(false);
      } else {
        setDatosRangos(null);
      }
    };

    cargarDatosRangos();
  }, [datosReporte, literal, reporte, ano]);

  // useEffect para cargar datos de facturación cuando sea necesario
  useEffect(() => {
    const cargarFacturacion = async () => {
      if (!datosReporte || !ano || reporte !== 'facturacion') {
        setDatosFacturacion(null);
        return;
      }
      setCargandoFacturacion(true);
      try {
        if (literal === 'linea_base') {
          const datos = await procesarFacturacionLineaBase();
          setDatosFacturacion(datos);
        } else if (literal === 'literal_b') {
          const datos = await procesarFacturacionLiteralB();
          setDatosFacturacion(datos);
        } else {
          setDatosFacturacion(null);
        }
      } catch (e) {
        console.error('Error al procesar facturación:', e);
        setDatosFacturacion(null);
      } finally {
        setCargandoFacturacion(false);
      }
    };
    cargarFacturacion();
  }, [datosReporte, literal, reporte, ano]);

  // Maneja el cambio del selector de Literal y carga los clientes
  const handleLiteralChange = async (e) => {
    const value = e.target.value;
    setLiteral(value);
    setCliente(""); // Limpiar selección de cliente al cambiar literal
    setReporte(""); // Limpiar selección de reporte
    setAno(""); // Limpiar selección de año
    setTablaDatos([]); // Limpiar tabla si cambia literal
    setDatosReporte(null); // Limpiar datos de reporte
    setAnosDisponibles([]); // Limpiar años disponibles

    if (!value) {
      setClientes([]);
      return;
    }

    const perfil = value === "linea_base" ? "Vinculado" : "Asociado";
    try {
      const response = await fetch(
        `${API_BASE_URL}/users/perfilUser?nombrePerfil=${perfil}`
      );
      if (response.ok) {
        const data = await response.json();
        setClientes(data);
      } else {
        setClientes([]);
      }
    } catch {
      setClientes([]);
    }
  };

  // Maneja el cambio del selector de Reporte y carga los años disponibles
  const handleReporteChange = async (e) => {
    const value = e.target.value;
    setReporte(value);
    setAno(""); // Limpiar selección de año
    setTablaDatos([]); // Limpiar tabla
    setDatosReporte(null); // Limpiar datos de reporte
  setConsolidadoF(null);
  setConsolidadoB(null);

    // Si es toneladas, rangos, facturacion o consolidado de línea base, limpiar cliente ya que no se usa
  if (literal === "linea_base" && (value === "toneladas" || value === "rangos" || value === "facturacion" || value === "consolidado")) {
      setCliente(""); // Limpiar cliente para reportes globales
    }

  // Si es grupo, peso, facturacion o consolidado de literal B, limpiar cliente ya que no se usa
  if (literal === "literal_b" && (value === "grupo" || value === "variacion_grupo" || value === "facturacion" || value === "consolidado")) {
      setCliente(""); // Limpiar cliente para grupo, peso, facturacion y consolidado
    }

    // Cargar años disponibles para reportes que los requieren
  if ((literal === "linea_base" && (value === "toneladas" || value === "rangos" || value === "facturacion" || value === "consolidado" || value === "estado" || value === "auditoria" || value === "formulario")) ||
    (literal === "literal_b" && (value === "grupo" || value === "variacion_grupo" || value === "facturacion" || value === "consolidado" || value === "estado" || value === "auditoria" || value === "formulario"))) {
      try {
        const endpoint = literal === "linea_base" 
          ? `${API_BASE_URL}/informacion-f/getAnosReporte`
          : `${API_BASE_URL}/informacion-b/getAnosReporte`;
          
        const response = await fetch(endpoint);
        if (response.ok) {
          const data = await response.json();
          setAnosDisponibles(data.data || data);
        } else {
          console.error("Error al obtener años:", response.statusText);
          setAnosDisponibles([]);
        }
      } catch (error) {
        console.error("Error al cargar años:", error);
        setAnosDisponibles([]);
      }
    } else {
      setAnosDisponibles([]);
    }
  };

  // Al cargar la página, leer el perfil y fijar el literal según administradorf/administradorb
  useEffect(() => {
    try {
      const p = (localStorage.getItem("perfil") || "").toLowerCase();
      setPerfilUsuario(p);
  if (p.includes("administradorf")) {
        // Fijar Línea Base y disparar carga asociada
        handleLiteralChange({ target: { value: "linea_base" } });
  } else if (p.includes("administradorb")) {
        // Fijar Literal B y disparar carga asociada
        handleLiteralChange({ target: { value: "literal_b" } });
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Efecto de refuerzo: si ya conocemos el perfil y el literal no coincide, ajustarlo
  useEffect(() => {
    if (!perfilUsuario) return;
    const p = perfilUsuario.toLowerCase();
    if (p.includes('administradorf') && literal !== 'linea_base') {
      handleLiteralChange({ target: { value: 'linea_base' } });
    }
    if (p.includes('administradorb') && literal !== 'literal_b') {
      handleLiteralChange({ target: { value: 'literal_b' } });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perfilUsuario]);

  // Estados posibles de un formulario
  const ESTADOS_FORMULARIO = [
    { valor: "Guardado", descripcion: "Su formulario se va guardando pero aún no lo puede ver el personal de Punto Azul." },
    { valor: "Pendiente", descripcion: "Está pendiente de revisión por el personal de Punto Azul." },
    { valor: "Rechazado", descripcion: "Su formulario ha sido devuelto por algún motivo que se especifica en el correo." },
    { valor: "Aprobado", descripcion: "Su formulario ya está pendiente por cargar la carta firmada de aprobación." },
    { valor: "Finalizado", descripcion: "Ha terminado el proceso de reporte." },
  ];

  // Opciones según el estado actual: Finalizado → Aprobado/Rechazado,
  // Rechazado → Aprobado/Finalizado, Aprobado → Rechazado/Finalizado.
  // Cualquier otro estado (Guardado, Pendiente) → Aprobado/Rechazado.
  const opcionesEstado = (estadoActual) => {
    const actual = String(estadoActual || "").toLowerCase();
    let valores = ["Aprobado", "Rechazado"];
    if (actual.includes("rechazado")) valores = ["Aprobado", "Finalizado"];
    else if (actual.includes("aprobado")) valores = ["Rechazado", "Finalizado"];
    return ESTADOS_FORMULARIO.filter((e) => valores.includes(e.valor));
  };

  const abrirEditarEstado = (empresa) => {
    setNuevoEstado("");
    setEmpresaEditar(empresa);
  };

  const cerrarEditarEstado = () => {
    if (guardandoEstado) return;
    setEmpresaEditar(null);
    setNuevoEstado("");
  };

  // Cambia el estado del formulario (Línea Base o Literal B) del año consultado
  const guardarNuevoEstado = async () => {
    if (!empresaEditar || !nuevoEstado) return;
    setGuardandoEstado(true);
    try {
      const modulo = literal === "linea_base" ? "informacion-f" : "informacion-b";
      const response = await fetch(`${API_BASE_URL}/${modulo}/cambiarEstado`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nit: empresaEditar.nit,
          ano: parseInt(anoConsultado || ano, 10),
          estado: nuevoEstado,
        }),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => null);
        throw new Error(error?.message || `Error ${response.status}`);
      }

      // Refleja el cambio en la tabla sin volver a consultar
      setDatosReporte((prev) =>
        Array.isArray(prev)
          ? prev.map((e) => (e.nit === empresaEditar.nit ? { ...e, estado: nuevoEstado } : e))
          : prev
      );
      setEmpresaEditar(null);
      setNuevoEstado("");
    } catch (error) {
      console.error("Error al cambiar el estado:", error);
      alert("No se pudo cambiar el estado: " + error.message);
    } finally {
      setGuardandoEstado(false);
    }
  };

  // PDF con todo lo registrado por un vinculado (Línea Base)
  const descargarFormato = async (empresa) => {
    setDescargandoFormato(empresa.idInformacionF);
    try {
      let detalle;
      try {
        const lista = await pedirFormatos(anoConsultado, empresa.idInformacionF);
        detalle = lista.find((d) => String(d.idInformacionF) === String(empresa.idInformacionF));
        if (!detalle) throw new Error("No hay información registrada para este vinculado.");
      } catch (error) {
        if (error.status !== 404) throw error;
        detalle = await pedirFormatoConEndpointsActuales(empresa.idInformacionF);
      }
      const doc = await crearFormatoPdf(empresa, detalle, anoConsultado);
      doc.save(nombreArchivoFormato(empresa, anoConsultado));
    } catch (error) {
      console.error("Error al generar el formato:", error);
      alert("No se pudo generar el PDF: " + error.message);
    } finally {
      setDescargandoFormato(null);
    }
  };

  // ZIP con el PDF de cada vinculado de la consulta
  const generarZipFormatos = async () => {
    setAvanceFormatos("Consultando...");
    try {
      const detalles = await pedirFormatos(anoConsultado);
      const porId = new Map(detalles.map((d) => [String(d.idInformacionF), d]));
      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();
      const faltantes = [];
      for (let i = 0; i < datosReporte.length; i++) {
        const empresa = datosReporte[i];
        setAvanceFormatos(`${i + 1} de ${datosReporte.length}`);
        const detalle = porId.get(String(empresa.idInformacionF));
        if (!detalle) {
          faltantes.push(`${empresa.nit || "sin NIT"} - ${empresa.nombre || "sin nombre"}`);
          continue;
        }
        const doc = await crearFormatoPdf(empresa, detalle, anoConsultado);
        zip.file(nombreArchivoFormato(empresa, anoConsultado), doc.output("arraybuffer"));
        await new Promise((r) => setTimeout(r, 0)); // no congelar la pantalla
      }
      if (faltantes.length === datosReporte.length) throw new Error("El servidor no devolvió información de ningún vinculado.");
      if (faltantes.length) zip.file("faltantes.txt", "Vinculados sin información registrada:\n" + faltantes.join("\n"));
      saveAs(await zip.generateAsync({ type: "blob", compression: "DEFLATE" }), `formatos_linea_base_${anoConsultado}.zip`);
    } catch (error) {
      console.error("Error al generar el ZIP de formatos:", error);
      alert(
        "No se pudo generar el ZIP de formatos: " +
        (error.status === 404 ? "el back aún no tiene el endpoint reporteFormatos." : error.message)
      );
    } finally {
      setAvanceFormatos("");
    }
  };

  // Descarga un ZIP con las cartas de las empresas en estado Finalizado del año consultado
  const generarZipCartas = async () => {
    setGenerandoZip(true);
    try {
      const modulo = literal === "linea_base" ? "informacion-f" : "informacion-b";
      const response = await fetch(`${API_BASE_URL}/${modulo}/descargarCartasZip`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ano: parseInt(anoConsultado, 10) }),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => null);
        throw new Error(error?.message || `Error ${response.status}`);
      }

      const url = URL.createObjectURL(await response.blob());
      const enlace = document.createElement("a");
      enlace.href = url;
      enlace.download = `cartas_${literal}_${anoConsultado}.zip`;
      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      console.error("Error al generar el ZIP:", error);
      alert("No se pudo generar el ZIP: " + error.message);
    } finally {
      setGenerandoZip(false);
    }
  };

  // ---------- Reporte "Formulario": Excel con los datos de registro del vinculado / afiliado ----------
  // Excel rechaza caracteres de control y textos de más de 32.767 caracteres: por eso mostraba "Hemos encontrado un problema"
  const limpiarTextoExcel = (t) => String(t)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/g, '')
    .replace(/(^|[^\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '$1')
    .slice(0, 32000);
  const valorFormulario = (v) => {
    const r = valorFormularioBruto(v);
    if (typeof r === 'number') return Number.isFinite(r) ? r : '';
    return limpiarTextoExcel(r);
  };
  const valorFormularioBruto = (v) => {
    if (v === null || v === undefined) return '';
    if (typeof v === 'number') return v;
    if (typeof v === 'boolean') return v ? 'Sí' : 'No';
    if (typeof v === 'object') return detalleLegible(v);
    if (esFechaISO(v)) {
      const fecha = new Date(v);
      if (!isNaN(fecha)) return fecha.toLocaleDateString('es-CO');
    }
    const t = String(v);
    if (/^\s*[\[{]/.test(t)) return detalleLegible(t);
    return t;
  };
  // [Encabezado, ...nombres posibles del campo (en minúscula y sin guiones bajos)]
  const CAMPOS_REGISTRO_LINEA_BASE = [
    ['Nombre o razón social', 'nombre'],
    ['NIT', 'nit'],
    ['Dirección', 'direccion'],
    ['Ciudad', 'ciudad'],
    ['País', 'pais'],
    ['Correo de facturación', 'correofacturacion'],
    ['Persona de contacto', 'personacontacto'],
    ['Teléfono', 'telefono'],
    ['Celular', 'celular'],
    ['Cargo', 'cargo'],
    ['Correo electrónico', 'correoelectronico'],
    ['Fecha de diligenciamiento', 'fechadiligenciamiento'],
    ['Año reportado', 'anioreportado', 'anoreportado'],
    ['Empresas representadas', 'empresasrepresentadas', 'empresas'],
    ['Tipo de reporte', 'tiporeporte', 'reporte'],
  ];
  const CAMPOS_REGISTRO_LITERAL_B = [
    ['Nombre o razón social', 'nombre'],
    ['NIT', 'nit'],
    ['Dirección', 'direccion'],
    ['Ciudad', 'ciudad'],
    ['Teléfono', 'telefono'],
    ['Representante legal', 'representante'],
    ['Teléfono representante', 'telefonore'],
    ['Persona de contacto', 'contactore'],
    ['Cargo', 'cargore', 'cargo'],
    ['Correo', 'correore'],
    ['Año de diligenciamiento', 'ano'],
    ['Año de reporte', 'anoreporte', 'anioreportado'],
    ['Titulares representados', 'titulares'],
    ['Origen', 'origen'],
    ['Correo de facturación', 'correofacturacion'],
    ['Tipo de asociado', 'tipoasociado'],
  ];

  const descargarFormulario = async () => {
    setGenerandoFormulario(true);
    await new Promise((r) => setTimeout(r, 60)); // deja pintar la ventana antes del trabajo pesado
    try {
      const esF = literal === 'linea_base';
      const modulo = esF ? 'informacion-f' : 'informacion-b';
      const response = await fetch(`${API_BASE_URL}/${modulo}/reporteFormulario`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ literal, reporte: 'formulario', ano: parseInt(ano, 10) }),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => null);
        throw new Error(error?.message || `Error ${response.status}`);
      }
      const crudo = await response.json();
      let datos = crudo && crudo.data !== undefined ? crudo.data : crudo;
      if (Array.isArray(datos)) datos = { formularios: datos };

      const llaves = Object.keys(datos || {}).filter((k) => Array.isArray(datos[k]));
      const llavePrincipal = llaves.find((k) => ['formularios', 'formulario'].includes(k)) || llaves[0];
      if (!llavePrincipal || datos[llavePrincipal].length === 0) {
        alert(`No hay formularios registrados para el año ${ano}.`);
        return;
      }
      // Si el backend devuelve la tabla de usuarios en vez de los formularios, avisar en lugar de generar un Excel sin sentido
      const muestra = datos[llavePrincipal][0] || {};
      if ('password' in muestra || ('perfil' in muestra && 'idUsuario' in muestra && !('anioReportado' in muestra) && !('anoReporte' in muestra))) {
        alert('El servidor respondió con la lista de usuarios y no con los datos de los formularios. El endpoint reporteFormulario debe devolver lo digitado en el formulario del año (revisa PROMPT_BACKEND_FORMULARIO.md).');
        return;
      }
      // Una sola hoja: solo los datos de registro del vinculado / afiliado, en el orden del formulario.
      // Cada campo acepta los nombres en camelCase o con guion bajo (correoFacturacion / correo_facturacion).
      const columnas = esF ? CAMPOS_REGISTRO_LINEA_BASE : CAMPOS_REGISTRO_LITERAL_B;
      const normalizar = (k) => String(k).replace(/_/g, '').toLowerCase();
      const filas = datos[llavePrincipal].map((fila) => {
        const porClave = {};
        Object.keys(fila || {}).forEach((k) => { porClave[normalizar(k)] = fila[k]; });
        return columnas.map(([, ...claves]) => {
          const clave = claves.find((c) => porClave[c] !== undefined && porClave[c] !== null && porClave[c] !== '');
          return clave ? valorFormulario(porClave[clave]) : '';
        });
      });

      const wb = new ExcelJS.Workbook();
      const borde = { style: 'thin', color: { argb: 'FFD0D7DE' } };
      const bordes = { top: borde, left: borde, bottom: borde, right: borde };
      const ws = wb.addWorksheet(esF ? 'Información del vinculado' : 'Información del afiliado', { views: [{ state: 'frozen', ySplit: 1 }] });

      const cab = ws.addRow(columnas.map(([etiqueta]) => etiqueta));
      cab.height = 32;
      cab.eachCell((cell) => {
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0A3A52' } };
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
        cell.border = bordes;
      });

      filas.forEach((fila, i) => {
        const row = ws.addRow(fila);
        row.eachCell({ includeEmpty: true }, (cell) => {
          cell.alignment = { vertical: 'top', wrapText: true };
          cell.border = bordes;
          if (i % 2 === 1) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F7FB' } };
        });
      });

      columnas.forEach(([etiqueta, ...claves], i) => {
        let max = etiqueta.length;
        filas.forEach((fila) => {
          String(fila[i]).split('\n').forEach((l) => { if (l.length > max) max = l.length; });
        });
        ws.getColumn(i + 1).width = Math.max(12, Math.min(max + 3, 50));
        // NIT y teléfonos como texto para que Excel no los convierta en número
        if (claves.some((c) => /nit|telefono|celular/.test(c))) ws.getColumn(i + 1).numFmt = '@';
      });
      ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columnas.length } };

      const nombreArchivo = `Informe_Registro_Formulario_${esF ? 'Linea_Base' : 'Literal_B'}_${ano}.xlsx`;
      const buffer = await wb.xlsx.writeBuffer();
      saveAs(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), nombreArchivo);
      setAnoConsultado(ano);
    } catch (error) {
      console.error('Error generando el reporte de formulario:', error);
      alert('No se pudo generar el reporte de formulario: ' + error.message);
    } finally {
      setGenerandoFormulario(false);
    }
  };

  // Evento del botón Buscar
  const handleBuscar = async () => {
    // Validar campos requeridos según el tipo de reporte
    if (!literal || !reporte) {
      alert("Por favor selecciona Literal y Reporte");
      return;
    }
    
    // Validar año para reportes que lo requieren
  if (((literal === "linea_base" && (reporte === "toneladas" || reporte === "rangos" || reporte === "facturacion" || reporte === "consolidado" || reporte === "estado" || reporte === "auditoria" || reporte === "formulario")) ||
     (literal === "literal_b" && (reporte === "grupo" || reporte === "variacion_grupo" || reporte === "facturacion" || reporte === "consolidado" || reporte === "estado" || reporte === "auditoria" || reporte === "formulario"))) && !ano) {
      alert("Por favor selecciona el Año para este reporte");
      return;
    }

    // Formulario: no muestra tabla, descarga directamente el Excel con lo digitado en el año
    if (reporte === "formulario") {
      await descargarFormulario();
      return;
    }

    try {
        // Preparar datos para enviar
        const datosEnvio = {
          literal,
          reporte: (reporte === "rangos" || (literal === 'linea_base' && reporte === 'facturacion')) ? "toneladas" : reporte, // Para rangos y facturación LB, solicitar toneladas
        };

        // Determinar endpoint según el literal
        let endpoint;
        // Rama especial: Consolidado
        if (reporte === 'consolidado') {
          if (literal === 'linea_base') {
            setCargandoConsolidado(true);
            try {
              // Validar que se haya seleccionado un año
              if (!ano || ano === '') {
                alert('Por favor seleccione un año para generar el consolidado de Línea Base.');
                setConsolidadoF(null);
                setCargandoConsolidado(false);
                return;
              }
              
              const añoReporte = parseInt(ano);
              
              // Llamar al endpoint consolidado-raw con año
              const response = await fetch(`${API_BASE_URL}/informacion-f/consolidado-raw?ano=${añoReporte}`, {
                credentials: 'include'
              });

              if (!response.ok) {
                throw new Error(`Error ${response.status}: No se pudo obtener datos consolidados`);
              }

              const result = await response.json();
              const datosRaw = result.success && Array.isArray(result.data) ? result.data : [];

              if (datosRaw.length === 0) {
                alert(`No hay formularios para el año ${añoReporte}.`);
                setConsolidadoF(null);
                setCargandoConsolidado(false);
                return;
              }

              // Pasar datos crudos al componente con año
              setConsolidadoF({ datosRaw, año: añoReporte });

            } catch (e) {
              console.error('Error construyendo consolidado F:', e);
              alert(`No se pudo construir el consolidado de Línea Base: ${e.message}`);
              setConsolidadoF(null);
            } finally {
              setCargandoConsolidado(false);
            }
            return; // Evitar continuar con fetch estándar
          } else if (literal === 'literal_b') {
            setCargandoConsolidado(true);
            try {
              // Validar que se haya seleccionado un año
              if (!ano || ano === '') {
                alert('Por favor seleccione un año para generar el consolidado de Literal B.');
                setConsolidadoB(null);
                setCargandoConsolidado(false);
                return;
              }
              
              const añoReporte = parseInt(ano);
              
              // Obtener datos del histórico para el año seleccionado
              const response = await fetch(`${API_BASE_URL}/informacion-b/getConsolidadoHistorico/${añoReporte}`, {
                credentials: 'include'
              });
              
              if (!response.ok) {
                throw new Error(`Error al obtener consolidado histórico: ${response.status}`);
              }
              
              const datosHistoricos = await response.json();
              
              if (!Array.isArray(datosHistoricos) || datosHistoricos.length === 0) {
                alert(`No se encontraron datos históricos para el año ${añoReporte}`);
                setConsolidadoB(null);
                setCargandoConsolidado(false);
                return;
              }
              
              // Procesar los datos históricos
              const totalInit = {
                pesoEmpaqueComercialRX: 0, pesoTotalComercialRX: 0,
                pesoEmpaqueComercialOTC: 0, pesoTotalComercialOTC: 0,
                pesoEmpaqueInstitucional: 0, pesoTotalInstitucional: 0,
                pesoEmpaqueIntrahospitalario: 0, pesoTotalIntrahospitalario: 0,
                pesoEmpaqueMuestrasMedicas: 0, pesoTotalMuestrasMedicas: 0,
                totalPesoEmpaques: 0, totalPesoProducto: 0, totalFormula: 0
              };
              
              const filas = [];
              let total = { ...totalInit };
              
              datosHistoricos.forEach(hist => {
                const resumen = {
                  pesoEmpaqueComercialRX: Number(hist.pesoEmpaqueComercialRX) || 0,
                  pesoTotalComercialRX: Number(hist.pesoTotalComercialRX) || 0,
                  pesoEmpaqueComercialOTC: Number(hist.pesoEmpaqueComercialOTC) || 0,
                  pesoTotalComercialOTC: Number(hist.pesoTotalComercialOTC) || 0,
                  pesoEmpaqueInstitucional: Number(hist.pesoEmpaqueInstitucional) || 0,
                  pesoTotalInstitucional: Number(hist.pesoTotalInstitucional) || 0,
                  pesoEmpaqueIntrahospitalario: Number(hist.pesoEmpaqueIntrahospitalario) || 0,
                  pesoTotalIntrahospitalario: Number(hist.pesoTotalIntrahospitalario) || 0,
                  pesoEmpaqueMuestrasMedicas: Number(hist.pesoEmpaqueMuestrasMedicas) || 0,
                  pesoTotalMuestrasMedicas: Number(hist.pesoTotalMuestrasMedicas) || 0,
                  totalPesoEmpaques: Number(hist.totalPesoEmpaques) || 0,
                  totalPesoProducto: Number(hist.totalPesoProducto) || 0,
                  totalFormula: Number(hist.totalPesoFacturacion) || 0
                };
                
                const fila = {
                  nombre: hist.nombre || 'Cliente',
                  nit: hist.nit || '-',
                  origen: hist.origen || '-',
                  grupo: hist.grupo || 'Sin grupo',
                  anoReporte: hist.anoReporte || añoReporte,
                  resumen,
                  // Datos históricos de años anteriores
                  historicoYear1: hist.historicoYear1 || null,
                  historicoYear2: hist.historicoYear2 || null
                };
                
                filas.push(fila);
                
                // Acumular al total
                Object.keys(totalInit).forEach(k => { 
                  total[k] += Number(resumen[k] || 0); 
                });
              });
              
              setConsolidadoB({ filas, total, año: añoReporte });
            } catch (e) {
              console.error('Error construyendo consolidado B desde histórico:', e);
              alert('No se pudo construir el consolidado de Literal B. ' + e.message);
              setConsolidadoB(null);
            } finally {
              setCargandoConsolidado(false);
            }
            return; // Evitar continuar
          }
        }
        if (literal === "linea_base") {
          // Para estado, usar endpoint específico
          if (reporte === "auditoria") {
            // Auditoría Línea Base: consulta la tabla auditoriaF del año
            endpoint = `${API_BASE_URL}/informacion-f/reporteAuditoria`;
            datosEnvio.ano = parseInt(ano);
          } else if (reporte === "estado") {
            endpoint = `${API_BASE_URL}/informacion-f/reporteEstado`;
            datosEnvio.cliente = cliente || null;
            datosEnvio.ano = parseInt(ano);
          } else {
            endpoint = `${API_BASE_URL}/informacion-f/reportes`;
            
            // Para toneladas, rangos y facturación, no enviar cliente (todos los clientes)
            if (reporte === "toneladas" || reporte === "rangos" || reporte === "facturacion") {
              datosEnvio.cliente = null; // Explícitamente null para todos los clientes
              datosEnvio.ano = parseInt(ano);
            } else {
              // Para otros reportes, usar el cliente seleccionado
              datosEnvio.cliente = cliente || null;
            }
          }
        } else if (literal === "literal_b") {
          // Para variación de grupo, comparar dos años
          if (reporte === "variacion_grupo") {
            try {
              const yearActual = parseInt(ano);
              const yearPrevio = yearActual - 1;
              const endpointLB = `${API_BASE_URL}/informacion-b/reporteGrupoPeso`;
              const bodyActual = JSON.stringify({ literal: 'literal_b', reporte: 'grupo', cliente: null, ano: yearActual });
              const bodyPrevio = JSON.stringify({ literal: 'literal_b', reporte: 'grupo', cliente: null, ano: yearPrevio });

              const [resPrev, resAct] = await Promise.all([
                fetch(endpointLB, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: bodyPrevio }),
                fetch(endpointLB, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: bodyActual })
              ]);

              const datosPrev = resPrev.ok ? await resPrev.json() : [];
              const datosAct = resAct.ok ? await resAct.json() : [];
              const extractEmpresas = (resp) => {
                if (!resp) return [];
                if (Array.isArray(resp)) return resp;
                if (Array.isArray(resp.data)) return resp.data;
                if (Array.isArray(resp.empresas)) return resp.empresas;
                if (Array.isArray(resp.result)) return resp.result;
                return [];
              };
              const arrPrev = extractEmpresas(datosPrev);
              const arrAct = extractEmpresas(datosAct);

              // Obtener orden de grupos desde parámetros
              const params = await obtenerParametroFacturacionB();
              // Normalizador de grupo: maneja "Grupo 2"/"grupo 2"/"2.0" -> "2"
              const normGrupo = (g) => {
                const s = (g ?? '').toString().trim();
                if (!s) return '';
                const lower = s.toLowerCase();
                let cleaned = lower.replace(/^grupo\s*/i, '').replace(',', '.');
                let n = Number(cleaned);
                if (!isNaN(n)) return String(parseInt(n, 10));
                const m = s.match(/\d+/);
                if (m) return m[0];
                return s; // fallback texto
              };
              const displayGrupo = (key) => {
                const k = (key ?? '').toString();
                return /^\d+$/.test(k) ? `Grupo ${k}` : (k || 'Sin grupo');
              };
              // Consolidar grupos desde parámetros y respuestas
              const setG = new Set([
                ...params.map(p => normGrupo(p.grupo)),
                ...arrPrev.map(e => normGrupo(e.grupo)),
                ...arrAct.map(e => normGrupo(e.grupo))
              ].filter(Boolean));
              let gruposOrden = Array.from(setG);
              // Ordenar numéricamente si son números puros; si no, por string
              gruposOrden.sort((a, b) => {
                const an = /^\d+$/.test(a) ? parseInt(a, 10) : NaN;
                const bn = /^\d+$/.test(b) ? parseInt(b, 10) : NaN;
                if (!isNaN(an) && !isNaN(bn)) return an - bn;
                if (!isNaN(an)) return -1;
                if (!isNaN(bn)) return 1;
                return a.localeCompare(b, 'es');
              });
              const rank = new Map(gruposOrden.map((g,i)=> [g, i]));

              // Mapear por NIT para comparar
              const keyOf = (e) => (e.nit || e.NIT || e.identificacion || e.usuario_nit || e.documento || e.id || '').toString();
              const mapPrev = new Map(arrPrev.map(e => [keyOf(e), normGrupo(e.grupo)]));
              const mapAct = new Map(arrAct.map(e => [keyOf(e), normGrupo(e.grupo)]));

              const rows = gruposOrden.map(g => {
                const gStr = g; // ya normalizado
                const idx = rank.get(gStr) ?? 0;
                // Año previo y actual: conteo en ese grupo
                const ano1 = arrPrev.filter(e => normGrupo(e.grupo) === gStr).length;
                const ano2 = arrAct.filter(e => normGrupo(e.grupo) === gStr).length;
                // Movimientos: considerar solo empresas que estaban en g en el año previo
                let mantienen = 0, suben = 0, bajan = 0;
                for (const [nit, gPrev] of mapPrev.entries()) {
                  if ((gPrev ?? '') !== gStr) continue;
                  const gAct = mapAct.get(nit);
                  if (!gAct) continue; // sin dato en año actual
                  const iPrev = rank.get((gPrev ?? '')) ?? 0;
                  const iAct = rank.get((gAct ?? ''));
                  if (iAct === undefined) continue;
                  if (iAct === iPrev) mantienen++;
                  else if (iAct > iPrev) suben++;
                  else if (iAct < iPrev) bajan++;
                }
                return { grupo: displayGrupo(gStr), ano1, ano2, seMantienen: mantienen, suben, bajan };
              });

              setDatosReporte(rows);
              setTablaDatos(rows);
              setPaginaActual(1);
              setBusquedaTabla('');
              return; // Evitar continuar al fetch estándar
            } catch (e) {
              console.error('Error obteniendo variación de grupo:', e);
              alert('No se pudo calcular la variación de grupo.');
              return;
            }
          }
          // Para grupo y facturacion, usar endpoint específico
          if (reporte === "grupo" || reporte === "facturacion") {
            endpoint = `${API_BASE_URL}/informacion-b/reporteGrupoPeso`;
            datosEnvio.cliente = null; // Todos los clientes
            datosEnvio.ano = parseInt(ano);
          } else if (reporte === "auditoria") {
            // Auditoría Literal B: consulta la tabla auditoriaB del año
            endpoint = `${API_BASE_URL}/informacion-b/reporteAuditoria`;
            datosEnvio.ano = parseInt(ano);
          } else if (reporte === "estado") {
            endpoint = `${API_BASE_URL}/informacion-b/reporteEstado`;
            datosEnvio.cliente = cliente || null;
            datosEnvio.ano = parseInt(ano);
          }
        }


      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(datosEnvio),
      });

      if (response.ok) {
        const data = await response.json();
        
        
        // Verificar si los datos vienen en una propiedad específica
        let datosParaTabla = data;
        if (data && data.data && Array.isArray(data.data)) {
          datosParaTabla = data.data;
        } else if (data && data.empresas && Array.isArray(data.empresas)) {
          datosParaTabla = data.empresas;
        } else if (data && data.result && Array.isArray(data.result)) {
          datosParaTabla = data.result;
        } else if (Array.isArray(data)) {
          datosParaTabla = data;
        }
        
        
        // FILTRAR DUPLICADOS en reporte de estado
        // Cuando un formulario se finaliza, puede estar tanto en tabla actual como en histórico
        // Filtrar por NIT único para evitar duplicados
        if (reporte === 'estado' && Array.isArray(datosParaTabla)) {
          const longitudOriginal = datosParaTabla.length;
          const registrosUnicos = new Map();
          datosParaTabla.forEach(registro => {
            const key = `${registro.nit}_${registro.anoReporte || ano}`;
            // Si ya existe, mantener el que tenga idInformacionB o idInformacionF (tabla actual tiene prioridad)
            if (!registrosUnicos.has(key)) {
              registrosUnicos.set(key, registro);
            } else {
              const existente = registrosUnicos.get(key);
              // Priorizar el que tenga id de tabla actual (sin prefijo "hist")
              const idActual = registro.idInformacionB || registro.idInformacionF;
              const idExistente = existente.idInformacionB || existente.idInformacionF;
              if (idActual && !String(idActual).includes('hist')) {
                registrosUnicos.set(key, registro);
              }
            }
          });
          datosParaTabla = Array.from(registrosUnicos.values());
        }
        
        setDatosReporte(datosParaTabla);
        setTablaDatos(datosParaTabla);
        setAnoConsultado(ano);
        
        // Debug temporal: mostrar valores únicos de grupo para reportes de grupo
        if (literal === "literal_b" && reporte === "grupo" && Array.isArray(datosParaTabla)) {
          const gruposUnicos = [...new Set(datosParaTabla.map(empresa => {
            const grupo = empresa.grupo;
            return grupo;
          }))];
        }
        
        // Reset pagination when new data arrives
        setPaginaActual(1);
        setBusquedaTabla("");
      } else {
        console.error("Error en la respuesta:", response.status, response.statusText);
        const detalle = await response.json().catch(() => null);
        alert(
          "Error al obtener los datos del reporte" +
          ` (${response.status}${detalle?.message ? ": " + (Array.isArray(detalle.message) ? detalle.message.join(", ") : detalle.message) : ""})`
        );
      }
    } catch (error) {
      console.error("Error al realizar la consulta:", error);
      alert("Error de conexión al obtener el reporte");
    }
  };

  // Genera 10 datos de ejemplo para la tabla
  const generarDatosEjemplo = () => {
    return Array.from({ length: 10 }).map((_, i) => ({
      id: i + 1,
      campo1: `Dato ${i + 1} - ${literal}`,
      campo2: `Reporte: ${reporte}`,
      campo3: `Cliente: ${cliente}`,
    }));
  };

  // Procesa los datos de toneladas para comparación
  const procesarDatosToneladas = () => {
    if (!datosReporte || !Array.isArray(datosReporte) || datosReporte.length === 0) {
      return null;
    }

    // Debug: Ver estructura de datos
    
    // Helper para convertir gramos * unidades a toneladas
    const toTon = (gramos, unidades) => {
      const g = Number(gramos || 0);
      const u = Number(unidades || 0);
      return (g * u) / 1000000;
    };

    // Función para calcular el total de toneladas (primarios + secundarios + plásticos)
    const calcularTotalToneladas = (anoData) => {
      let total = 0;
      
      // Sumar primarios
      if (anoData.primarios && Array.isArray(anoData.primarios)) {
        anoData.primarios.forEach((p) => {
          const tons = toTon(p.gramos, p.unidades);
          total += tons;
        });
      }
      
      // Sumar secundarios
      if (anoData.secundarios && Array.isArray(anoData.secundarios)) {
        anoData.secundarios.forEach((s) => {
          const tons = toTon(s.gramos, s.unidades);
          total += tons;
        });
      }
      
      // Sumar plásticos (todos los tipos: líquidos, otros, construcción)
      if (anoData.plasticos && Array.isArray(anoData.plasticos)) {
        anoData.plasticos.forEach((p) => {
          const tons = toTon(p.gramos, p.unidades);
          total += tons;
        });
      }
      
      return total;
    };

    const empresasComparacion = [];
    
    // Determinar años a mostrar: solo el año seleccionado y el año anterior (si existe)
    const anoSeleccionado = parseInt(ano);
    const anoAnterior = anoSeleccionado - 1;
    
    // Verificar si el año anterior existe en los datos
    const todosAnosDisponibles = [...anosDisponibles].sort((a, b) => a - b);
    const tieneAnoAnterior = todosAnosDisponibles.includes(anoAnterior);
    
    // Solo incluir el año anterior si existe en los datos
    const anosDisponiblesOrdenados = tieneAnoAnterior 
      ? [anoAnterior, anoSeleccionado] 
      : [anoSeleccionado];
    
    
    datosReporte.forEach((empresa, index) => {
      const datosEmpresa = {
        nombre: empresa.nombre || 'N/A',
        nit: empresa.nit || 'N/A',
        ciudad: empresa.ciudad || 'N/A',
        toneladas: {}
      };


      // Procesar toneladas para cada año
      anosDisponiblesOrdenados.forEach(year => {
        const yearStr = year.toString();
        
        if (empresa.anos && empresa.anos[yearStr]) {
          
          // Si ya viene toneladas_reportadas calculado (típicamente del histórico), usarlo
          if (empresa.anos[yearStr].toneladas_reportadas !== undefined && 
              empresa.anos[yearStr].toneladas_reportadas !== null) {
            let valor = empresa.anos[yearStr].toneladas_reportadas;
            if (typeof valor === 'string') {
              valor = valor.replace(',', '.').trim();
            }
            const numeroConvertido = parseFloat(valor);
            datosEmpresa.toneladas[yearStr] = isNaN(numeroConvertido) ? 0 : numeroConvertido;
          } 
          // Si no viene toneladas_reportadas, calcular desde arrays (año actual)
          else if (empresa.anos[yearStr].primarios || empresa.anos[yearStr].secundarios || empresa.anos[yearStr].plasticos) {
            const totalCalculado = calcularTotalToneladas(empresa.anos[yearStr]);
            datosEmpresa.toneladas[yearStr] = totalCalculado;
          }
          // No hay datos
          else {
            datosEmpresa.toneladas[yearStr] = 0;
          }
        } else {
          datosEmpresa.toneladas[yearStr] = 0;
        }
      });

      empresasComparacion.push(datosEmpresa);
    });

    return { empresasComparacion, anosDisponiblesOrdenados };
  };

  // Calcula el cambio porcentual entre años
  const calcularCambioPorcentual = (valorAnterior, valorActual) => {
    if (valorAnterior === 0) {
      return valorActual > 0 ? 100 : 0;
    }
    return ((valorActual - valorAnterior) / valorAnterior) * 100;
  };

  // Formatear números con precisión dinámica (elimina ceros innecesarios)
  const formatearNumero = (n) => {
    const num = Number(n || 0);
    // Mostrar hasta 8 decimales pero eliminar ceros innecesarios al final
    return num.toFixed(8).replace(/\.?0+$/, '') || '0';
  };

  // Filtrar y paginar datos de la tabla
  const filtrarYPaginarDatos = (empresasComparacion) => {
    // Filtrar por búsqueda
    const datosFiltrados = empresasComparacion.filter(empresa =>
      empresa.nombre.toLowerCase().includes(busquedaTabla.toLowerCase()) ||
      empresa.nit.includes(busquedaTabla) ||
      (empresa.grupo && empresa.grupo.toLowerCase().includes(busquedaTabla.toLowerCase()))
    );

    // Calcular paginación
    const totalPaginas = Math.ceil(datosFiltrados.length / filasPorPagina);
    const indiceInicio = (paginaActual - 1) * filasPorPagina;
    const indiceFin = indiceInicio + filasPorPagina;
    const datosPaginados = datosFiltrados.slice(indiceInicio, indiceFin);

    return {
      datos: datosPaginados,
      totalResultados: datosFiltrados.length,
      totalPaginas: totalPaginas
    };
  };

  // Filtrar y paginar datos de estado (incluye correo en la búsqueda)
  const filtrarYPaginarDatosEstado = (empresas) => {
    // Filtrar por búsqueda
    const datosFiltrados = empresas.filter(empresa =>
      empresa.nombre?.toLowerCase().includes(busquedaTabla.toLowerCase()) ||
      empresa.nit?.includes(busquedaTabla) ||
      (empresa.correo_facturacion || empresa.correoFacturacion || '')?.toLowerCase().includes(busquedaTabla.toLowerCase()) ||
      empresa.estado?.toLowerCase().includes(busquedaTabla.toLowerCase())
    );

    // Calcular paginación
    const totalPaginas = Math.ceil(datosFiltrados.length / filasPorPagina);
    const indiceInicio = (paginaActual - 1) * filasPorPagina;
    const indiceFin = indiceInicio + filasPorPagina;
    const datosPaginados = datosFiltrados.slice(indiceInicio, indiceFin);

    return {
      datos: datosPaginados,
      totalResultados: datosFiltrados.length,
      totalPaginas: totalPaginas
    };
  };

  // Auditoría: columnas dinámicas (todas las que devuelva el backend)
  // Columnas técnicas que el usuario no necesita ver
  const COLUMNAS_AUDITORIA_OCULTAS = ['idauditoria', 'idinformacionf', 'idinformacionb', 'idusuariovinculado', 'origen', 'idusuarioactor', 'perfilactor', 'cartanombreoriginal', 'cartahashsha256', 'cartatoneladastotal', 'cartaresumen', 'cartavigente'];
  const columnasAuditoria = (filas) => {
    const cols = [];
    (filas || []).forEach((f) => Object.keys(f || {}).forEach((k) => {
      if (!cols.includes(k) && !COLUMNAS_AUDITORIA_OCULTAS.includes(String(k).toLowerCase().replace(/[^a-z0-9]/g, ''))) cols.push(k);
    }));
    return cols;
  };

  const ETIQUETAS_COLUMNA = {
    detalle: 'Detalle', fecha: 'Fecha', accion: 'Acción', nit: 'NIT', usuario: 'Usuario', nombre: 'Nombre',
    nombreactor: 'Realizado por', actor: 'Realizado por', tabla: 'Sección', campo: 'Campo',
    valoranterior: 'Valor anterior', valornuevo: 'Valor nuevo', ip: 'Dirección IP', ano: 'Año',
  };
  const humanizar = (txt) => {
    const t = String(txt).replace(/_/g, ' ').replace(/([a-z0-9])([A-Z])/g, '$1 $2').trim().toLowerCase();
    return t.charAt(0).toUpperCase() + t.slice(1);
  };
  const etiquetaColumnaAuditoria = (c) => ETIQUETAS_COLUMNA[String(c).toLowerCase()] || humanizar(c);

  const ETIQUETAS_SECCION = {
    empaquesPlasticos: 'Empaques plásticos', empaquesPrimarios: 'Empaques primarios',
    empaquesSecundarios: 'Empaques secundarios', retornables: 'Envases retornables',
    distribucion: 'Distribución', distribucionGeografica: 'Distribución geográfica', formulario: 'Formulario',
  };
  const ETIQUETAS_CAMPO = {
    nit: 'NIT', pais: 'País', cargo: 'Cargo', ciudad: 'Ciudad', estado: 'Estado', nombre: 'Nombre o razón social',
    celular: 'Celular', empresas: 'Empresas', telefono: 'Teléfono', direccion: 'Dirección',
    tipo_reporte: 'Tipo de reporte', ano_reportado: 'Año reportado', persona_contacto: 'Persona de contacto',
    correo_electronico: 'Correo electrónico', correo_facturacion: 'Correo de facturación',
    fecha_diligenciamiento: 'Fecha de diligenciamiento', motivo: 'Motivo', observacion: 'Observación',
  };
  // Campos internos que no aportan a quien lee la auditoría
  const CAMPOS_FORMULARIO_OCULTOS = ['idusuario', 'idinformacionf', 'idinformacionb', 'urldoc', 'huella'];
  const plural = (n, uno, varios) => `${n} ${Number(n) === 1 ? uno : varios}`;
  const textoSimple = (v) => {
    if (v === null || v === undefined || v === '') return 'sin dato';
    if (v === true) return 'sí';
    if (v === false) return 'no';
    return String(v);
  };

  // Convierte el "detalle" (JSON) de la auditoría en frases que entienda cualquier persona
  const detalleLegible = (valor) => {
    let d = valor;
    if (typeof d === 'string') {
      try { d = JSON.parse(d); } catch (e) { return d; }
    }
    if (d === null || typeof d !== 'object') return textoSimple(d);
    if (d.detalle && typeof d.detalle === 'object' && Object.keys(d).length <= 2) {
      const { detalle, ...resto } = d;
      d = { ...detalle, ...resto };
    }
    const lineas = [];
    Object.entries(d).forEach(([clave, info]) => {
      const nombre = ETIQUETAS_SECCION[clave] || humanizar(clave);
      if (info === null || typeof info !== 'object') {
        lineas.push(`${nombre}: ${textoSimple(info)}`);
        return;
      }
      if ('filas_antes' in info || 'filas_despues' in info) {
        const antes = Number(info.filas_antes) || 0;
        const despues = Number(info.filas_despues) || 0;
        let frase;
        if (antes === despues) frase = `tenía ${plural(antes, 'registro', 'registros')} y se mantiene`;
        else if (despues > antes) frase = `pasó de ${plural(antes, 'registro', 'registros')} a ${despues} (se agregaron ${despues - antes})`;
        else frase = `pasó de ${plural(antes, 'registro', 'registros')} a ${despues} (se eliminaron ${antes - despues})`;
        frase += info.contenido_modificado ? '; se modificó su contenido' : '; sin cambios en su contenido';
        lineas.push(`${nombre}: ${frase}`);
      } else if ('filas' in info) {
        const n = Number(info.filas) || 0;
        lineas.push(`${nombre}: ${n === 0 ? 'sin registros' : plural(n, 'registro', 'registros')}`);
      } else if (clave === 'formulario' || Object.keys(info).length > 0) {
        lineas.push(`${nombre}:`);
        Object.entries(info).forEach(([k, v]) => {
          if (CAMPOS_FORMULARIO_OCULTOS.includes(k.toLowerCase())) return;
          const etiqueta = ETIQUETAS_CAMPO[k] || humanizar(k);
          if (v && typeof v === 'object' && ('antes' in v || 'despues' in v)) {
            lineas.push(`  • ${etiqueta}: de "${textoSimple(v.antes)}" a "${textoSimple(v.despues)}"`);
          } else if (v && typeof v === 'object') {
            lineas.push(`  • ${etiqueta}: ${JSON.stringify(v)}`);
          } else if (v !== null && v !== undefined && v !== '') {
            lineas.push(`  • ${etiqueta}: ${textoSimple(v)}`);
          }
        });
      }
    });
    return lineas.join('\n');
  };

  const esFechaISO = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v);
  // Texto final de una celda de auditoría
  const valorAuditoria = (columna, v) => {
    if (v === null || v === undefined || v === '') return '';
    if (String(columna).toLowerCase() === 'detalle') return detalleLegible(v);
    if (esFechaISO(v)) {
      const fecha = new Date(v);
      if (!isNaN(fecha)) return fecha.toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' });
    }
    if (typeof v === 'object') return detalleLegible(v);
    return String(v);
  };
  const valorCelda = (v) => {
    if (v === null || v === undefined || v === '') return '';
    if (typeof v === 'object') return JSON.stringify(v);
    return String(v);
  };
  // Ancho de cada columna según lo que contiene: lo corto no se aplasta y lo largo tiene espacio para leerse
  const anchoColumnaAuditoria = (columna, filas) => {
    let max = 0;
    (filas || []).forEach((fila) => {
      const texto = valorAuditoria(columna, (fila || {})[columna]);
      texto.split('\n').forEach((l) => { if (l.length > max) max = l.length; });
    });
    const titulo = etiquetaColumnaAuditoria(columna).length;
    if (String(columna).toLowerCase() === 'detalle' || max > 100) return 460;
    if (max > 50) return 320;
    if (max > 24) return 220;
    return Math.max(120, Math.min(titulo, 24) * 9 + 40);
  };
  const filtrarYPaginarAuditoria = (filas) => {
    const q = busquedaTabla.toLowerCase();
    const filtradas = q
      ? filas.filter((fila) => columnasAuditoria(filas).some((c) => valorAuditoria(c, (fila || {})[c]).toLowerCase().includes(q)))
      : filas;
    const inicio = (paginaActual - 1) * filasPorPagina;
    return {
      datos: filtradas.slice(inicio, inicio + filasPorPagina),
      totalResultados: filtradas.length,
      totalPaginas: Math.ceil(filtradas.length / filasPorPagina),
    };
  };

  // Función para exportar reporte a Excel
  const exportarAExcel = async () => {
    // Validación especial para consolidado
    if (reporte === 'consolidado' && literal === 'linea_base') {
      if (!consolidadoF || !consolidadoF.datosRaw || consolidadoF.datosRaw.length === 0) {
        alert("No hay datos de consolidado para exportar");
        return;
      }
    } else if (reporte === 'consolidado' && literal === 'literal_b') {
      if (!consolidadoB || !consolidadoB.filas || consolidadoB.filas.length === 0) {
        alert("No hay datos de consolidado para exportar");
        return;
      }
    } else {
      // Validación para otros reportes
      if (!datosReporte || !Array.isArray(datosReporte) || datosReporte.length === 0) {
        alert("No hay datos para exportar");
        return;
      }
    }

    try {
      // Mostrar mensaje de procesamiento
      const processingAlert = "Generando archivo Excel con gráficas, por favor espere...";

      // Crear un nuevo libro de trabajo con ExcelJS
      const workbook = new ExcelJS.Workbook();
      workbook.creator = 'Sistema Punto Azul';
      workbook.created = new Date();
      
      // Determinar el nombre del archivo
      const tipoLiteral = literal === 'linea_base' ? 'Linea_Base' : 'Literal_B';
      const nombreArchivo = `Reporte_${tipoLiteral}_${reporte}_${new Date().toISOString().split('T')[0]}.xlsx`;

      // Preparar datos según el tipo de reporte
      let datosParaExcel = [];
      let encabezados = [];

  if (reporte === 'toneladas' && literal === 'linea_base') {
        // Reporte de toneladas - comparación por años
        const datosProcesados = procesarDatosToneladas();
        if (datosProcesados) {
          const { empresasComparacion, anosDisponiblesOrdenados } = datosProcesados;
          
          encabezados = ['Empresa', 'NIT', 'Ciudad'];
          anosDisponiblesOrdenados.forEach(year => {
            encabezados.push(`Toneladas ${year}`);
          });
          if (anosDisponiblesOrdenados.length >= 2) {
            encabezados.push('% Cambio');
          }

          datosParaExcel = empresasComparacion.map(empresa => {
            const fila = [empresa.nombre, empresa.nit, empresa.ciudad];
            
            anosDisponiblesOrdenados.forEach(year => {
              fila.push(empresa.toneladas[year.toString()]);
            });

            if (anosDisponiblesOrdenados.length >= 2) {
              const anoAnterior = anosDisponiblesOrdenados[0].toString();
              const anoActual = anosDisponiblesOrdenados[1].toString();
              const valorAnterior = empresa.toneladas[anoAnterior];
              const valorActual = empresa.toneladas[anoActual];
              const cambio = calcularCambioPorcentual(valorAnterior, valorActual);
              fila.push(`${cambio.toFixed(1)}%`);
            }

            return fila;
          });
        }
      } else if (reporte === 'rangos' && literal === 'linea_base') {
        // Reporte de rangos
        if (datosRangos) {
          encabezados = ['Rango (Toneladas)', 'N° Empresas', 'Porcentaje'];
          datosParaExcel = datosRangos.map(item => [
            item.rango,
            item.numeroEmpresas,
            `${item.porcentaje}%`
          ]);
        }
      } else if (reporte === 'grupo' && literal === 'literal_b') {
        // Reporte de grupos
        encabezados = ['Empresa', 'NIT', 'Año', 'Grupo'];
        datosParaExcel = datosReporte.map(empresa => [
          empresa.nombre || 'N/A',
          empresa.nit || 'N/A',
          empresa.ano || ano,
          empresa.grupo || 'Sin grupo'
        ]);
      } else if (reporte === 'variacion_grupo' && literal === 'literal_b') {
        // Reporte de variación de grupo (comparación año previo vs actual)
        const yearActual = parseInt(ano);
        const yearPrev = yearActual - 1;
        encabezados = [
          'Grupo',
          `Año ${yearPrev}`,
          `Año ${yearActual}`,
          'Se mantienen',
          'Suben',
          'Bajan'
        ];
        datosParaExcel = (Array.isArray(datosReporte) ? datosReporte : []).map(r => [
          r.grupo,
          r.ano1,
          r.ano2,
          r.seMantienen,
          r.suben,
          r.bajan
        ]);
      } else if (reporte === 'facturacion' && literal === 'literal_b') {
        // Reporte de facturación por Grupo - Literal B
        encabezados = ['Grupo', 'Empresas', 'Toneladas', 'Valor Unitario', 'Facturación Total'];
        if (Array.isArray(datosFacturacion)) {
          datosParaExcel = datosFacturacion.map(item => [
            item.grupo,
            item.empresas,
            Number(item.toneladas || 0),
            Number(item.valor || 0),
            Number(item.facturacion || 0)
          ]);
          // Agregar fila TOTAL
          const totalEmp = datosFacturacion.reduce((a,b)=>a+(b.empresas||0),0);
          const totalTon = datosFacturacion.reduce((a,b)=>a+(b.toneladas||0),0);
          const totalFac = datosFacturacion.reduce((a,b)=>a+(b.facturacion||0),0);
          datosParaExcel.push(['TOTAL', totalEmp, totalTon, '-', totalFac]);
        }
      } else if (reporte === 'facturacion' && literal === 'linea_base') {
        // Reporte de facturación por Rango - Línea Base
        encabezados = ['Rango', 'Empresas', 'Toneladas', 'Valor Unitario', 'Facturación Total'];
        if (Array.isArray(datosFacturacion)) {
          datosParaExcel = datosFacturacion.map(item => [
            item.rango,
            item.empresas,
            Number(item.toneladas || 0),
            Number(item.valor || 0),
            Number(item.facturacion || 0)
          ]);
          // Agregar fila TOTAL
          const totalEmp = datosFacturacion.reduce((a,b)=>a+(b.empresas||0),0);
          const totalTon = datosFacturacion.reduce((a,b)=>a+(b.toneladas||0),0);
          const totalFac = datosFacturacion.reduce((a,b)=>a+(b.facturacion||0),0);
          datosParaExcel.push(['TOTAL', totalEmp, totalTon, '-', totalFac]);
        }
      } else if (reporte === 'auditoria') {
        // Auditoría: todas las columnas que devuelva el backend
        const columnasAud = columnasAuditoria(datosReporte);
        encabezados = columnasAud.map(etiquetaColumnaAuditoria);
        datosParaExcel = datosReporte.map(fila => columnasAud.map(c => valorAuditoria(c, fila[c])));
      } else if (reporte === 'estado') {
        // Reporte de estado (línea base o literal B)
        encabezados = ['Empresa', 'NIT', 'Correo Facturación', 'Estado'];
        datosParaExcel = datosReporte.map(empresa => [
          empresa.nombre || 'N/A',
          empresa.nit || 'N/A',
          empresa.correo_facturacion || empresa.correoFacturacion || 'N/A',
          empresa.estado || 'Sin estado'
        ]);
      } else if (reporte === 'consolidado' && literal === 'linea_base' && consolidadoF) {
        // Reporte de consolidado - crear hojas por año
        const datosRaw = consolidadoF.datosRaw || [];
        if (datosRaw.length > 0) {
          // Agrupar datos por año
          const datosPorAnio = {};
          datosRaw.forEach((cliente) => {
            const anio = cliente.ano_reportado || 'Sin año';
            if (!datosPorAnio[anio]) datosPorAnio[anio] = [];
            datosPorAnio[anio].push(cliente);
          });

          const anios = Object.keys(datosPorAnio).sort();
          
          // Helper para convertir gramos * unidades a toneladas
          const toTon = (gramos, unidades) => {
            const g = Number(gramos || 0);
            const u = Number(unidades || 0);
            return (g * u) / 1000000;
          };

          // Calcular Primario+Secundario
          const calcularPrimarioSecundario = (cliente) => {
            let total = 0;
            const primarios = cliente.primarios || [];
            const secundarios = cliente.secundarios || [];
            primarios.forEach((p) => { total += toTon(p.gramos, p.unidades); });
            secundarios.forEach((s) => { total += toTon(s.gramos, s.unidades); });
            return total;
          };

          // Calcular plásticos desglosados por categoría (igual a vista ConsolidadoF)
          const calcularPlasticosDesglosados = (cliente) => {
            const plasticos = cliente.plasticos || [];
            const result = {
              liquidos: {
                petAgua: 0,
                petOtros: 0,
                pet: 0,
                hdpe: 0,
                pvc: 0,
                ldpe: 0,
                pp: 0,
                ps: 0,
                otros: 0,
              },
              otrosProductos: {
                pet: 0,
                hdpe: 0,
                pvc: 0,
                ldpe: 0,
                pp: 0,
                ps: 0,
                otros: 0,
              },
              construccion: {
                pet: 0,
                hdpe: 0,
                pvc: 0,
                ldpe: 0,
                pp: 0,
                ps: 0,
                otros: 0,
              }
            };

            plasticos.forEach((p) => {
              const tons = toTon(p.gramos, p.unidades);
              const material = (p.material || '').toUpperCase().trim();
              const tipo = (p.tipo || '').toLowerCase();

              if (tipo === 'liquidos') {
                if (material === 'PET AGUA') result.liquidos.petAgua += tons;
                else if (material === 'PET OTROS') result.liquidos.petOtros += tons;
                else if (material === 'PET') result.liquidos.pet += tons;
                else if (material === 'HDPE') result.liquidos.hdpe += tons;
                else if (material === 'PVC') result.liquidos.pvc += tons;
                else if (material === 'LDPE') result.liquidos.ldpe += tons;
                else if (material === 'PP') result.liquidos.pp += tons;
                else if (material === 'PS') result.liquidos.ps += tons;
                else if (material === 'OTROS') result.liquidos.otros += tons;
              } else if (tipo === 'otros') {
                if (material === 'PET') result.otrosProductos.pet += tons;
                else if (material === 'HDPE') result.otrosProductos.hdpe += tons;
                else if (material === 'PVC') result.otrosProductos.pvc += tons;
                else if (material === 'LDPE') result.otrosProductos.ldpe += tons;
                else if (material === 'PP') result.otrosProductos.pp += tons;
                else if (material === 'PS') result.otrosProductos.ps += tons;
                else if (material === 'OTROS') result.otrosProductos.otros += tons;
              } else if (tipo === 'construccion') {
                if (material === 'PET') result.construccion.pet += tons;
                else if (material === 'HDPE') result.construccion.hdpe += tons;
                else if (material === 'PVC') result.construccion.pvc += tons;
                else if (material === 'LDPE') result.construccion.ldpe += tons;
                else if (material === 'PP') result.construccion.pp += tons;
                else if (material === 'PS') result.construccion.ps += tons;
                else if (material === 'OTROS') result.construccion.otros += tons;
              }
            });

            return result;
          };

          const toExcelNumber = (value) => Number((Number(value || 0)).toFixed(8));

          const normalizeMaterial = (material) => {
            const value = String(material || '').trim().toUpperCase();
            return value || 'SIN MATERIAL';
          };

          const construirDetalleMaterial = (clientes, keyMaterial) => {
            const materialesSet = new Set();
            const filas = [];
            const totalesByMaterial = {};
            let subtotalGlobal = 0;

            clientes.forEach((cliente) => {
              const items = Array.isArray(cliente[keyMaterial]) ? cliente[keyMaterial] : [];
              const byMaterial = {};
              let subtotal = 0;

              items.forEach((item) => {
                const material = normalizeMaterial(item.material);
                const tons = toTon(item.gramos, item.unidades);
                byMaterial[material] = (byMaterial[material] || 0) + tons;
                totalesByMaterial[material] = (totalesByMaterial[material] || 0) + tons;
                materialesSet.add(material);
                subtotal += tons;
              });

              subtotalGlobal += subtotal;
              filas.push({
                nombre: cliente.nombre || 'Sin nombre',
                nit: cliente.nit || '',
                byMaterial,
                subtotal,
              });
            });

            return {
              materiales: Array.from(materialesSet).sort((a, b) => a.localeCompare(b)),
              filas,
              totalesByMaterial,
              subtotalGlobal,
            };
          };

          const agregarHojaDetalleMaterial = ({ anio, nombreHoja, detalle, subtotalLabel, colorHeader }) => {
            const sheetName = `${nombreHoja} ${anio}`.slice(0, 31);
            const hoja = workbook.addWorksheet(sheetName);
            const materiales = detalle.materiales;
            const encabezados = ['Cliente', 'NIT', ...materiales, subtotalLabel];
            const headerRow = hoja.addRow(encabezados);

            headerRow.font = { bold: true, color: { argb: 'FFFFFF' } };
            headerRow.fill = {
              type: 'pattern',
              pattern: 'solid',
              fgColor: { argb: colorHeader }
            };
            headerRow.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };

            detalle.filas.forEach((fila) => {
              const rowData = [
                fila.nombre,
                fila.nit,
                ...materiales.map((material) => toExcelNumber(fila.byMaterial[material] || 0)),
                toExcelNumber(fila.subtotal),
              ];
              hoja.addRow(rowData);
            });

            const totalRow = hoja.addRow([
              'TOTAL',
              '-',
              ...materiales.map((material) => toExcelNumber(detalle.totalesByMaterial[material] || 0)),
              toExcelNumber(detalle.subtotalGlobal),
            ]);
            totalRow.font = { bold: true };
            totalRow.fill = {
              type: 'pattern',
              pattern: 'solid',
              fgColor: { argb: 'FFD966' }
            };

            hoja.getColumn(1).width = 38;
            hoja.getColumn(2).width = 18;
            for (let col = 3; col <= encabezados.length; col += 1) {
              hoja.getColumn(col).width = 16;
              hoja.getColumn(col).numFmt = '0.########';
            }

            for (let rowIdx = 1; rowIdx <= hoja.rowCount; rowIdx += 1) {
              for (let col = 1; col <= encabezados.length; col += 1) {
                const cell = hoja.getRow(rowIdx).getCell(col);
                cell.border = {
                  top: { style: 'thin', color: { argb: 'D9D9D9' } },
                  left: { style: 'thin', color: { argb: 'D9D9D9' } },
                  bottom: { style: 'thin', color: { argb: 'D9D9D9' } },
                  right: { style: 'thin', color: { argb: 'D9D9D9' } }
                };
                if (rowIdx > 1) {
                  cell.alignment = col === 1
                    ? { vertical: 'middle', horizontal: 'left' }
                    : { vertical: 'middle', horizontal: 'center' };
                }
              }
            }
          };

          // Crear una hoja por año
          anios.forEach((anio) => {
            const clientes = datosPorAnio[anio] || [];
            const hojaAnio = workbook.addWorksheet(`Año ${anio}`);
            
            // Encabezado multinivel (idéntico a la tabla web)
            const headerTop = hojaAnio.addRow([
              'Cliente',
              'NIT',
              'Primario+Secundario (ton)',
              'Líquidos (ton)',
              '', '', '', '', '', '', '', '',
              'Otros Productos Plásticos (ton)',
              '', '', '', '', '', '',
              'Plásticos de Construcción (ton)',
              '', '', '', '', '', '',
              'Total (ton)'
            ]);

            const headerBottom = hojaAnio.addRow([
              '', '', '',
              'PET Agua', 'PET Otros', 'PET', 'HDPE', 'PVC', 'LDPE', 'PP', 'PS', 'Otros',
              'PET', 'HDPE', 'PVC', 'LDPE', 'PP', 'PS', 'Otros',
              'PET', 'HDPE', 'PVC', 'LDPE', 'PP', 'PS', 'Otros',
              ''
            ]);

            // Merges verticales
            hojaAnio.mergeCells('A1:A2');
            hojaAnio.mergeCells('B1:B2');
            hojaAnio.mergeCells('C1:C2');
            hojaAnio.mergeCells('AA1:AA2');

            // Merges horizontales de grupos
            hojaAnio.mergeCells('D1:L1');
            hojaAnio.mergeCells('M1:S1');
            hojaAnio.mergeCells('T1:Z1');

            const topHeaderStyle = {
              font: { bold: true, color: { argb: 'FFFFFF' } },
              alignment: { vertical: 'middle', horizontal: 'center', wrapText: true },
              fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: '4472C4' } },
              border: {
                top: { style: 'thin', color: { argb: 'CFCFCF' } },
                left: { style: 'thin', color: { argb: 'CFCFCF' } },
                bottom: { style: 'thin', color: { argb: 'CFCFCF' } },
                right: { style: 'thin', color: { argb: 'CFCFCF' } }
              }
            };

            const groupFillByCol = (col) => {
              if (col >= 4 && col <= 12) return 'E8F5E9';
              if (col >= 13 && col <= 19) return 'E3F2FD';
              if (col >= 20 && col <= 26) return 'F3E5F5';
              return '4472C4';
            };

            for (let col = 1; col <= 27; col += 1) {
              const topCell = headerTop.getCell(col);
              topCell.style = topHeaderStyle;

              const bottomCell = headerBottom.getCell(col);
              bottomCell.font = { bold: true };
              bottomCell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
              bottomCell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: groupFillByCol(col) }
              };
              bottomCell.border = {
                top: { style: 'thin', color: { argb: 'CFCFCF' } },
                left: { style: 'thin', color: { argb: 'CFCFCF' } },
                bottom: { style: 'thin', color: { argb: 'CFCFCF' } },
                right: { style: 'thin', color: { argb: 'CFCFCF' } }
              };
            }

            // Color de grupos en fila superior (como en UI)
            for (let col = 4; col <= 12; col += 1) {
              headerTop.getCell(col).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'E8F5E9' } };
              headerTop.getCell(col).font = { bold: true, color: { argb: '1F2937' } };
            }
            for (let col = 13; col <= 19; col += 1) {
              headerTop.getCell(col).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'E3F2FD' } };
              headerTop.getCell(col).font = { bold: true, color: { argb: '1F2937' } };
            }
            for (let col = 20; col <= 26; col += 1) {
              headerTop.getCell(col).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'F3E5F5' } };
              headerTop.getCell(col).font = { bold: true, color: { argb: '1F2937' } };
            }

            headerTop.height = 24;
            headerBottom.height = 24;

            // Datos y totales
            const totales = {
              primarioSecundario: 0,
              liquidos: {
                petAgua: 0,
                petOtros: 0,
                pet: 0,
                hdpe: 0,
                pvc: 0,
                ldpe: 0,
                pp: 0,
                ps: 0,
                otros: 0,
              },
              otrosProductos: {
                pet: 0,
                hdpe: 0,
                pvc: 0,
                ldpe: 0,
                pp: 0,
                ps: 0,
                otros: 0,
              },
              construccion: {
                pet: 0,
                hdpe: 0,
                pvc: 0,
                ldpe: 0,
                pp: 0,
                ps: 0,
                otros: 0,
              },
              total: 0
            };

            clientes.forEach((cliente) => {
              const primSec = calcularPrimarioSecundario(cliente);
              const plast = calcularPlasticosDesglosados(cliente);
              const totalCliente = primSec +
                plast.liquidos.petAgua + plast.liquidos.petOtros + plast.liquidos.pet +
                plast.liquidos.hdpe + plast.liquidos.pvc + plast.liquidos.ldpe +
                plast.liquidos.pp + plast.liquidos.ps + plast.liquidos.otros +
                plast.otrosProductos.pet + plast.otrosProductos.hdpe + plast.otrosProductos.pvc +
                plast.otrosProductos.ldpe + plast.otrosProductos.pp + plast.otrosProductos.ps +
                plast.otrosProductos.otros +
                plast.construccion.pet + plast.construccion.hdpe + plast.construccion.pvc +
                plast.construccion.ldpe + plast.construccion.pp + plast.construccion.ps +
                plast.construccion.otros;

              totales.primarioSecundario += primSec;
              totales.liquidos.petAgua += plast.liquidos.petAgua;
              totales.liquidos.petOtros += plast.liquidos.petOtros;
              totales.liquidos.pet += plast.liquidos.pet;
              totales.liquidos.hdpe += plast.liquidos.hdpe;
              totales.liquidos.pvc += plast.liquidos.pvc;
              totales.liquidos.ldpe += plast.liquidos.ldpe;
              totales.liquidos.pp += plast.liquidos.pp;
              totales.liquidos.ps += plast.liquidos.ps;
              totales.liquidos.otros += plast.liquidos.otros;
              totales.otrosProductos.pet += plast.otrosProductos.pet;
              totales.otrosProductos.hdpe += plast.otrosProductos.hdpe;
              totales.otrosProductos.pvc += plast.otrosProductos.pvc;
              totales.otrosProductos.ldpe += plast.otrosProductos.ldpe;
              totales.otrosProductos.pp += plast.otrosProductos.pp;
              totales.otrosProductos.ps += plast.otrosProductos.ps;
              totales.otrosProductos.otros += plast.otrosProductos.otros;
              totales.construccion.pet += plast.construccion.pet;
              totales.construccion.hdpe += plast.construccion.hdpe;
              totales.construccion.pvc += plast.construccion.pvc;
              totales.construccion.ldpe += plast.construccion.ldpe;
              totales.construccion.pp += plast.construccion.pp;
              totales.construccion.ps += plast.construccion.ps;
              totales.construccion.otros += plast.construccion.otros;
              totales.total += totalCliente;

              const fila = [
                cliente.nombre || 'Sin nombre',
                cliente.nit || '',
                toExcelNumber(primSec),
                toExcelNumber(plast.liquidos.petAgua),
                toExcelNumber(plast.liquidos.petOtros),
                toExcelNumber(plast.liquidos.pet),
                toExcelNumber(plast.liquidos.hdpe),
                toExcelNumber(plast.liquidos.pvc),
                toExcelNumber(plast.liquidos.ldpe),
                toExcelNumber(plast.liquidos.pp),
                toExcelNumber(plast.liquidos.ps),
                toExcelNumber(plast.liquidos.otros),
                toExcelNumber(plast.otrosProductos.pet),
                toExcelNumber(plast.otrosProductos.hdpe),
                toExcelNumber(plast.otrosProductos.pvc),
                toExcelNumber(plast.otrosProductos.ldpe),
                toExcelNumber(plast.otrosProductos.pp),
                toExcelNumber(plast.otrosProductos.ps),
                toExcelNumber(plast.otrosProductos.otros),
                toExcelNumber(plast.construccion.pet),
                toExcelNumber(plast.construccion.hdpe),
                toExcelNumber(plast.construccion.pvc),
                toExcelNumber(plast.construccion.ldpe),
                toExcelNumber(plast.construccion.pp),
                toExcelNumber(plast.construccion.ps),
                toExcelNumber(plast.construccion.otros),
                toExcelNumber(totalCliente)
              ];
              hojaAnio.addRow(fila);
            });

            // Fila de totales
            const totalRow = hojaAnio.addRow([
              'TOTAL', '',
              toExcelNumber(totales.primarioSecundario),
              toExcelNumber(totales.liquidos.petAgua),
              toExcelNumber(totales.liquidos.petOtros),
              toExcelNumber(totales.liquidos.pet),
              toExcelNumber(totales.liquidos.hdpe),
              toExcelNumber(totales.liquidos.pvc),
              toExcelNumber(totales.liquidos.ldpe),
              toExcelNumber(totales.liquidos.pp),
              toExcelNumber(totales.liquidos.ps),
              toExcelNumber(totales.liquidos.otros),
              toExcelNumber(totales.otrosProductos.pet),
              toExcelNumber(totales.otrosProductos.hdpe),
              toExcelNumber(totales.otrosProductos.pvc),
              toExcelNumber(totales.otrosProductos.ldpe),
              toExcelNumber(totales.otrosProductos.pp),
              toExcelNumber(totales.otrosProductos.ps),
              toExcelNumber(totales.otrosProductos.otros),
              toExcelNumber(totales.construccion.pet),
              toExcelNumber(totales.construccion.hdpe),
              toExcelNumber(totales.construccion.pvc),
              toExcelNumber(totales.construccion.ldpe),
              toExcelNumber(totales.construccion.pp),
              toExcelNumber(totales.construccion.ps),
              toExcelNumber(totales.construccion.otros),
              toExcelNumber(totales.total)
            ]);
            totalRow.font = { bold: true };
            totalRow.fill = {
              type: 'pattern',
              pattern: 'solid',
              fgColor: { argb: 'FFD966' }
            };

            // Ajustar ancho de columnas
            hojaAnio.getColumn(1).width = 38;
            hojaAnio.getColumn(2).width = 18;
            hojaAnio.getColumn(3).width = 18;
            for (let col = 4; col <= 27; col += 1) {
              hojaAnio.getColumn(col).width = 14;
            }

            // Formato numérico para columnas de toneladas (C..AA)
            for (let col = 3; col <= 27; col += 1) {
              hojaAnio.getColumn(col).numFmt = '0.########';
            }

            // Bordes y alineación para filas de datos/totales
            const firstDataRow = 3;
            const lastDataRow = hojaAnio.rowCount;
            for (let rowIdx = firstDataRow; rowIdx <= lastDataRow; rowIdx += 1) {
              for (let col = 1; col <= 27; col += 1) {
                const cell = hojaAnio.getRow(rowIdx).getCell(col);
                cell.border = {
                  top: { style: 'thin', color: { argb: 'D9D9D9' } },
                  left: { style: 'thin', color: { argb: 'D9D9D9' } },
                  bottom: { style: 'thin', color: { argb: 'D9D9D9' } },
                  right: { style: 'thin', color: { argb: 'D9D9D9' } }
                };
                cell.alignment = col === 1
                  ? { vertical: 'middle', horizontal: 'left' }
                  : { vertical: 'middle', horizontal: 'center' };
              }
            }

            const detallePrimarios = construirDetalleMaterial(clientes, 'primarios');
            const detalleSecundarios = construirDetalleMaterial(clientes, 'secundarios');

            agregarHojaDetalleMaterial({
              anio,
              nombreHoja: 'Primarios',
              detalle: detallePrimarios,
              subtotalLabel: 'Subtotal Primarios (ton)',
              colorHeader: '2F75B5'
            });

            agregarHojaDetalleMaterial({
              anio,
              nombreHoja: 'Secundarios',
              detalle: detalleSecundarios,
              subtotalLabel: 'Subtotal Secundarios (ton)',
              colorHeader: '548235'
            });
          });

          // Crear hoja de resumen
          const hojaResumen = workbook.addWorksheet('Resumen');
          const resumenData = [
            ['CONSOLIDADO LÍNEA BASE'],
            ['Fecha:', new Date().toLocaleString('es-CO')],
            ['Total de Registros:', datosRaw.length],
            ['Años incluidos:', anios.join(', ')],
            [],
            ['DESCRIPCIÓN:'],
            ['Reporte consolidado con datos agrupados por año'],
            ['Incluye hoja consolidada y hojas de detalle de primarios y secundarios por año']
          ];
          resumenData.forEach((row, index) => {
            const excelRow = hojaResumen.addRow(row);
            if (index === 0) excelRow.font = { bold: true, size: 14 };
          });

          // Generar y descargar
          const nombreArchivo = `Consolidado_Linea_Base_${new Date().toISOString().split('T')[0]}.xlsx`;
          const buffer = await workbook.xlsx.writeBuffer();
          const blob = new Blob([buffer], { 
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
          });
          saveAs(blob, nombreArchivo);
          alert(`Consolidado exportado exitosamente como: ${nombreArchivo}`);
          return; // Salir temprano ya que no necesitamos el flujo normal
        }
      } else if (reporte === 'consolidado' && literal === 'literal_b' && consolidadoB) {
        // Reporte de consolidado Literal B
        const filas = consolidadoB.filas || [];
        const total = consolidadoB.total || {};
        const añoActual = filas[0]?.anoReporte || consolidadoB.año || ano;
        
        if (filas.length > 0) {
          const hoja = workbook.addWorksheet(`Consolidado ${añoActual}`);
          
          // Encabezados
          const yearActualNum = Number(añoActual) || Number(ano) || new Date().getFullYear();
          const year1 = yearActualNum - 1;
          const year2 = yearActualNum - 2;

          const encabezados = [
            'Razón Social', 'NIT', 'Origen',
            `Grupo ${yearActualNum}`,
            `Grupo ${year1}`,
            `Grupo ${year2}`,
            'Tendencia de Comportamiento',
            // RX
            'Peso de empaques, envases y envolturas', 'Peso total del producto',
            // OTC
            'Peso de empaques, envases y envolturas', 'Peso total del producto',
            // Institucional
            'Peso de empaques, envases y envolturas', 'Peso total del producto',
            // Intrahospitalario
            'Peso de empaques, envases y envolturas', 'Peso total del producto',
            // Muestras médicas
            'Peso de empaques, envases y envolturas', 'Peso total del producto',
            // Totales generales
            'TOTAL DE PESO DE EMPAQUES, ENVASES Y ENVOLTURAS', 'TOTAL PESO DEL PRODUCTO',
            `Total Peso Facturación (${yearActualNum}) (KG)`,
            `Total Peso Facturación (${year1}) (KG)`,
            `Total Peso Facturación (${year2}) (KG)`
          ];
          
          const headerRow = hoja.addRow(encabezados);
          headerRow.font = { bold: true, color: { argb: 'FFFFFF' } };
          headerRow.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: '366092' }
          };
          
          // Agregar datos de filas
          filas.forEach(fila => {
            // Calcular tendencia
            const grupoActual = fila.grupo;
            const grupoAnterior = fila.historicoYear1?.grupo;
            let tendencia = '-';
            
            if (grupoActual && grupoActual !== 'Sin grupo' && grupoAnterior) {
              if (grupoActual > grupoAnterior) {
                tendencia = 'SUBE';
              } else if (grupoActual < grupoAnterior) {
                tendencia = 'BAJA';
              } else {
                tendencia = 'SE MANTIENE';
              }
            }
            
            const row = hoja.addRow([
              fila.nombre,
              fila.nit,
              fila.origen || '-',
              fila.grupo || 'Sin grupo',
              fila.historicoYear1?.grupo || '-',
              fila.historicoYear2?.grupo || '-',
              tendencia,
              Number(fila.resumen.pesoEmpaqueComercialRX || 0).toFixed(2),
              Number(fila.resumen.pesoTotalComercialRX || 0).toFixed(2),
              Number(fila.resumen.pesoEmpaqueComercialOTC || 0).toFixed(2),
              Number(fila.resumen.pesoTotalComercialOTC || 0).toFixed(2),
              Number(fila.resumen.pesoEmpaqueInstitucional || 0).toFixed(2),
              Number(fila.resumen.pesoTotalInstitucional || 0).toFixed(2),
              Number(fila.resumen.pesoEmpaqueIntrahospitalario || 0).toFixed(2),
              Number(fila.resumen.pesoTotalIntrahospitalario || 0).toFixed(2),
              Number(fila.resumen.pesoEmpaqueMuestrasMedicas || 0).toFixed(2),
              Number(fila.resumen.pesoTotalMuestrasMedicas || 0).toFixed(2),
              Number(fila.resumen.totalPesoEmpaques || 0).toFixed(2),
              Number(fila.resumen.totalPesoProducto || 0).toFixed(2),
              Number(fila.resumen.totalFormula || 0).toFixed(2),
              fila.historicoYear1?.totalPesoFacturacion ? Number(fila.historicoYear1.totalPesoFacturacion).toFixed(2) : '-',
              fila.historicoYear2?.totalPesoFacturacion ? Number(fila.historicoYear2.totalPesoFacturacion).toFixed(2) : '-'
            ]);
          });
          
          // Agregar fila TOTAL
          const totalRow = hoja.addRow([
            'TOTAL', '-', '-', '-', '-', '-', '-',
            Number(total.pesoEmpaqueComercialRX || 0).toFixed(2),
            Number(total.pesoTotalComercialRX || 0).toFixed(2),
            Number(total.pesoEmpaqueComercialOTC || 0).toFixed(2),
            Number(total.pesoTotalComercialOTC || 0).toFixed(2),
            Number(total.pesoEmpaqueInstitucional || 0).toFixed(2),
            Number(total.pesoTotalInstitucional || 0).toFixed(2),
            Number(total.pesoEmpaqueIntrahospitalario || 0).toFixed(2),
            Number(total.pesoTotalIntrahospitalario || 0).toFixed(2),
            Number(total.pesoEmpaqueMuestrasMedicas || 0).toFixed(2),
            Number(total.pesoTotalMuestrasMedicas || 0).toFixed(2),
            Number(total.totalPesoEmpaques || 0).toFixed(2),
            Number(total.totalPesoProducto || 0).toFixed(2),
            Number(total.totalFormula || 0).toFixed(2),
            '-', '-'
          ]);
          totalRow.font = { bold: true };
          totalRow.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: '90EE90' }
          };
          
          // Ajustar ancho de columnas
          hoja.columns.forEach(column => {
            column.width = 16;
          });
          
          // Crear hoja de resumen
          const hojaResumen = workbook.addWorksheet('Resumen');
          const resumenData = [
            ['CONSOLIDADO LITERAL B'],
            ['Fecha:', new Date().toLocaleString('es-CO')],
            ['Año:', añoActual],
            ['Total de Clientes:', filas.length],
            [],
            ['DESCRIPCIÓN:'],
            ['Reporte consolidado de Literal B con información histórica'],
            ['Incluye datos del año actual y comparación con años anteriores']
          ];
          resumenData.forEach((row, index) => {
            const excelRow = hojaResumen.addRow(row);
            if (index === 0) excelRow.font = { bold: true, size: 14 };
          });
          
          // Generar y descargar
          const nombreArchivo = `Consolidado_Literal_B_${añoActual}_${new Date().toISOString().split('T')[0]}.xlsx`;
          const buffer = await workbook.xlsx.writeBuffer();
          const blob = new Blob([buffer], { 
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
          });
          saveAs(blob, nombreArchivo);
          alert(`Consolidado exportado exitosamente como: ${nombreArchivo}`);
          return; // Salir temprano
        }
      }

  // Crear hoja de datos
      const hojaDatos = workbook.addWorksheet('Datos');
      
      // Agregar encabezados con estilo
      const headerRow = hojaDatos.addRow(encabezados);
      headerRow.font = { bold: true, color: { argb: 'FFFFFF' } };
      headerRow.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: '366092' }
      };

      // Agregar datos
      datosParaExcel.forEach((fila, idx) => {
        const row = hojaDatos.addRow(fila);
        // Dar formato de moneda a columnas de facturación cuando aplique
        if (reporte === 'facturacion') {
          // Columnas: Valor Unitario (4) y Facturación Total (5) para nuestras tablas
          const colValor = 4;
          const colFac = 5;
          const isTotal = typeof row.getCell(1).value === 'string' && row.getCell(1).value.toString().toUpperCase() === 'TOTAL';
          if (!isTotal) {
            if (row.getCell(colValor)) row.getCell(colValor).numFmt = '[$COP] #,##0';
            if (row.getCell(colFac)) row.getCell(colFac).numFmt = '[$COP] #,##0';
          } else {
            if (row.getCell(colFac)) row.getCell(colFac).numFmt = '[$COP] #,##0';
          }
        }
      });

      // Ajustar ancho de columnas
      hojaDatos.columns.forEach(column => {
        column.width = 20;
      });
      if (reporte === 'auditoria') {
        // Texto con saltos de línea: ancho amplio y ajuste de texto
        const columnasAudAncho = columnasAuditoria(datosReporte);
        hojaDatos.columns.forEach((column, i) => {
          column.width = Math.round(anchoColumnaAuditoria(columnasAudAncho[i], datosReporte) / 7);
        });
        hojaDatos.eachRow((row) => {
          row.eachCell((cell) => { cell.alignment = { vertical: 'top', wrapText: true }; });
        });
      }

      // Capturar gráfica como imagen
      let imagenCapturada = false;
      
      // Buscar gráficas en diferentes contenedores
      const chartSelectors = [
        '#chart-container',
        '#dynamic-chart-container',
        '#variacion-chart-container',
        '.chart-container'
      ];
      
      for (const selector of chartSelectors) {
        const chartContainer = document.querySelector(selector);
        if (chartContainer && chartContainer.querySelector('canvas')) {
          try {
            // Esperar un momento para que la gráfica se renderice completamente
            await new Promise(resolve => setTimeout(resolve, 500));
            
            const canvas = await html2canvas(chartContainer, {
              backgroundColor: '#ffffff',
              scale: 2,
              logging: false,
              useCORS: true,
              allowTaint: true
            });
            
            // Convertir canvas a blob
            const imageBlob = await new Promise(resolve => {
              canvas.toBlob(resolve, 'image/png', 1.0);
            });
            
            if (imageBlob) {
              // Crear hoja para la gráfica
              const hojaGrafica = workbook.addWorksheet('Gráfica');
              
              // Convertir blob a array buffer
              const arrayBuffer = await imageBlob.arrayBuffer();
              
              // Agregar imagen al workbook
              const imageId = workbook.addImage({
                buffer: arrayBuffer,
                extension: 'png',
              });
              
              // Insertar imagen en la hoja
              hojaGrafica.addImage(imageId, {
                tl: { col: 1, row: 2 },
                ext: { width: 600, height: 400 }
              });
              
              // Agregar título a la gráfica
              hojaGrafica.getCell('B1').value = `Gráfica - ${tipoLiteral} - ${reporte}`;
              hojaGrafica.getCell('B1').font = { bold: true, size: 16 };
              
              imagenCapturada = true;
              break;
            }
          } catch (error) {
          }
        }
      }

      // Crear hoja de resumen (usando el código anterior de resumen)
      const hojaResumen = workbook.addWorksheet('Resumen');
      
      // Agregar información de resumen...
      const resumenData = [
        ['REPORTE GENERADO'],
        ['Fecha:', new Date().toLocaleString('es-CO')],
        ['Literal:', literal === 'linea_base' ? 'Línea Base' : 'Literal B'],
        ['Tipo de Reporte:', reporte],
        ['Año:', ano || 'N/A'],
        ['Cliente:', cliente || 'Todos los clientes'],
        ['Total de Registros:', datosParaExcel.length],
        ['Gráfica incluida:', imagenCapturada ? 'Sí' : 'No'],
        [],
        ['DESCRIPCIÓN:'],
        [literal === 'linea_base' ? 'Reporte de Línea Base' : 'Reporte de Literal B'],
        [`Tipo: ${reporte}`]
      ];

      resumenData.forEach((row, index) => {
        const excelRow = hojaResumen.addRow(row);
        if (index === 0) {
          excelRow.font = { bold: true, size: 14 };
        }
      });

      // Generar y descargar el archivo
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { 
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
      });
      saveAs(blob, nombreArchivo);

      // Mostrar mensaje de éxito
      alert(`Reporte exportado exitosamente como: ${nombreArchivo}${imagenCapturada ? ' (con gráfica incluida)' : ' (sin gráfica)'}`);
      
    } catch (error) {
      console.error('Error al exportar a Excel:', error);
      alert('Error al generar el archivo Excel. Por favor intente nuevamente.');
    }
  };

  // Función para generar gráficos específicos para cada tipo de reporte
  const generateChart = () => {
    // Facturación por Grupo - Literal B
    if (literal === 'literal_b' && reporte === 'facturacion' && Array.isArray(datosFacturacion)) {
      if (!datosFacturacion.length) return null;
      const labels = datosFacturacion.map(i => i.grupo);
      const dataVals = datosFacturacion.map(i => Number(i.facturacion || 0));
      const data = {
        labels,
        datasets: [{
          label: 'Facturación Total',
          data: dataVals,
          backgroundColor: 'rgba(54, 162, 235, 0.6)',
          borderColor: 'rgba(54, 162, 235, 1)',
          borderWidth: 1,
        }]
      };
      return (
        <div className="mt-8">
          <h3 className="text-lg font-semibold mb-4 text-center">
            Facturación por Grupo - Año {ano}
          </h3>
          <Bar data={data} options={{
            responsive: true,
            plugins: {
              legend: { display: false },
              tooltip: {
                callbacks: {
                  label: function(context) {
                    const value = context.parsed.y || 0;
                    return `Facturación: ${formatCOP(value)}`;
                  }
                }
              }
            },
            scales: { y: { beginAtZero: true } }
          }} />
        </div>
      );
    }

    // Facturación por Rango - Línea Base
    if (literal === 'linea_base' && reporte === 'facturacion' && Array.isArray(datosFacturacion)) {
      if (!datosFacturacion.length) return null;
      const labels = datosFacturacion.map(i => i.rango);
      const dataVals = datosFacturacion.map(i => Number(i.facturacion || 0));
      const data = {
        labels,
        datasets: [{
          label: 'Facturación Total',
          data: dataVals,
          backgroundColor: 'rgba(75, 192, 192, 0.6)',
          borderColor: 'rgba(75, 192, 192, 1)',
          borderWidth: 1,
        }]
      };
      return (
        <div className="mt-8">
          <h3 className="text-lg font-semibold mb-4 text-center">
            Facturación por Rango - Año {ano}
          </h3>
          <Bar data={data} options={{
            responsive: true,
            plugins: {
              legend: { display: false },
              tooltip: {
                callbacks: {
                  label: function(context) {
                    const value = context.parsed.y || 0;
                    return `Facturación: ${formatCOP(value)}`;
                  }
                }
              }
            },
            scales: { y: { beginAtZero: true } }
          }} />
        </div>
      );
    }
    // Chart para reportes de línea base - tipo de producto
    if (literal === 'linea_base' && reporte === 'tipo_producto' && datosReporte) {
      const productos = datosReporte.reduce((acc, empresa) => {
        if (empresa.productos && Array.isArray(empresa.productos)) {
          empresa.productos.forEach(producto => {
            const tipo = producto.tipoProducto || 'Sin categoría';
            acc[tipo] = (acc[tipo] || 0) + 1;
          });
        }
        return acc;
      }, {});

      const data = {
        labels: Object.keys(productos),
        datasets: [{
          label: 'Número de Productos',
          data: Object.values(productos),
          backgroundColor: [
            'rgba(54, 162, 235, 0.6)',
            'rgba(255, 99, 132, 0.6)',
            'rgba(255, 205, 86, 0.6)',
            'rgba(75, 192, 192, 0.6)',
            'rgba(153, 102, 255, 0.6)',
            'rgba(255, 159, 64, 0.6)',
          ],
          borderColor: [
            'rgba(54, 162, 235, 1)',
            'rgba(255, 99, 132, 1)',
            'rgba(255, 205, 86, 1)',
            'rgba(75, 192, 192, 1)',
            'rgba(153, 102, 255, 1)',
            'rgba(255, 159, 64, 1)',
          ],
          borderWidth: 1,
        }]
      };

      return (
        <div className="mt-8">
          <h3 className="text-lg font-semibold mb-4 text-center">
            Distribución por Tipo de Producto
          </h3>
          <div className="max-w-md mx-auto">
            <Pie data={data} options={{
              responsive: true,
              plugins: {
                legend: {
                  position: 'bottom',
                },
                tooltip: {
                  callbacks: {
                    label: function(context) {
                      const label = context.label || '';
                      const value = context.parsed || 0;
                      const total = context.dataset.data.reduce((a, b) => a + b, 0);
                      const percentage = ((value / total) * 100).toFixed(1);
                      return `${label}: ${value} productos (${percentage}%)`;
                    }
                  }
                }
              }
            }} />
          </div>
        </div>
      );
    }

    // Chart para reportes de peso de línea base
    if (literal === 'linea_base' && reporte === 'peso' && datosReporte) {
      const pesoTotal = datosReporte.reduce((total, empresa) => {
        return total + (parseFloat(empresa.totalPesoFacturacion) || 0);
      }, 0);

      // Definir rangos de peso
      const rangos = [
        { nombre: '0-10 Kg', min: 0, max: 10 },
        { nombre: '11-50 Kg', min: 11, max: 50 },
        { nombre: '51-100 Kg', min: 51, max: 100 },
        { nombre: '101-500 Kg', min: 101, max: 500 },
        { nombre: '501-1000 Kg', min: 501, max: 1000 },
        { nombre: 'Más de 1000 Kg', min: 1001, max: Infinity }
      ];

      const datosPorRango = rangos.map(rango => {
        const count = datosReporte.filter(empresa => {
          const peso = parseFloat(empresa.totalPesoFacturacion) || 0;
          return peso >= rango.min && peso <= rango.max;
        }).length;

        return {
          rango: rango.nombre,
          count: count
        };
      });

      const data = {
        labels: datosPorRango.map(item => item.rango),
        datasets: [{
          label: 'Número de Empresas',
          data: datosPorRango.map(item => item.count),
          backgroundColor: 'rgba(54, 162, 235, 0.6)',
          borderColor: 'rgba(54, 162, 235, 1)',
          borderWidth: 1,
        }]
      };

      return (
        <div className="mt-8">
          <h3 className="text-lg font-semibold mb-4 text-center">
            Distribución por Rangos de Peso
          </h3>
          <div className="bg-gray-50 p-4 rounded-lg mb-4">
            <p className="text-sm text-gray-700 text-center">
              <strong>Peso Total Facturado:</strong> {pesoTotal.toFixed(2)} Kg
            </p>
          </div>
          <Bar data={data} options={{
            responsive: true,
            plugins: {
              legend: {
                display: false,
              },
              tooltip: {
                callbacks: {
                  label: function(context) {
                    const value = context.parsed.y || 0;
                    const total = context.dataset.data.reduce((a, b) => a + b, 0);
                    const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
                    return `${value} empresas (${percentage}%)`;
                  }
                }
              }
            },
            scales: {
              y: {
                beginAtZero: true,
                ticks: {
                  stepSize: 1
                }
              }
            }
          }} />
        </div>
      );
    }

    // Chart para reporte de grupo de Literal B
    if (literal === 'literal_b' && reporte === 'grupo' && datosReporte) {
      const grupos = datosReporte.reduce((acc, empresa) => {
        const grupo = empresa.grupo || 'Sin grupo';
        acc[grupo] = (acc[grupo] || 0) + 1;
        return acc;
      }, {});

      const data = {
        labels: Object.keys(grupos),
        datasets: [{
          label: 'Número de Empresas',
          data: Object.values(grupos),
          backgroundColor: [
            'rgba(255, 99, 132, 0.6)',
            'rgba(54, 162, 235, 0.6)',
            'rgba(255, 205, 86, 0.6)',
            'rgba(75, 192, 192, 0.6)',
            'rgba(153, 102, 255, 0.6)',
            'rgba(255, 159, 64, 0.6)',
            'rgba(199, 199, 199, 0.6)',
            'rgba(83, 102, 255, 0.6)',
          ],
          borderColor: [
            'rgba(255, 99, 132, 1)',
            'rgba(54, 162, 235, 1)',
            'rgba(255, 205, 86, 1)',
            'rgba(75, 192, 192, 1)',
            'rgba(153, 102, 255, 1)',
            'rgba(255, 159, 64, 1)',
            'rgba(199, 199, 199, 1)',
            'rgba(83, 102, 255, 1)',
          ],
          borderWidth: 1,
        }]
      };

      return (
        <div className="mt-8">
          <h3 className="text-lg font-semibold mb-4 text-center">
            Distribución por Grupos - Año {ano}
          </h3>
          <Bar data={data} options={{
            responsive: true,
            plugins: {
              legend: {
                display: false,
              },
              tooltip: {
                callbacks: {
                  label: function(context) {
                    const value = context.parsed.y || 0;
                    const total = context.dataset.data.reduce((a, b) => a + b, 0);
                    const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
                    return `${value} empresas (${percentage}%)`;
                  }
                }
              }
            },
            scales: {
              y: {
                beginAtZero: true,
                ticks: {
                  stepSize: 1
                }
              }
            }
          }} />
        </div>
      );
    }

    // Chart para reporte de peso de Literal B
    if (literal === 'literal_b' && reporte === 'peso' && datosReporte) {
      const pesoTotal = datosReporte.reduce((total, empresa) => {
        return total + (parseFloat(empresa.totalPesoFacturacion) || 0);
      }, 0);

      // Crear rangos dinámicos basados en los datos
      const pesos = datosReporte
        .map(empresa => parseFloat(empresa.totalPesoFacturacion) || 0)
        .filter(peso => peso > 0)
        .sort((a, b) => a - b);

      if (pesos.length === 0) {
        return (
          <div className="mt-8 text-center">
            <h3 className="text-lg font-semibold mb-4">
              Distribución por Peso - Año {ano}
            </h3>
            <p className="text-gray-600">No hay datos de peso disponibles</p>
          </div>
        );
      }

      // Definir rangos basados en cuartiles
      const q1 = pesos[Math.floor(pesos.length * 0.25)];
      const q2 = pesos[Math.floor(pesos.length * 0.5)];
      const q3 = pesos[Math.floor(pesos.length * 0.75)];
      const max = pesos[pesos.length - 1];

      const rangos = [
        { nombre: `0 - ${q1.toFixed(0)} Kg`, min: 0, max: q1, color: 'rgba(255, 99, 132, 0.6)' },
        { nombre: `${(q1 + 0.01).toFixed(0)} - ${q2.toFixed(0)} Kg`, min: q1 + 0.01, max: q2, color: 'rgba(54, 162, 235, 0.6)' },
        { nombre: `${(q2 + 0.01).toFixed(0)} - ${q3.toFixed(0)} Kg`, min: q2 + 0.01, max: q3, color: 'rgba(255, 205, 86, 0.6)' },
        { nombre: `${(q3 + 0.01).toFixed(0)} - ${max.toFixed(0)} Kg`, min: q3 + 0.01, max: max, color: 'rgba(75, 192, 192, 0.6)' }
      ];

      const datosPorRango = rangos.map(rango => {
        const empresas = datosReporte.filter(empresa => {
          const peso = parseFloat(empresa.totalPesoFacturacion) || 0;
          return peso >= rango.min && peso <= rango.max;
        });

        const pesoRango = empresas.reduce((total, empresa) => {
          return total + (parseFloat(empresa.totalPesoFacturacion) || 0);
        }, 0);

        return {
          rango: rango.nombre,
          count: empresas.length,
          peso: pesoRango,
          color: rango.color
        };
      });

      const data = {
        labels: datosPorRango.map(item => item.rango),
        datasets: [{
          label: 'Peso (Kg)',
          data: datosPorRango.map(item => item.peso),
          backgroundColor: datosPorRango.map(item => item.color),
          borderColor: datosPorRango.map(item => item.color.replace('0.6', '1')),
          borderWidth: 1,
        }]
      };

      return (
        <div className="mt-8">
          <h3 className="text-lg font-semibold mb-4 text-center">
            Distribución por Peso - Año {ano}
          </h3>
          <div className="bg-gray-50 p-4 rounded-lg mb-4">
            <p className="text-sm text-gray-700 text-center">
              <strong>Peso Total Facturado:</strong> {pesoTotal.toFixed(2)} Kg
            </p>
          </div>
          <div className="max-w-md mx-auto">
            <Pie data={data} options={{
              responsive: true,
              plugins: {
                legend: {
                  position: 'bottom',
                },
                tooltip: {
                  callbacks: {
                    label: function(context) {
                      const label = context.label || '';
                      const value = context.parsed || 0;
                      const total = context.dataset.data.reduce((a, b) => a + b, 0);
                      const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
                      const rangeData = datosPorRango[context.dataIndex];
                      return [
                        `${label}`,
                        `${value.toFixed(2)} Kg (${percentage}%)`,
                        `${rangeData.count} empresas`
                      ];
                    }
                  }
                }
              }
            }} />
          </div>
        </div>
      );
    }

    // Chart para reporte de estado (tanto línea base como Literal B)
    if (reporte === 'estado' && datosReporte) {
      const estados = datosReporte.reduce((acc, empresa) => {
        const estado = empresa.estado || 'Sin estado';
        acc[estado] = (acc[estado] || 0) + 1;
        return acc;
      }, {});

      // Un color distinto por estado, listados en el orden del proceso
      const PALETA = [
        ['guardado', '#94a3b8'],
        ['pendiente', '#f59e0b'],
        ['rechazado', '#ef4444'],
        ['aprobado', '#1c9fd4'],
        ['finalizado', '#6da62b'],
        ['firmado', '#0f766e'],
      ];
      const posicion = (estado) => {
        const n = PALETA.findIndex(([clave]) => estado.toLowerCase().includes(clave));
        return n === -1 ? PALETA.length : n;
      };
      const color = (estado) => PALETA[posicion(estado)]?.[1] || '#64748b';

      const nombres = Object.keys(estados).sort((a, b) => posicion(a) - posicion(b));
      const total = datosReporte.length;
      const porcentaje = (n) => (total > 0 ? ((n / total) * 100).toFixed(1) : '0.0');

      const data = {
        labels: nombres,
        datasets: [{
          label: 'Número de Empresas',
          data: nombres.map((e) => estados[e]),
          backgroundColor: nombres.map(color),
          borderColor: '#ffffff',
          borderWidth: 3,
          hoverOffset: 8,
        }]
      };

      const title = literal === 'literal_b'
        ? `Estados de Literal B${cliente ? ` - ${cliente}` : ''}`
        : `Estados de Línea Base${cliente ? ` - ${cliente}` : ''}`;

      return (
        <div className="mt-8">
          <h3 className="text-lg font-semibold mb-4 text-center">
            {title}
          </h3>
          <div className="pa-donut">
            <div className="pa-donut__chart">
              <Doughnut data={data} options={{
                responsive: true,
                maintainAspectRatio: false,
                cutout: '68%',
                layout: { padding: 8 },
                plugins: {
                  legend: { display: false },
                  tooltip: {
                    callbacks: {
                      label: (context) => `${context.label}: ${context.parsed} empresas (${porcentaje(context.parsed)}%)`
                    }
                  }
                }
              }} />
              <div className="pa-donut__center">
                <strong>{total}</strong>
                <span>empresas</span>
              </div>
            </div>
            <ul className="pa-donut__legend">
              {nombres.map((estado) => (
                <li key={estado}>
                  <span className="pa-donut__dot" style={{ background: color(estado) }} />
                  <span className="pa-donut__name">{estado}</span>
                  <strong>{estados[estado]}</strong>
                  <span className="pa-donut__pct">{porcentaje(estados[estado])}%</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      );
    }

    return null;
  };

  // Resetear paginación cuando cambia la búsqueda
  const handleBusquedaChange = (e) => {
    setBusquedaTabla(e.target.value);
    setPaginaActual(1);
  };

  // Función para obtener el parámetro de rangos desde el backend
  const obtenerParametroRangos = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/parametros`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });
      
      if (response.ok) {
        const parametros = await response.json();
        const parametroRangos = parametros.find(p => p.nombre === "Rango Toneladas Linea Base");
        
        if (parametroRangos) {
          try {
            const datosRangos = JSON.parse(parametroRangos.valor);
            return datosRangos.data || []; // Retorna el array de datos
          } catch (error) {
            console.error("Error al parsear parámetro de rangos:", error);
            return [];
          }
        }
      }
      return [];
    } catch (error) {
      console.error("Error al obtener parámetro de rangos:", error);
      return [];
    }
  };

  // Parámetros de facturación: Línea Base (sin grupo)
  const obtenerParametroFacturacionLB = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/parametros`, { method: 'GET', headers: { 'Content-Type': 'application/json' }, credentials: 'include' });
      if (!response.ok) return [];
      const parametros = await response.json();
      const param = parametros.find(p => p.nombre === 'Rango Toneladas Linea Base');
      if (!param) return [];
      const json = JSON.parse(param.valor);
      const data = json.data || [];
      return data.map(r => ({
        min: parseFloat(r.rangoini ?? r.rango_ini ?? r.RangoIni),
        max: parseFloat(r.rangofin ?? r.rango_fin ?? r.RangoFin),
        valor: parseFloat(r.valor ?? r.Valor ?? 0),
        label: `${r.rangoini ?? r.rango_ini ?? r.RangoIni} - ${r.rangofin ?? r.rango_fin ?? r.RangoFin}`
      })).filter(x => !isNaN(x.min) && !isNaN(x.max));
    } catch (e) {
      console.error('Error al obtener parámetro facturación LB:', e);
      return [];
    }
  };

  // Parámetros de facturación: Literal B (por grupo)
  const obtenerParametroFacturacionB = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/parametros`, { method: 'GET', headers: { 'Content-Type': 'application/json' }, credentials: 'include' });
      if (!response.ok) return [];
      const parametros = await response.json();
      const param = parametros.find(p => p.nombre === 'Rango Toneladas Literal B');
      if (!param) return [];
      const json = JSON.parse(param.valor);
      const data = json.data || [];
      return data.map(r => ({
        grupo: (r.grupo ?? r.Grupo ?? '').toString(),
        min: parseFloat(r.rango_ini ?? r.rangoini ?? r.RangoIni),
        max: parseFloat(r.rango_fin ?? r.rangofin ?? r.RangoFin),
        valor: parseFloat(r.valor ?? r.Valor ?? 0)
      })).filter(x => x.grupo && !isNaN(x.min) && !isNaN(x.max));
    } catch (e) {
      console.error('Error al obtener parámetro facturación B:', e);
      return [];
    }
  };

  // Procesar facturación para Línea Base
  const procesarFacturacionLineaBase = async () => {
    if (!datosReporte || !Array.isArray(datosReporte)) return [];
    const rangos = await obtenerParametroFacturacionLB();
    if (!rangos.length) return [];
    const anoStr = ano.toString();
    const empresas = datosReporte.map(e => {
      let t = e.anos?.[anoStr]?.toneladas_reportadas ?? 0;
      if (typeof t === 'string') { t = parseFloat(t.replace(',', '.')) || 0; } else { t = parseFloat(t) || 0; }
      return { nombre: e.nombre, nit: e.nit, toneladas: t };
    });
    const resultado = rangos.map(r => ({ rango: r.label, min: r.min, max: r.max, empresas: 0, toneladas: 0, valor: r.valor, facturacion: 0 }));
    empresas.forEach(emp => {
      const r = resultado.find(x => emp.toneladas >= x.min && emp.toneladas <= x.max);
      if (!r) return;
      r.empresas += 1;
      r.toneladas += emp.toneladas;
    });
    // Calcular facturación como: empresas * valor unitario
    resultado.forEach(r => {
      r.facturacion = r.empresas * (r.valor || 0);
    });
    return resultado;
  };

  // Procesar facturación para Literal B
  const procesarFacturacionLiteralB = async () => {
    if (!datosReporte || !Array.isArray(datosReporte)) return [];
    const parametros = await obtenerParametroFacturacionB();
    if (!parametros.length) return [];

    // Clasificar cada empresa en un grupo según su peso usando los parámetros
    const grupos = {};
    datosReporte.forEach(e => {
      let t = e.totalPesoFacturacion ?? 0;
      if (typeof t === 'string') t = parseFloat(t.replace(',', '.')) || 0;
      else t = parseFloat(t) || 0;

      // Buscar el rango/param que aplica a este peso
      const param = parametros.find(p => t >= p.min && t <= p.max);
      const grupoKey = (param?.grupo || 'Sin grupo').toString();
      const valorUnitario = parseFloat(param?.valor || 0) || 0;

      if (!grupos[grupoKey]) {
        grupos[grupoKey] = { grupo: grupoKey, empresas: 0, toneladas: 0, valor: valorUnitario };
      }
      grupos[grupoKey].empresas += 1;
      grupos[grupoKey].toneladas += t;
      // Si algún param de este grupo trae valor diferente, mantener el primero (asumimos 1 por grupo)
    });

    const resultado = Object.values(grupos).map(g => {
      const facturacion = g.empresas * (g.valor || 0);
      return {
        grupo: g.grupo,
        empresas: g.empresas,
        toneladas: parseFloat(g.toneladas.toFixed(2)),
        valor: parseFloat((g.valor || 0).toFixed(2)),
        facturacion: parseFloat(facturacion.toFixed(2))
      };
    });
    // Ordenar por grupo numérico si es posible
    resultado.sort((a,b) => (parseFloat(a.grupo) || 0) - (parseFloat(b.grupo) || 0));
    return resultado;
  };

  // Función para procesar datos de rangos de toneladas
  const procesarDatosRangosToneladas = async () => {
    if (!datosReporte || !Array.isArray(datosReporte) || datosReporte.length === 0) {
      return null;
    }

    
    // Obtener configuración de rangos desde parámetros
    const rangosConfig = await obtenerParametroRangos();
    if (!rangosConfig || rangosConfig.length === 0) {
      console.error("No se encontró configuración de rangos");
      alert("No se encontró la configuración de 'Rango Toneladas Linea Base' en parámetros");
      return null;
    }


    // Extraer toneladas del año seleccionado para cada empresa
    const empresasConToneladas = [];
    let empresasSinDatos = 0;

    datosReporte.forEach((empresa, index) => {
      const anoStr = ano.toString();
      
      if (empresa.anos && empresa.anos[anoStr]) {
        let toneladas = empresa.anos[anoStr].toneladas_reportadas;
        
        // Manejar valores null, undefined o string con comas
        if (toneladas === null || toneladas === undefined) {
          toneladas = 0;
        } else if (typeof toneladas === 'string') {
          toneladas = toneladas.replace(',', '.');
          toneladas = parseFloat(toneladas) || 0;
        } else {
          toneladas = parseFloat(toneladas) || 0;
        }

        empresasConToneladas.push({
          nombre: empresa.nombre,
          nit: empresa.nit,
          ciudad: empresa.ciudad,
          toneladas: toneladas
        });

        if (index < 5) { // Log de las primeras 5 empresas
        }
      } else {
        empresasSinDatos++;
      }
    });


    // Clasificar empresas en rangos
    const clasificacionRangos = rangosConfig.map(rango => {
      // Estructura específica: RangoIni y RangoFin
      const rangoMin = parseFloat(rango.RangoIni);
      const rangoMax = parseFloat(rango.RangoFin);
      const etiquetaRango = `${rango.RangoIni} - ${rango.RangoFin}`;

      // Contar empresas en este rango
      const empresasEnRango = empresasConToneladas.filter(empresa => {
        return empresa.toneladas >= rangoMin && empresa.toneladas <= rangoMax;
      });


      return {
        rango: etiquetaRango,
        min: rangoMin,
        max: rangoMax,
        numeroEmpresas: empresasEnRango.length,
        empresas: empresasEnRango // Para debugging
      };
    });

    // Calcular porcentajes
    const totalEmpresas = empresasConToneladas.length;
    const resultado = clasificacionRangos.map(item => ({
      ...item,
      porcentaje: totalEmpresas > 0 ? ((item.numeroEmpresas / totalEmpresas) * 100).toFixed(1) : 0
    }));

    // Agregar fila de total
    resultado.push({
      rango: "TOTAL",
      numeroEmpresas: totalEmpresas,
      porcentaje: "100.0",
      isTotal: true
    });

    return resultado;
  };

  // Genera datos de ejemplo para los gráficos
  const getChartData = () => {
    if (!datosReporte || !datosReporte.length) return null;
    
    // Solo manejar reportes específicos aquí, otros son manejados por generateChart()
  if (literal === 'literal_b' && (reporte === 'grupo' || reporte === 'variacion_grupo' || reporte === 'estado' || reporte === 'facturacion')) {
      return null; // Estos son manejados por generateChart()
    }
    
  if (literal === 'linea_base' && (reporte === 'estado' || reporte === 'facturacion')) {
      return null; // También manejado por generateChart()
    }
    
    switch (reporte) {
      case 'rangos':
        // Gráficos específicos para rangos de toneladas
        if (!datosRangos || datosRangos.length === 0) return null;
        
        // Filtrar la fila TOTAL para los gráficos
        const datosSinTotal = datosRangos.filter(item => !item.isTotal);
        
        return {
          type: 'dual',
          charts: [
            {
              type: 'bar',
              title: 'Número de Empresas por Rango',
              data: {
                labels: datosSinTotal.map(item => item.rango),
                datasets: [{
                  label: 'N° Empresas',
                  data: datosSinTotal.map(item => item.numeroEmpresas),
                  backgroundColor: '#3b82f6',
                  borderColor: '#1d4ed8',
                  borderWidth: 1
                }]
              },
              options: {
                responsive: true,
                plugins: {
                  title: {
                    display: true,
                    text: 'Distribución de Empresas por Rango de Toneladas'
                  },
                  legend: {
                    display: false
                  }
                },
                scales: {
                  y: {
                    beginAtZero: true,
                    ticks: {
                      stepSize: 1
                    }
                  },
                  x: {
                    ticks: {
                      maxRotation: 45,
                      minRotation: 45
                    }
                  }
                }
              }
            },
            {
              type: 'line',
              title: 'Porcentaje por Rango',
              data: {
                labels: datosSinTotal.map(item => item.rango),
                datasets: [{
                  label: 'Porcentaje (%)',
                  data: datosSinTotal.map(item => parseFloat(item.porcentaje)),
                  borderColor: '#ef4444',
                  backgroundColor: 'rgba(239, 68, 68, 0.1)',
                  pointBackgroundColor: '#ef4444',
                  pointBorderColor: '#dc2626',
                  pointRadius: 6,
                  pointHoverRadius: 8,
                  fill: true,
                  tension: 0.4
                }]
              },
              options: {
                responsive: true,
                plugins: {
                  title: {
                    display: true,
                    text: 'Porcentaje de Empresas por Rango de Toneladas'
                  },
                  legend: {
                    display: false
                  }
                },
                scales: {
                  y: {
                    beginAtZero: true,
                    max: Math.max(...datosSinTotal.map(item => parseFloat(item.porcentaje))) * 1.2,
                    ticks: {
                      callback: function(value) {
                        return value + '%';
                      }
                    }
                  },
                  x: {
                    ticks: {
                      maxRotation: 45,
                      minRotation: 45
                    }
                  }
                }
              }
            }
          ]
        };
      case 'toneladas':
        const datosProcesados = procesarDatosToneladas();
        if (!datosProcesados) return null;

        const { empresasComparacion, anosDisponiblesOrdenados } = datosProcesados;
        
        // Contar empresas que aumentaron, disminuyeron o mantuvieron
        let aumentaron = 0, disminuyeron = 0, mantuvieron = 0;
        
        if (anosDisponiblesOrdenados.length >= 2) {
          const anoAnterior = anosDisponiblesOrdenados[0].toString();
          const anoActual = anosDisponiblesOrdenados[1].toString();
          
          empresasComparacion.forEach(empresa => {
            const valorAnterior = empresa.toneladas[anoAnterior];
            const valorActual = empresa.toneladas[anoActual];
            
            if (valorActual > valorAnterior) aumentaron++;
            else if (valorActual < valorAnterior) disminuyeron++;
            else mantuvieron++;
          });
        }

        return {
          type: 'pie',
          data: {
            labels: ['Aumentaron', 'Disminuyeron', 'Se Mantuvieron'],
            datasets: [{
              label: 'Empresas',
              data: [aumentaron, disminuyeron, mantuvieron],
              backgroundColor: ['#22c55e', '#ef4444', '#fbbf24']
            }]
          },
          options: { 
            responsive: true,
            plugins: { 
              title: {
                display: true,
                text: `Comparación de Toneladas Reportadas`
              },
              legend: {
                position: 'bottom'
              }
            }
          }
        };
      case 'estado':
        // Los reportes de estado son manejados por generateChart(), no por getChartData()
        return null;
      default:
        return null;
    }
  };

  const opcionesReporte =
    literal === "literal_b"
      ? [
          { value: "grupo", label: "Grupo" },
          { value: "variacion_grupo", label: "Variación Grupo" },
          { value: "facturacion", label: "Facturación" },
          { value: "consolidado", label: "Consolidado" },
          { value: "estado", label: "Estado" },
          { value: "auditoria", label: "Auditoría" },
          { value: "formulario", label: "Registro Formulario XLSX" },
        ]
      : literal === "linea_base"
      ? [
          { value: "toneladas", label: "Toneladas" }, 
          { value: "rangos", label: "Rango Toneladas" },
          { value: "facturacion", label: "Facturación" },
          { value: "consolidado", label: "Consolidado" },
          { value: "estado", label: "Estado" },
          { value: "auditoria", label: "Auditoría" },
          { value: "formulario", label: "Registro Formulario XLSX" },
        ]
      : [];

  return (
    <>
      {empresaEditar && (
        <div className="pa-modal" role="dialog" aria-modal="true" onClick={cerrarEditarEstado}>
          <div className="pa-modal__box" onClick={(e) => e.stopPropagation()}>
            <h3 className="pa-modal__title">Cambiar estado del formulario</h3>
            <p className="pa-modal__sub">
              {empresaEditar.nombre || "N/A"} · NIT {empresaEditar.nit || "N/A"} · Año {anoConsultado || ano}
            </p>
            <div className="pa-modal__options">
              {opcionesEstado(empresaEditar.estado).map((e) => (
                <label
                  key={e.valor}
                  className={`pa-modal__option ${nuevoEstado === e.valor ? "is-selected" : ""}`}
                >
                  <input
                    type="radio"
                    name="nuevoEstado"
                    value={e.valor}
                    checked={nuevoEstado === e.valor}
                    onChange={() => setNuevoEstado(e.valor)}
                  />
                  <span>
                    <strong>{e.valor}</strong>
                    <small>{e.descripcion}</small>
                  </span>
                </label>
              ))}
            </div>
            <div className="pa-modal__actions">
              <button type="button" className="pa-btn-ghost" onClick={cerrarEditarEstado} disabled={guardandoEstado}>
                Cancelar
              </button>
              <button type="button" className="pa-btn" onClick={guardarNuevoEstado} disabled={!nuevoEstado || guardandoEstado}>
                {guardandoEstado ? "Guardando…" : "Guardar estado"}
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="flex flex-wrap justify-center mt-8">
        <div className="w-full max-w-2xl bg-white rounded shadow-lg p-6">
          <h2 className="text-blueGray-700 text-xl font-semibold mb-6">Reportes</h2>
          <div className={`grid gap-4 p-2 ${
            (((literal === "linea_base" && (reporte === "toneladas" || reporte === "rangos" || reporte === "facturacion")) ||
              (literal === "literal_b" && (reporte === "grupo" || reporte === "variacion_grupo" || reporte === "facturacion"))))
              ? "grid-cols-4" // Sin cliente: Literal, Reporte, Año, Botón
              : "grid-cols-5" // Con cliente: Literal, Reporte, Cliente, Año (opcional), Botón
          }`}>
            {/* Selector Literal */}
            <div className="p-2">
              <label className="block text-xs font-semibold mb-1">Seleccione Literal</label>
              <select
                className="w-full border border-gray-300 rounded p-2"
                value={literal}
                onChange={handleLiteralChange}
                disabled={perfilUsuario.includes('administradorf') || perfilUsuario.includes('administradorb')}
                title={(perfilUsuario.includes('administradorf') || perfilUsuario.includes('administradorb')) ? 'Bloqueado por perfil' : ''}
              >
                <option value="">Seleccione...</option>
                <option value="linea_base">Línea Base</option>
                <option value="literal_b">Literal B</option>
              </select>
            </div>
            {/* Selector Reporte */}
            <div className="p-2">
              <label className="block text-xs font-semibold mb-1">Seleccione Reporte</label>
              <select
                className="w-full border border-gray-300 rounded p-2"
                value={reporte}
                onChange={handleReporteChange}
                disabled={!literal}
              >
                <option value="">Seleccione...</option>
                {opcionesReporte.map((op) => (
                  <option key={op.value} value={op.value}>
                    {op.label}
                  </option>
                ))}
              </select>
            </div>
            {/* Selector Cliente - oculto para reportes que no necesitan cliente específico */}
      {!(((literal === "linea_base" && (reporte === "toneladas" || reporte === "rangos" || reporte === "facturacion" || reporte === "consolidado" || reporte === "estado" || reporte === "auditoria" || reporte === "formulario")) ||
        (literal === "literal_b" && (reporte === "grupo" || reporte === "variacion_grupo" || reporte === "facturacion" || reporte === "consolidado" || reporte === "estado" || reporte === "auditoria" || reporte === "formulario")))) && (
              <div className="p-2">
                <label className="block text-xs font-semibold mb-1">Seleccione Cliente</label>
                <select
                  className="w-full border border-gray-300 rounded p-2"
                  value={cliente}
                  onChange={e => setCliente(e.target.value)}
                  disabled={!clientes.length}
                >
                  <option value="">Todos los clientes</option>
                  {clientes.map((c) => (
                    <option key={c.idUsuario || c.usuario_idUsuario} value={c.identificacion || c.usuario_nit}>
                      {c.nombre || c.usuario_nombre}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {/* Selector Año (para reportes que requieren año) */}
            {((literal === "linea_base" && (reporte === "toneladas" || reporte === "rangos" || reporte === "facturacion" || reporte === "consolidado" || reporte === "estado" || reporte === "auditoria" || reporte === "formulario")) ||
              (literal === "literal_b" && (reporte === "grupo" || reporte === "variacion_grupo" || reporte === "facturacion" || reporte === "consolidado" || reporte === "estado" || reporte === "auditoria" || reporte === "formulario"))) && (
              <div className="p-2">
                <label className="block text-xs font-semibold mb-1">Seleccione Año</label>
                <select
                  className="w-full border border-gray-300 rounded p-2"
                  value={ano}
                  onChange={e => setAno(e.target.value)}
                  disabled={!anosDisponibles.length}
                >
                  <option value="">Seleccione año...</option>
                  {anosDisponibles.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {/* Botón Buscar */}
            <div className={`flex flex-wrap items-center gap-2 ${reporte === "estado" || reporte === "auditoria" || reporte === "formulario" ? "pa-report-actions" : ""}`}>
              <button
                className="bg-blueGray-600 h-12 text-white font-bold uppercase text-xs px-4 py-2 rounded shadow hover:shadow-md outline-none focus:outline-none  ease-linear transition-all duration-150"
                onClick={handleBuscar}
                disabled={!literal || !reporte || (((literal === "linea_base" && (reporte === "toneladas" || reporte === "rangos" || reporte === "facturacion" || reporte === "consolidado" || reporte === "estado" || reporte === "auditoria" || reporte === "formulario")) || (literal === "literal_b" && (reporte === "grupo" || reporte === "variacion_grupo" || reporte === "facturacion" || reporte === "consolidado" || reporte === "estado" || reporte === "auditoria" || reporte === "formulario"))) && !ano)}
                title={
                  ((literal === "linea_base" && (reporte === "toneladas" || reporte === "rangos" || reporte === "facturacion")) ||
                   (literal === "literal_b" && (reporte === "grupo" || reporte === "variacion_grupo" || reporte === "facturacion" || reporte === "consolidado")))
                    ? "Para estos reportes solo se requiere año"
                    : "Complete todos los campos requeridos"
                }
              >
                Buscar
              </button>
              
              {/* Botón Exportar Excel */}
              {datosReporte && Array.isArray(datosReporte) && datosReporte.length > 0 && (
                <button
                  className="bg-green h-12 text-white font-bold uppercase text-xs px-4 py-2 rounded shadow hover:shadow-md outline-none focus:outline-none ease-linear transition-all duration-150"
                  onClick={exportarAExcel}
                  title="Exportar reporte a Excel"
                >
                  📊 Exportar Excel
                </button>
              )}

              {/* Botón Generar ZIP: Línea Base y Literal B, reporte Estado */}
              {(literal === "literal_b" || literal === "linea_base") && reporte === "estado" && Array.isArray(datosReporte) &&
                datosReporte.some((empresa) => empresa.estado?.toLowerCase().includes("finalizado")) && (
                <button
                  type="button"
                  className="pa-btn h-12 text-xs uppercase"
                  onClick={generarZipCartas}
                  disabled={generandoZip}
                  title={`Descargar las cartas de las empresas finalizadas del año ${anoConsultado}`}
                >
                  <i className={generandoZip ? "fas fa-spinner fa-spin" : "fas fa-file-archive"}></i>
                  {generandoZip ? "Generando..." : literal === "linea_base" ? "Generar ZIP Cartas" : "Generar ZIP"}
                </button>
              )}

              {/* Botón Generar ZIP Formatos: solo Línea Base, reporte Estado */}
              {literal === "linea_base" && reporte === "estado" && Array.isArray(datosReporte) && datosReporte.length > 0 && (
                <button
                  type="button"
                  className="pa-btn h-12 text-xs uppercase"
                  onClick={generarZipFormatos}
                  disabled={!!avanceFormatos}
                  title={`Descargar el PDF de cada vinculado del año ${anoConsultado}`}
                >
                  <i className={avanceFormatos ? "fas fa-spinner fa-spin" : "fas fa-file-pdf"}></i>
                  {avanceFormatos ? `Generando ${avanceFormatos}` : "Generar ZIP Formatos"}
                </button>
              )}
            </div>
          </div>
          
          {/* Consolidado: vista específica */}
          {reporte === 'consolidado' && (
            <div className="mt-8">
              {cargandoConsolidado && (
                <div className="text-center py-8">
                  <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                  <p className="mt-2">Construyendo consolidado...</p>
                </div>
              )}
              {!cargandoConsolidado && literal === 'linea_base' && consolidadoF && (
                <>
                  <div className="flex justify-end mb-4">
                    <button
                      onClick={exportarAExcel}
                      className="bg-green h-12 text-white font-bold uppercase text-xs px-4 py-2 rounded shadow hover:shadow-md outline-none focus:outline-none ease-linear transition-all duration-150"
                      title="Exportar consolidado a Excel"
                    >
                      📊 Exportar Excel
                    </button>
                  </div>
                  <ConsolidadoF datosRaw={consolidadoF.datosRaw} />
                </>
              )}
              {!cargandoConsolidado && literal === 'literal_b' && consolidadoB && (
                <>
                  <div className="flex justify-end mb-4">
                    <button
                      onClick={exportarAExcel}
                      className="bg-green h-12 text-white font-bold uppercase text-xs px-4 py-2 rounded shadow hover:shadow-md outline-none focus:outline-none ease-linear transition-all duration-150"
                      title="Exportar consolidado a Excel"
                    >
                      📊 Exportar Excel
                    </button>
                  </div>
                  <ConsolidadoB filas={consolidadoB.filas} total={consolidadoB.total} año={consolidadoB.año} />
                </>
              )}
            </div>
          )}

          {/* Gráficas (antes de las tablas) */}
          {datosReporte && Array.isArray(datosReporte) && datosReporte.length > 0 && (
            <>
            <div id="chart-container" className="chart-container">
              {generateChart()}
            </div>
            <div id="dynamic-chart-container" className="chart-container">
              {(() => {
                const chart = getChartData();
                if (!chart) return null;
                
                // Gráficos duales para rangos
                if (chart.type === 'dual' && chart.charts) {
                  return (
                    <div className="mt-8 space-y-8">
                      {chart.charts.map((chartConfig, index) => (
                        <div key={index} className="flex justify-center">
                          <div style={{ maxWidth: 600, width: '100%' }}>
                            <h4 className="text-center font-semibold mb-4 text-gray-700">
                              {chartConfig.title}
                            </h4>
                            {chartConfig.type === 'bar' ? (
                              <Bar data={chartConfig.data} options={chartConfig.options} height={120} />
                            ) : chartConfig.type === 'line' ? (
                              <Line data={chartConfig.data} options={chartConfig.options} height={120} />
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                }
              
              if (chart.type === 'bar') {
                return (
                  <div className="mt-8 flex justify-center">
                    <div style={{ maxWidth: 350, width: '100%' }}>
                      <Bar data={chart.data} options={chart.options} height={180} />
                    </div>
                  </div>
                );
              }
              
              // Para otros tipos de gráficos (pie, bar, etc.)
              if (chart.type === 'pie') {
                return (
                  <div className="mt-8 flex justify-center">
                    <div style={{ maxWidth: 350, width: '100%' }}>
                      <Pie data={chart.data} options={chart.options} height={180} />
                    </div>
                  </div>
                );
              }
              
              // Progress bar para meta
              if (reporte === 'meta') {
                // Ejemplo de datos de avance
                const metas = [
                  { nombre: 'Meta 1', avance: 80 },
                  { nombre: 'Meta 2', avance: 60 },
                  { nombre: 'Meta 3', avance: 95 },
                ];
                return (
                  <div className="mt-8 space-y-4">
                    {metas.map((meta, idx) => (
                      <div key={meta.nombre}>
                        <div className="flex justify-between mb-1">
                          <span className="text-sm font-medium text-blueGray-700">{meta.nombre}</span>
                          <span className="text-sm font-medium text-blueGray-700">{meta.avance}%</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-4">
                          <div
                            className="bg-blue-500 h-4 rounded-full transition-all duration-500"
                            style={{ width: `${meta.avance}%` }}
                          ></div>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              }
              
              return null;
            })()}
            </div>
            </>
          )}

          {generandoFormulario && (
            <div className="pa-loading" role="alertdialog" aria-live="polite" aria-label="Generando Excel">
              <div className="pa-loading__box">
                <div className="pa-loading__spinner" />
                <p className="pa-loading__title">Generando Excel…</p>
                <p className="pa-loading__file">Informe_Registro_Formulario_{literal === 'linea_base' ? 'Linea_Base' : 'Literal_B'}_{ano}.xlsx</p>
                <p className="pa-loading__hint">Esto puede tardar unos segundos. No cierres esta ventana.</p>
              </div>
            </div>
          )}

          {/* Tabla de datos del reporte */}
          {datosReporte && Array.isArray(datosReporte) && datosReporte.length > 0 && (
            <>
            {reporte === 'auditoria' ? (
              (() => {
                const columnas = columnasAuditoria(datosReporte);
                const { datos, totalResultados, totalPaginas } = filtrarYPaginarAuditoria(datosReporte);
                return (
                  <div className="mt-8">
                    <h3 className="text-lg font-semibold mb-4 text-center">
                      Auditoría de {literal === 'literal_b' ? 'Literal B' : 'Línea Base'} - {anoConsultado}
                    </h3>
                    <div className="mb-4 flex flex-wrap justify-between items-center gap-4">
                      <div className="flex items-center gap-2">
                        <label className="text-sm">Mostrar:</label>
                        <select
                          value={filasPorPagina}
                          onChange={(e) => { setFilasPorPagina(Number(e.target.value)); setPaginaActual(1); }}
                          className="border border-gray-300 rounded px-2 py-1 text-sm"
                        >
                          <option value={5}>5</option>
                          <option value={10}>10</option>
                          <option value={25}>25</option>
                          <option value={50}>50</option>
                        </select>
                        <span className="text-sm">resultados</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="text-sm">Buscar:</label>
                        <input
                          type="text"
                          value={busquedaTabla}
                          onChange={handleBusquedaChange}
                          className="border border-gray-300 rounded px-3 py-1 text-sm"
                          placeholder="Buscar en cualquier campo..."
                        />
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse border border-gray-300 text-sm">
                        <thead>
                          <tr className="bg-blue-100">
                            {columnas.map((c) => (
                              <th key={c} className="border border-gray-300 px-3 py-2 text-left font-semibold" style={{ minWidth: anchoColumnaAuditoria(c, datosReporte) }}>{etiquetaColumnaAuditoria(c)}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {datos.map((fila, i) => (
                            <tr key={i} className="hover:bg-gray-50">
                              {columnas.map((c) => (
                                <td key={c} className="border border-gray-300 px-3 py-2 align-top" style={{ whiteSpace: 'pre-line', minWidth: anchoColumnaAuditoria(c, datosReporte), lineHeight: 1.5 }}>{/^https?:\/\//i.test(String(fila[c] ?? '')) ? (
                                  <a href={String(fila[c])} target="_blank" rel="noopener noreferrer" className="text-blue-600 underline break-all">Abrir carta</a>
                                ) : valorAuditoria(c, fila[c])}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="mt-4 flex flex-wrap justify-between items-center gap-4">
                      <div className="text-sm text-gray-600">
                        Mostrando {datos.length === 0 ? 0 : ((paginaActual - 1) * filasPorPagina) + 1} a{' '}
                        {Math.min(paginaActual * filasPorPagina, totalResultados)} de {totalResultados} resultados
                      </div>
                      {totalPaginas > 1 && (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setPaginaActual(Math.max(1, paginaActual - 1))}
                            disabled={paginaActual === 1}
                            className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                          >
                            Anterior
                          </button>
                          <span className="text-sm">Página {paginaActual} de {totalPaginas}</span>
                          <button
                            onClick={() => setPaginaActual(Math.min(totalPaginas, paginaActual + 1))}
                            disabled={paginaActual === totalPaginas}
                            className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                          >
                            Siguiente
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()
            ) : reporte === 'toneladas' && literal === 'linea_base' ? (
              // Tabla especializada para comparación de toneladas
              (() => {
                const datosProcesados = procesarDatosToneladas();
                
                if (!datosProcesados) {
                  return <div className="mt-8 p-4 bg-red-100 text-red-700 rounded">
                    No se pudieron procesar los datos de toneladas
                  </div>;
                }
                
                const { empresasComparacion, anosDisponiblesOrdenados } = datosProcesados;
                const { datos, totalResultados, totalPaginas } = filtrarYPaginarDatos(empresasComparacion);
                
                return (
                  <div className="mt-8">
                    <h3 className="text-lg font-semibold mb-4 text-center">
                      Comparación de Toneladas Reportadas
                    </h3>
                    
                    {/* Controles de la tabla */}
                    <div className="mb-4 flex flex-wrap justify-between items-center gap-4">
                      <div className="flex items-center gap-2">
                        <label className="text-sm">Mostrar:</label>
                        <select
                          value={filasPorPagina}
                          onChange={(e) => {setFilasPorPagina(Number(e.target.value)); setPaginaActual(1);}}
                          className="border border-gray-300 rounded px-2 py-1 text-sm"
                        >
                          <option value={5}>5</option>
                          <option value={10}>10</option>
                          <option value={25}>25</option>
                          <option value={50}>50</option>
                        </select>
                        <span className="text-sm">resultados</span>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        <label className="text-sm">Buscar:</label>
                        <input
                          type="text"
                          value={busquedaTabla}
                          onChange={handleBusquedaChange}
                          className="border border-gray-300 rounded px-3 py-1 text-sm"
                          placeholder="Empresa, NIT o Ciudad..."
                        />
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full border border-gray-300">
                        <thead>
                          <tr className="bg-gray-100 text-center">
                            <th className="px-4 py-2 border">Empresa</th>
                            <th className="px-4 py-2 border">NIT</th>
                            <th className="px-4 py-2 border">Ciudad</th>
                            {anosDisponiblesOrdenados.map(year => (
                              <th key={year} className="px-4 py-2 border">
                                Toneladas {year}
                              </th>
                            ))}
                            {anosDisponiblesOrdenados.length >= 2 && (
                              <th className="px-4 py-2 border">% Cambio</th>
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          {datos.map((empresa, index) => {
                            let cambio = null;
                            let colorCambio = '';
                            let iconoCambio = '';
                            
                            if (anosDisponiblesOrdenados.length >= 2) {
                              const anoAnterior = anosDisponiblesOrdenados[0].toString();
                              const anoActual = anosDisponiblesOrdenados[1].toString();
                              const valorAnterior = empresa.toneladas[anoAnterior];
                              const valorActual = empresa.toneladas[anoActual];
                              
                              cambio = calcularCambioPorcentual(valorAnterior, valorActual);
                              
                              if (cambio > 0) {
                                colorCambio = 'bg-emerald-50 text-emerald-500 border border-emerald-200';
                                iconoCambio = 'fas fa-caret-up'; // Flecha simple arriba
                              } else if (cambio < 0) {
                                colorCambio = 'bg-red-50 text-red-500 border border-red-200';
                                iconoCambio = 'fas fa-caret-down'; // Flecha simple abajo
                              } else {
                                colorCambio = 'bg-amber-50 text-amber-500 border border-amber-200';
                                iconoCambio = 'fas fa-minus'; // Sin cambio
                              }
                            }
                            
                            return (
                              <tr key={index} className="text-center hover:bg-gray-50">
                                <td className="px-4 py-2 border font-medium">
                                  {empresa.nombre}
                                </td>
                                <td className="px-4 py-2 border">{empresa.nit}</td>
                                <td className="px-4 py-2 border">{empresa.ciudad}</td>
                                {anosDisponiblesOrdenados.map(year => (
                                  <td key={year} className="px-4 py-2 border">
                                    {formatearNumero(empresa.toneladas[year.toString()])}
                                  </td>
                                ))}
                                {cambio !== null && (
                                  <td className="px-4 py-2 border">
                                    <div className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold shadow-sm ${colorCambio}`}>
                                      <i 
                                        className={`${iconoCambio} text-base`}
                                        title={cambio > 0 ? 'Aumentó' : cambio < 0 ? 'Disminuyó' : 'Se mantuvo igual'}
                                      ></i>
                                      <span className="font-mono">
                                        {cambio > 0 ? '+' : ''}{cambio.toFixed(1)}%
                                      </span>
                                    </div>
                                  </td>
                                )}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Información de paginación y controles */}
                    <div className="mt-4 flex flex-wrap justify-between items-center gap-4">
                      <div className="text-sm text-gray-600">
                        Mostrando {datos.length === 0 ? 0 : ((paginaActual - 1) * filasPorPagina) + 1} a{' '}
                        {Math.min(paginaActual * filasPorPagina, totalResultados)} de {totalResultados} resultados
                      </div>
                      
                      {/* Controles de paginación */}
                      {totalPaginas > 1 && (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setPaginaActual(Math.max(1, paginaActual - 1))}
                            disabled={paginaActual === 1}
                            className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                          >
                            Anterior
                          </button>
                          
                          <div className="flex gap-1">
                            {Array.from({ length: Math.min(5, totalPaginas) }, (_, i) => {
                              let pageNum;
                              if (totalPaginas <= 5) {
                                pageNum = i + 1;
                              } else {
                                const start = Math.max(1, paginaActual - 2);
                                const end = Math.min(totalPaginas, start + 4);
                                pageNum = start + i;
                                if (pageNum > end) return null;
                              }
                              
                              return (
                                <button
                                  key={pageNum}
                                  onClick={() => setPaginaActual(pageNum)}
                                  className={`px-3 py-1 border text-sm rounded ${
                                    paginaActual === pageNum
                                      ? 'bg-blue-500 text-white border-blue-500'
                                      : 'border-gray-300 hover:bg-gray-50'
                                  }`}
                                >
                                  {pageNum}
                                </button>
                              );
                            })}
                          </div>
                          
                          <button
                            onClick={() => setPaginaActual(Math.min(totalPaginas, paginaActual + 1))}
                            disabled={paginaActual === totalPaginas}
                            className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                          >
                            Siguiente
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()
            ) : reporte === 'rangos' && literal === 'linea_base' ? (
              // Tabla especializada para rangos de toneladas
              <div className="mt-8">
                <h3 className="text-lg font-semibold mb-4 text-center">
                  Clasificación por Rangos de Toneladas - Año {ano}
                </h3>
                
                {cargandoRangos ? (
                  <div className="text-center py-8">
                    <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                    <p className="mt-2">Procesando clasificación de rangos...</p>
                  </div>
                ) : !datosRangos ? (
                  <div className="text-center py-8 text-red-600">
                    <p>Error al procesar los datos de rangos</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse border border-gray-300">
                      <thead>
                        <tr className="bg-blue-100">
                          <th className="border border-gray-300 px-4 py-3 text-left font-semibold">Rango (Toneladas)</th>
                          <th className="border border-gray-300 px-4 py-3 text-center font-semibold">N° Empresas</th>
                          <th className="border border-gray-300 px-4 py-3 text-center font-semibold">Porcentaje</th>
                        </tr>
                      </thead>
                      <tbody>
                        {datosRangos.map((item, index) => (
                          <tr 
                            key={index} 
                            className={`${item.isTotal ? 'bg-yellow-100 font-bold' : 'hover:bg-gray-50'}`}
                          >
                            <td className="border border-gray-300 px-4 py-3">
                              {item.rango}
                            </td>
                            <td className="border border-gray-300 px-4 py-3 text-center">
                              {item.numeroEmpresas}
                            </td>
                            <td className="border border-gray-300 px-4 py-3 text-center">
                              {item.porcentaje}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : reporte === 'estado' && literal === 'linea_base' ? (
              (() => {
                const { datos, totalResultados, totalPaginas } = filtrarYPaginarDatosEstado(datosReporte);
                
                // Calcular porcentaje de empresas finalizadas
                const empresasFinalizadas = datosReporte.filter(empresa => 
                  empresa.estado?.toLowerCase().includes('finalizado')
                ).length;
                const totalEmpresas = datosReporte.length;
                const porcentajeFinalizado = totalEmpresas > 0 ? ((empresasFinalizadas / totalEmpresas) * 100).toFixed(1) : 0;
                
                return (
                  <div className="mt-8">
                    <h3 className="text-lg font-semibold mb-6 text-center">
                      Estado de Línea Base
                    </h3>
                    
                    {/* Progress Bar de Empresas Finalizadas */}
                    <div className="mb-6 bg-gray-50 p-4 rounded-lg">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-sm font-medium text-gray-700">
                          Progreso de Finalización
                        </span>
                        <span className="text-sm font-bold text-green-600">
                          {empresasFinalizadas} de {totalEmpresas} empresas ({porcentajeFinalizado}%)
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-3">
                        <div
                          className="bg-green-500 h-3 rounded-full transition-all duration-500"
                          style={{ width: `${porcentajeFinalizado}%` }}
                        ></div>
                      </div>
                    </div>

                    {/* Controles de la tabla */}
                    <div className="mb-4 flex flex-wrap justify-between items-center gap-4">
                      <div className="flex items-center gap-2">
                        <label className="text-sm">Mostrar:</label>
                        <select
                          value={filasPorPagina}
                          onChange={(e) => {setFilasPorPagina(Number(e.target.value)); setPaginaActual(1);}}
                          className="border border-gray-300 rounded px-2 py-1 text-sm"
                        >
                          <option value={5}>5</option>
                          <option value={10}>10</option>
                          <option value={25}>25</option>
                          <option value={50}>50</option>
                        </select>
                        <span className="text-sm">resultados</span>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        <label className="text-sm">Buscar:</label>
                        <input
                          type="text"
                          value={busquedaTabla}
                          onChange={handleBusquedaChange}
                          className="border border-gray-300 rounded px-3 py-1 text-sm"
                          placeholder="Empresa, NIT, Correo o Estado..."
                        />
                      </div>
                    </div>
                
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse border border-gray-300">
                        <thead>
                          <tr className="bg-blue-100">
                            <th className="border border-gray-300 px-4 py-3 text-left font-semibold">Empresa</th>
                            <th className="border border-gray-300 px-4 py-3 text-center font-semibold">NIT</th>
                            <th className="border border-gray-300 px-4 py-3 text-center font-semibold">Correo Facturación</th>
                            <th className="border border-gray-300 px-4 py-3 text-center font-semibold">Estado</th>
                            <th className="border border-gray-300 px-4 py-3 text-center font-semibold">Acción</th>
                            <th className="border border-gray-300 px-4 py-3 text-center font-semibold">Documento Adjunto</th>
                            <th className="border border-gray-300 px-4 py-3 text-center font-semibold">Registro Formatos</th>
                          </tr>
                        </thead>
                        <tbody>
                          {datos.map((empresa, index) => {
                            // Función para obtener el color del estado
                            const getEstadoColor = (estado) => {
                              if (!estado) return 'bg-gray-100 text-gray-600';
                              const estadoLower = estado.toLowerCase();
                              if (estadoLower.includes('finalizado')) return 'bg-green-100 text-green-800';
                              if (estadoLower.includes('firmado')) return 'bg-green-100 text-green-800';
                              if (estadoLower.includes('guardado')) return 'bg-blue-100 text-blue-800';
                              if (estadoLower.includes('pendiente')) return 'bg-yellow-100 text-yellow-800';
                              if (estadoLower.includes('aprobado')) return 'bg-emerald-100 text-emerald-800';
                              if (estadoLower.includes('rechazado')) return 'bg-red-100 text-red-800';
                              return 'bg-gray-100 text-gray-600';
                            };
                            
                            // Verificar si tiene documento adjunto (carta firmada)
                            const tieneDocumento = empresa.urlDoc || empresa.urldoc || empresa.cartaFirmada;
                            const esFinalizadoOFirmado = empresa.estado?.toLowerCase().includes('finalizado') || 
                                                          empresa.estado?.toLowerCase().includes('firmado');
                            
                            // Construir URL completa para el documento
                            const urlDocumento = tieneDocumento 
                              ? (tieneDocumento.startsWith('http') 
                                  ? tieneDocumento 
                                  : `${API_BASE_URL}${tieneDocumento}`)
                              : null;

                            return (
                              <tr key={index} className="hover:bg-gray-50">
                                <td className="border border-gray-300 px-4 py-3 font-medium">
                                  {empresa.nombre || 'N/A'}
                                </td>
                                <td className="border border-gray-300 px-4 py-3 text-center">
                                  {empresa.nit || 'N/A'}
                                </td>
                                <td className="border border-gray-300 px-4 py-3 text-center">
                                  {empresa.correo_facturacion || empresa.correoFacturacion || 'N/A'}
                                </td>
                                <td className="border border-gray-300 px-4 py-3 text-center">
                                  <span className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${getEstadoColor(empresa.estado)}`}>
                                    {empresa.estado || 'Sin estado'}
                                  </span>
                                </td>
                                <td className="border border-gray-300 px-4 py-3 text-center">
                                  <button
                                    type="button"
                                    onClick={() => abrirEditarEstado(empresa)}
                                    className="pa-btn-edit"
                                  >
                                    <i className="fas fa-pen" aria-hidden="true"></i> Editar
                                  </button>
                                </td>
                                <td className="border border-gray-300 px-4 py-3 text-center">
                                  {urlDocumento ? (
                                    <a
                                      href={urlDocumento}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-800 font-medium"
                                    >
                                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                      </svg>
                                      Ver Carta
                                    </a>
                                  ) : esFinalizadoOFirmado ? (
                                    <span className="text-yellow-600 text-sm italic">Sin documento</span>
                                  ) : (
                                    <span className="text-gray-400 text-sm">-</span>
                                  )}
                                </td>
                                <td className="border border-gray-300 px-4 py-3 text-center">
                                  <button
                                    type="button"
                                    className="pa-btn-edit"
                                    onClick={() => descargarFormato(empresa)}
                                    disabled={!empresa.idInformacionF || descargandoFormato !== null}
                                  >
                                    <i className={descargandoFormato === empresa.idInformacionF ? "fas fa-spinner fa-spin" : "fas fa-file-pdf"} aria-hidden="true"></i>
                                    {descargandoFormato === empresa.idInformacionF ? "Generando..." : "Descargar"}
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Información de paginación y controles */}
                    <div className="mt-4 flex flex-wrap justify-between items-center gap-4">
                      <div className="text-sm text-gray-600">
                        Mostrando {datos.length === 0 ? 0 : ((paginaActual - 1) * filasPorPagina) + 1} a{' '}
                        {Math.min(paginaActual * filasPorPagina, totalResultados)} de {totalResultados} resultados
                        {busquedaTabla && ` (filtrado de ${totalEmpresas} total)`}
                      </div>
                      
                      {/* Controles de paginación */}
                      {totalPaginas > 1 && (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setPaginaActual(Math.max(1, paginaActual - 1))}
                            disabled={paginaActual === 1}
                            className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                          >
                            Anterior
                          </button>
                          
                          <div className="flex gap-1">
                            {Array.from({ length: Math.min(5, totalPaginas) }, (_, i) => {
                              let pageNum;
                              if (totalPaginas <= 5) {
                                pageNum = i + 1;
                              } else {
                                const start = Math.max(1, paginaActual - 2);
                                const end = Math.min(totalPaginas, start + 4);
                                pageNum = start + i;
                                if (pageNum > end) return null;
                              }
                              
                              return (
                                <button
                                  key={pageNum}
                                  onClick={() => setPaginaActual(pageNum)}
                                  className={`px-3 py-1 border text-sm rounded ${
                                    paginaActual === pageNum
                                      ? 'bg-blue-500 text-white border-blue-500'
                                      : 'border-gray-300 hover:bg-gray-50'
                                  }`}
                                >
                                  {pageNum}
                                </button>
                              );
                            })}
                          </div>
                          
                          <button
                            onClick={() => setPaginaActual(Math.min(totalPaginas, paginaActual + 1))}
                            disabled={paginaActual === totalPaginas}
                            className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                          >
                            Siguiente
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()
            ) : reporte === 'grupo' && literal === 'literal_b' ? (
              // Tabla especializada para reporte de grupos de Literal B
              (() => {
                const { datos, totalResultados, totalPaginas } = filtrarYPaginarDatos(datosReporte);
                
                return (
                  <div className="mt-8">
                    <h3 className="text-lg font-semibold mb-4 text-center">
                      Reporte por Grupos - Literal B - Año {ano}
                    </h3>
                    
                    {/* Controles de la tabla */}
                    <div className="mb-4 flex flex-wrap justify-between items-center gap-4">
                      <div className="flex items-center gap-2">
                        <label className="text-sm">Mostrar:</label>
                        <select
                          value={filasPorPagina}
                          onChange={(e) => {setFilasPorPagina(Number(e.target.value)); setPaginaActual(1);}}
                          className="border border-gray-300 rounded px-2 py-1 text-sm"
                        >
                          <option value={5}>5</option>
                          <option value={10}>10</option>
                          <option value={25}>25</option>
                          <option value={50}>50</option>
                        </select>
                        <span className="text-sm">resultados</span>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        <label className="text-sm">Buscar:</label>
                        <input
                          type="text"
                          value={busquedaTabla}
                          onChange={handleBusquedaChange}
                          className="border border-gray-300 rounded px-3 py-1 text-sm"
                          placeholder="Empresa, NIT o Grupo..."
                        />
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse border border-gray-300">
                        <thead>
                          <tr className="bg-blue-100">
                            <th className="border border-gray-300 px-4 py-3 text-left font-semibold">Empresa</th>
                            <th className="border border-gray-300 px-4 py-3 text-center font-semibold">NIT</th>
                            <th className="border border-gray-300 px-4 py-3 text-center font-semibold">Año</th>
                            <th className="border border-gray-300 px-4 py-3 text-center font-semibold">Grupo</th>
                          </tr>
                        </thead>
                        <tbody>
                          {datos.map((empresa, index) => (
                            <tr key={index} className="hover:bg-gray-50">
                              <td className="border border-gray-300 px-4 py-3 font-medium">
                                {empresa.nombre || 'N/A'}
                              </td>
                              <td className="border border-gray-300 px-4 py-3 text-center">
                                {empresa.nit || 'N/A'}
                              </td>
                              <td className="border border-gray-300 px-4 py-3 text-center">
                                {empresa.ano || ano}
                              </td>
                              <td className="border border-gray-300 px-4 py-3 text-center">
                                <span className="inline-block px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
                                  {empresa.grupo || 'Sin grupo'}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Información de paginación y controles */}
                    <div className="mt-4 flex flex-wrap justify-between items-center gap-4">
                      <div className="text-sm text-gray-600">
                        Mostrando {datos.length === 0 ? 0 : ((paginaActual - 1) * filasPorPagina) + 1} a{' '}
                        {Math.min(paginaActual * filasPorPagina, totalResultados)} de {totalResultados} resultados
                      </div>
                      
                      {/* Controles de paginación */}
                      {totalPaginas > 1 && (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setPaginaActual(Math.max(1, paginaActual - 1))}
                            disabled={paginaActual === 1}
                            className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                          >
                            Anterior
                          </button>
                          
                          <div className="flex gap-1">
                            {Array.from({ length: Math.min(5, totalPaginas) }, (_, i) => {
                              let pageNum;
                              if (totalPaginas <= 5) {
                                pageNum = i + 1;
                              } else {
                                const start = Math.max(1, paginaActual - 2);
                                const end = Math.min(totalPaginas, start + 4);
                                pageNum = start + i;
                                if (pageNum > end) return null;
                              }
                              
                              return (
                                <button
                                  key={pageNum}
                                  onClick={() => setPaginaActual(pageNum)}
                                  className={`px-3 py-1 border text-sm rounded ${
                                    paginaActual === pageNum
                                      ? 'bg-blue-500 text-white border-blue-500'
                                      : 'border-gray-300 hover:bg-gray-50'
                                  }`}
                                >
                                  {pageNum}
                                </button>
                              );
                            })}
                          </div>
                          
                          <button
                            onClick={() => setPaginaActual(Math.min(totalPaginas, paginaActual + 1))}
                            disabled={paginaActual === totalPaginas}
                            className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                          >
                            Siguiente
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()
            ) : reporte === 'variacion_grupo' && literal === 'literal_b' ? (
              // Variación de grupo: tabla resumen y gráfica de barras apiladas
              (() => {
                const rows = Array.isArray(datosReporte) ? datosReporte : [];
                return (
                  <div className="mt-8">
                    <h3 className="text-lg font-semibold mb-4 text-center">
                      {ano ? (
                        <>Variación de Grupo - Comparación {parseInt(ano,10) - 1} vs {ano}</>
                      ) : 'Variación de Grupo'}
                    </h3>
                    <div id="variacion-chart-container" className="mb-8">
                      <h4 className="text-md font-semibold mb-2 text-center">Movimientos por Grupo</h4>
                      {(() => {
                        const labels = rows.map(d => d.grupo);
                        const data = {
                          labels,
                          datasets: [
                            { label: 'Se mantienen', data: rows.map(d => d.seMantienen), backgroundColor: 'rgba(107, 114, 128, 0.7)' },
                            { label: 'Suben', data: rows.map(d => d.suben), backgroundColor: 'rgba(34, 197, 94, 0.7)' },
                            { label: 'Bajan', data: rows.map(d => d.bajan), backgroundColor: 'rgba(239, 68, 68, 0.7)' },
                          ]
                        };
                        return (
                          <Bar data={data} options={{
                            responsive: true,
                            plugins: { legend: { position: 'bottom' } },
                            scales: { x: { stacked: true }, y: { beginAtZero: true, stacked: true } }
                          }} />
                        );
                      })()}
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse border border-gray-300">
                        <thead>
                          <tr className="bg-blue-100">
                            <th className="border border-gray-300 px-4 py-3 text-left font-semibold">Grupo</th>
                            <th className="border border-gray-300 px-4 py-3 text-center font-semibold">Año {ano ? (parseInt(ano,10) - 1) : ''}</th>
                            <th className="border border-gray-300 px-4 py-3 text-center font-semibold">Año {ano}</th>
                            <th className="border border-gray-300 px-4 py-3 text-center font-semibold">Se mantienen</th>
                            <th className="border border-gray-300 px-4 py-3 text-center font-semibold">Suben</th>
                            <th className="border border-gray-300 px-4 py-3 text-center font-semibold">Bajan</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((r, idx) => (
                            <tr key={idx} className="hover:bg-gray-50">
                              <td className="border border-gray-300 px-4 py-3 font-medium">{r.grupo}</td>
                              <td className="border border-gray-300 px-4 py-3 text-center">{r.ano1}</td>
                              <td className="border border-gray-300 px-4 py-3 text-center">{r.ano2}</td>
                              <td className="border border-gray-300 px-4 py-3 text-center">{r.seMantienen}</td>
                              <td className="border border-gray-300 px-4 py-3 text-center">{r.suben}</td>
                              <td className="border border-gray-300 px-4 py-3 text-center">{r.bajan}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()
            ) : reporte === 'facturacion' && literal === 'literal_b' ? (
              // Tabla de facturación por Grupo - Literal B
              <div className="mt-8">
                <h3 className="text-lg font-semibold mb-4 text-center">
                  Facturación por Grupo - Año {ano}
                </h3>
                {cargandoFacturacion ? (
                  <div className="text-center py-8">Procesando facturación...</div>
                ) : !datosFacturacion ? (
                  <div className="text-center py-8 text-red-600">Sin datos para mostrar</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse border border-gray-300">
                      <thead>
                        <tr className="bg-blue-100">
                          <th className="border border-gray-300 px-4 py-3 text-left font-semibold">Grupo</th>
                          <th className="border border-gray-300 px-4 py-3 text-center font-semibold">Empresas</th>
                          <th className="border border-gray-300 px-4 py-3 text-center font-semibold">Toneladas</th>
                          <th className="border border-gray-300 px-4 py-3 text-center font-semibold">Valor Unitario</th>
                          <th className="border border-gray-300 px-4 py-3 text-center font-semibold">Facturación Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {datosFacturacion.map((item, idx) => (
                          <tr key={idx} className="hover:bg-gray-50">
                            <td className="border border-gray-300 px-4 py-3 font-medium">{item.grupo}</td>
                            <td className="border border-gray-300 px-4 py-3 text-center">{item.empresas}</td>
                            <td className="border border-gray-300 px-4 py-3 text-center">{Number(item.toneladas).toFixed(2)}</td>
                            <td className="border border-gray-300 px-4 py-3 text-center">{formatCOP(item.valor)}</td>
                            <td className="border border-gray-300 px-4 py-3 text-center font-semibold">{formatCOP(item.facturacion)}</td>
                          </tr>
                        ))}
                        <tr className="bg-yellow-100 font-bold">
                          <td className="border border-gray-300 px-4 py-3">TOTAL</td>
                          <td className="border border-gray-300 px-4 py-3 text-center">{datosFacturacion.reduce((a,b)=>a+(b.empresas||0),0)}</td>
                          <td className="border border-gray-300 px-4 py-3 text-center">{datosFacturacion.reduce((a,b)=>a+(b.toneladas||0),0).toFixed(2)}</td>
                          <td className="border border-gray-300 px-4 py-3 text-center">-</td>
                          <td className="border border-gray-300 px-4 py-3 text-center">{formatCOP(datosFacturacion.reduce((a,b)=>a+(b.facturacion||0),0))}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : reporte === 'facturacion' && literal === 'linea_base' ? (
              // Tabla de facturación por Rango - Línea Base
              <div className="mt-8">
                <h3 className="text-lg font-semibold mb-4 text-center">
                  Facturación por Rango - Año {ano}
                </h3>
                {cargandoFacturacion ? (
                  <div className="text-center py-8">Procesando facturación...</div>
                ) : !datosFacturacion ? (
                  <div className="text-center py-8 text-red-600">Sin datos para mostrar</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse border border-gray-300">
                      <thead>
                        <tr className="bg-blue-100">
                          <th className="border border-gray-300 px-4 py-3 text-left font-semibold">Rango</th>
                          <th className="border border-gray-300 px-4 py-3 text-center font-semibold">Empresas</th>
                          <th className="border border-gray-300 px-4 py-3 text-center font-semibold">Toneladas</th>
                          <th className="border border-gray-300 px-4 py-3 text-center font-semibold">Valor Unitario</th>
                          <th className="border border-gray-300 px-4 py-3 text-center font-semibold">Facturación Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {datosFacturacion.map((item, idx) => (
                          <tr key={idx} className="hover:bg-gray-50">
                            <td className="border border-gray-300 px-4 py-3 font-medium">{item.rango}</td>
                            <td className="border border-gray-300 px-4 py-3 text-center">{item.empresas}</td>
                            <td className="border border-gray-300 px-4 py-3 text-center">{Number(item.toneladas).toFixed(2)}</td>
                            <td className="border border-gray-300 px-4 py-3 text-center">{formatCOP(item.valor)}</td>
                            <td className="border border-gray-300 px-4 py-3 text-center font-semibold">{formatCOP(item.facturacion)}</td>
                          </tr>
                        ))}
                        <tr className="bg-yellow-100 font-bold">
                          <td className="border border-gray-300 px-4 py-3">TOTAL</td>
                          <td className="border border-gray-300 px-4 py-3 text-center">{datosFacturacion.reduce((a,b)=>a+(b.empresas||0),0)}</td>
                          <td className="border border-gray-300 px-4 py-3 text-center">{datosFacturacion.reduce((a,b)=>a+(b.toneladas||0),0).toFixed(2)}</td>
                          <td className="border border-gray-300 px-4 py-3 text-center">-</td>
                          <td className="border border-gray-300 px-4 py-3 text-center">{formatCOP(datosFacturacion.reduce((a,b)=>a+(b.facturacion||0),0))}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : reporte === 'estado' && literal === 'literal_b' ? (
              // Tabla especializada para estado de Literal B (similar a línea base)
              (() => {
                const { datos, totalResultados, totalPaginas } = filtrarYPaginarDatosEstado(datosReporte);
                
                // Calcular porcentaje de empresas aprobadas
                const empresasAprobadas = datosReporte.filter(empresa => 
                  empresa.estado?.toLowerCase().includes('aprobado')
                ).length;
                const totalEmpresas = datosReporte.length;
                const porcentajeAprobado = totalEmpresas > 0 ? ((empresasAprobadas / totalEmpresas) * 100).toFixed(1) : 0;
                
                return (
                  <div className="mt-8">
                    <h3 className="text-lg font-semibold mb-6 text-center">
                      Estado de Literal B
                    </h3>
                    
                    {/* Progress Bar de Empresas Aprobadas */}
                    <div className="mb-6 bg-gray-50 p-4 rounded-lg">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-sm font-medium text-gray-700">
                          Progreso de Aprobación
                        </span>
                        <span className="text-sm font-bold text-green-600">
                          {empresasAprobadas} de {totalEmpresas} empresas ({porcentajeAprobado}%)
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-3">
                        <div
                          className="bg-green-500 h-3 rounded-full transition-all duration-500"
                          style={{ width: `${porcentajeAprobado}%` }}
                        ></div>
                      </div>
                    </div>

                    {/* Controles de la tabla */}
                    <div className="mb-4 flex flex-wrap justify-between items-center gap-4">
                      <div className="flex items-center gap-2">
                        <label className="text-sm">Mostrar:</label>
                        <select
                          value={filasPorPagina}
                          onChange={(e) => {setFilasPorPagina(Number(e.target.value)); setPaginaActual(1);}}
                          className="border border-gray-300 rounded px-2 py-1 text-sm"
                        >
                          <option value={5}>5</option>
                          <option value={10}>10</option>
                          <option value={25}>25</option>
                          <option value={50}>50</option>
                        </select>
                        <span className="text-sm">resultados</span>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        <label className="text-sm">Buscar:</label>
                        <input
                          type="text"
                          value={busquedaTabla}
                          onChange={handleBusquedaChange}
                          className="border border-gray-300 rounded px-3 py-1 text-sm"
                          placeholder="Empresa, NIT, Correo o Estado..."
                        />
                      </div>
                    </div>
                
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse border border-gray-300">
                        <thead>
                          <tr className="bg-blue-100">
                            <th className="border border-gray-300 px-4 py-3 text-left font-semibold">Empresa</th>
                            <th className="border border-gray-300 px-4 py-3 text-center font-semibold">NIT</th>
                            <th className="border border-gray-300 px-4 py-3 text-center font-semibold">Correo Facturación</th>
                            <th className="border border-gray-300 px-4 py-3 text-center font-semibold">Estado</th>
                            <th className="border border-gray-300 px-4 py-3 text-center font-semibold">Acción</th>
                            <th className="border border-gray-300 px-4 py-3 text-center font-semibold">Documento Adjunto</th>
                          </tr>
                        </thead>
                        <tbody>
                          {datos.map((empresa, index) => {
                            // Función para obtener el color del estado
                            const getEstadoColor = (estado) => {
                              if (!estado) return 'bg-gray-100 text-gray-600';
                              const estadoLower = estado.toLowerCase();
                              if (estadoLower.includes('aprobado')) return 'bg-green-100 text-green-800';
                              if (estadoLower.includes('guardado')) return 'bg-blue-100 text-blue-800';
                              if (estadoLower.includes('pendiente')) return 'bg-yellow-100 text-yellow-800';
                              if (estadoLower.includes('rechazado')) return 'bg-red-100 text-red-800';
                              if (estadoLower.includes('iniciado')) return 'bg-gray-100 text-gray-800';
                              return 'bg-gray-100 text-gray-600';
                            };
                            
                            // Verificar si tiene documento adjunto (carta firmada)
                            const tieneDocumento = empresa.urlDoc || empresa.urldoc || empresa.cartaFirmada;
                            const esAprobado = empresa.estado?.toLowerCase().includes('aprobado');
                            
                            // Construir URL completa para el documento
                            const urlDocumento = tieneDocumento 
                              ? (tieneDocumento.startsWith('http') 
                                  ? tieneDocumento 
                                  : `${API_BASE_URL}${tieneDocumento}`)
                              : null;

                            return (
                              <tr key={index} className="hover:bg-gray-50">
                                <td className="border border-gray-300 px-4 py-3 font-medium">
                                  {empresa.nombre || 'N/A'}
                                </td>
                                <td className="border border-gray-300 px-4 py-3 text-center">
                                  {empresa.nit || 'N/A'}
                                </td>
                                <td className="border border-gray-300 px-4 py-3 text-center">
                                  {empresa.correo_facturacion || empresa.correoFacturacion || 'N/A'}
                                </td>
                                <td className="border border-gray-300 px-4 py-3 text-center">
                                  <span className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${getEstadoColor(empresa.estado)}`}>
                                    {empresa.estado || 'Sin estado'}
                                  </span>
                                </td>
                                <td className="border border-gray-300 px-4 py-3 text-center">
                                  <button
                                    type="button"
                                    onClick={() => abrirEditarEstado(empresa)}
                                    className="pa-btn-edit"
                                  >
                                    <i className="fas fa-pen" aria-hidden="true"></i> Editar
                                  </button>
                                </td>
                                <td className="border border-gray-300 px-4 py-3 text-center">
                                  {urlDocumento ? (
                                    <a
                                      href={urlDocumento}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-800 font-medium"
                                    >
                                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                      </svg>
                                      Ver Carta
                                    </a>
                                  ) : esAprobado ? (
                                    <span className="text-yellow-600 text-sm italic">Sin documento</span>
                                  ) : (
                                    <span className="text-gray-400 text-sm">-</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Información de paginación y controles */}
                    <div className="mt-4 flex flex-wrap justify-between items-center gap-4">
                      <div className="text-sm text-gray-600">
                        Mostrando {datos.length === 0 ? 0 : ((paginaActual - 1) * filasPorPagina) + 1} a{' '}
                        {Math.min(paginaActual * filasPorPagina, totalResultados)} de {totalResultados} resultados
                        {busquedaTabla && ` (filtrado de ${totalEmpresas} total)`}
                      </div>
                      
                      {/* Controles de paginación */}
                      {totalPaginas > 1 && (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setPaginaActual(Math.max(1, paginaActual - 1))}
                            disabled={paginaActual === 1}
                            className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                          >
                            Anterior
                          </button>
                          
                          <div className="flex gap-1">
                            {Array.from({ length: Math.min(5, totalPaginas) }, (_, i) => {
                              let pageNum;
                              if (totalPaginas <= 5) {
                                pageNum = i + 1;
                              } else {
                                const start = Math.max(1, paginaActual - 2);
                                const end = Math.min(totalPaginas, start + 4);
                                pageNum = start + i;
                                if (pageNum > end) return null;
                              }
                              
                              return (
                                <button
                                  key={pageNum}
                                  onClick={() => setPaginaActual(pageNum)}
                                  className={`px-3 py-1 border text-sm rounded ${
                                    paginaActual === pageNum
                                      ? 'bg-blue-500 text-white border-blue-500'
                                      : 'border-gray-300 hover:bg-gray-50'
                                  }`}
                                >
                                  {pageNum}
                                </button>
                              );
                            })}
                          </div>
                          
                          <button
                            onClick={() => setPaginaActual(Math.min(totalPaginas, paginaActual + 1))}
                            disabled={paginaActual === totalPaginas}
                            className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                          >
                            Siguiente
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()
            ) : reporte === 'estado' && literal === 'linea_base' ? (
              // Tabla especializada para estado de línea base
              (() => {
                const { datos, totalResultados, totalPaginas } = filtrarYPaginarDatosEstado(datosReporte);
                
                // Calcular porcentaje de empresas finalizadas
                const empresasFinalizadas = datosReporte.filter(empresa => 
                  empresa.estado?.toLowerCase().includes('finalizado')
                ).length;
                const totalEmpresas = datosReporte.length;
                const porcentajeFinalizado = totalEmpresas > 0 ? ((empresasFinalizadas / totalEmpresas) * 100).toFixed(1) : 0;
                
                return (
                  <div className="mt-8">
                    <h3 className="text-lg font-semibold mb-6 text-center">
                      Estado de Línea Base
                    </h3>
                    
                    {/* Progress Bar de Empresas Finalizadas */}
                    <div className="mb-6 bg-gray-50 p-4 rounded-lg">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-sm font-medium text-gray-700">
                          Progreso de Finalización
                        </span>
                        <span className="text-sm font-bold text-green-600">
                          {empresasFinalizadas} de {totalEmpresas} empresas ({porcentajeFinalizado}%)
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-3">
                        <div
                          className="bg-green-500 h-3 rounded-full transition-all duration-500"
                          style={{ width: `${porcentajeFinalizado}%` }}
                        ></div>
                      </div>
                    </div>

                    {/* Controles de la tabla */}
                    <div className="mb-4 flex flex-wrap justify-between items-center gap-4">
                      <div className="flex items-center gap-2">
                        <label className="text-sm">Mostrar:</label>
                        <select
                          value={filasPorPagina}
                          onChange={(e) => {setFilasPorPagina(Number(e.target.value)); setPaginaActual(1);}}
                          className="border border-gray-300 rounded px-2 py-1 text-sm"
                        >
                          <option value={5}>5</option>
                          <option value={10}>10</option>
                          <option value={25}>25</option>
                          <option value={50}>50</option>
                        </select>
                        <span className="text-sm">resultados</span>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        <label className="text-sm">Buscar:</label>
                        <input
                          type="text"
                          value={busquedaTabla}
                          onChange={handleBusquedaChange}
                          className="border border-gray-300 rounded px-3 py-1 text-sm"
                          placeholder="Empresa, NIT, Correo o Estado..."
                        />
                      </div>
                    </div>
                
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse border border-gray-300">
                        <thead>
                          <tr className="bg-blue-100">
                            <th className="border border-gray-300 px-4 py-3 text-left font-semibold">Empresa</th>
                            <th className="border border-gray-300 px-4 py-3 text-center font-semibold">NIT</th>
                            <th className="border border-gray-300 px-4 py-3 text-center font-semibold">Correo Facturación</th>
                            <th className="border border-gray-300 px-4 py-3 text-center font-semibold">Estado</th>
                          </tr>
                        </thead>
                        <tbody>
                          {datos.map((empresa, index) => {
                            // Función para obtener el color del estado
                            const getEstadoColor = (estado) => {
                              if (!estado) return 'bg-gray-100 text-gray-600';
                              const estadoLower = estado.toLowerCase();
                              if (estadoLower.includes('finalizado')) return 'bg-green-100 text-green-800';
                              if (estadoLower.includes('firmado')) return 'bg-green-100 text-green-800';
                              if (estadoLower.includes('guardado')) return 'bg-blue-100 text-blue-800';
                              if (estadoLower.includes('pendiente')) return 'bg-yellow-100 text-yellow-800';
                              if (estadoLower.includes('aprobado')) return 'bg-emerald-100 text-emerald-800';
                              if (estadoLower.includes('rechazado')) return 'bg-red-100 text-red-800';
                              return 'bg-gray-100 text-gray-600';
                            };

                            return (
                              <tr key={index} className="hover:bg-gray-50">
                                <td className="border border-gray-300 px-4 py-3 font-medium">
                                  {empresa.nombre || 'N/A'}
                                </td>
                                <td className="border border-gray-300 px-4 py-3 text-center">
                                  {empresa.nit || 'N/A'}
                                </td>
                                <td className="border border-gray-300 px-4 py-3 text-center">
                                  {empresa.correo_facturacion || empresa.correoFacturacion || 'N/A'}
                                </td>
                                <td className="border border-gray-300 px-4 py-3 text-center">
                                  <span className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${getEstadoColor(empresa.estado)}`}>
                                    {empresa.estado || 'Sin estado'}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Información de paginación y controles */}
                    <div className="mt-4 flex flex-wrap justify-between items-center gap-4">
                      <div className="text-sm text-gray-600">
                        Mostrando {datos.length === 0 ? 0 : ((paginaActual - 1) * filasPorPagina) + 1} a{' '}
                        {Math.min(paginaActual * filasPorPagina, totalResultados)} de {totalResultados} resultados
                        {busquedaTabla && ` (filtrado de ${totalEmpresas} total)`}
                      </div>
                      
                      {/* Controles de paginación */}
                      {totalPaginas > 1 && (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setPaginaActual(Math.max(1, paginaActual - 1))}
                            disabled={paginaActual === 1}
                            className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                          >
                            Anterior
                          </button>
                          
                          <div className="flex gap-1">
                            {Array.from({ length: Math.min(5, totalPaginas) }, (_, i) => {
                              let pageNum;
                              if (totalPaginas <= 5) {
                                pageNum = i + 1;
                              } else {
                                const start = Math.max(1, paginaActual - 2);
                                const end = Math.min(totalPaginas, start + 4);
                                pageNum = start + i;
                                if (pageNum > end) return null;
                              }
                              
                              return (
                                <button
                                  key={pageNum}
                                  onClick={() => setPaginaActual(pageNum)}
                                  className={`px-3 py-1 border text-sm rounded ${
                                    paginaActual === pageNum
                                      ? 'bg-blue-500 text-white border-blue-500'
                                      : 'border-gray-300 hover:bg-gray-50'
                                  }`}
                                >
                                  {pageNum}
                                </button>
                              );
                            })}
                          </div>
                          
                          <button
                            onClick={() => setPaginaActual(Math.min(totalPaginas, paginaActual + 1))}
                            disabled={paginaActual === totalPaginas}
                            className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                          >
                            Siguiente
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()
            ) : (
              // Tabla genérica para otros reportes
              <div className="mt-8 overflow-x-auto">
                <table className="w-full border border-gray-300">
                  <thead>
                    <tr className="bg-gray-100 text-center">
                      <th className="px-4 py-2 border">ID</th>
                      <th className="px-4 py-2 border">Cliente</th>
                      <th className="px-4 py-2 border">Datos</th>
                      <th className="px-4 py-2 border">Año</th>
                    </tr>
                  </thead>
                  <tbody>
                    {datosReporte.map((fila, index) => (
                      <tr key={index} className="text-center">
                        <td className="px-4 py-2 border">{index + 1}</td>
                        <td className="px-4 py-2 border">{fila.cliente || 'N/A'}</td>
                        <td className="px-4 py-2 border">{JSON.stringify(fila).substring(0, 50)}...</td>
                        <td className="px-4 py-2 border">{fila.ano || ano}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            
            
            </>
          )}
        </div>
      </div>
    </>
  );
}

Reportes.layout = Admin;