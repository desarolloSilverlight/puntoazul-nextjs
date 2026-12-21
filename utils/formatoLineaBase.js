// PDF "Registro Formatos" de Línea Base: todo lo que registró un vinculado, sin resumir.
import { API_BASE_URL } from "./config";

const AZUL = [10, 58, 82];
const MATERIALES = [
  ["Papel", "papel"],
  ["Metal Ferroso", "metal_ferrosos"],
  ["Metal No Ferroso", "metal_no_ferrososs"],
  ["Cartón", "carton"],
  ["Vidrio", "vidrios"],
];
const LIQUIDOS = ["PET Agua", "PET Otros", "PET", "HDPE", "PVC", "LDPE", "PP", "PS", "Otros"];
const PLASTICOS = ["PET", "HDPE", "PVC", "LDPE", "PP", "PS", "Otros"];

const EXCEPCIONES = {
  medicos: "Propósitos médicos",
  quimicos: "Químicos con riesgo a la salud humana o al medio ambiente",
  alimentos: "Alimentos, líquidos y bebidas de origen animal, por razones de asepsia o inocuidad",
  higiene: "Fines específicos que por razones de higiene o salud requieren bolsa",
  asistencia: "Uso del plástico en los establecimientos que brindan asistencia médica",
  impacto: "Los plásticos de un solo uso cuyos sustitutos tengan un impacto ambiental y humano mayor",
  residuos: "Empacar o envasar residuos peligrosos",
  reciclado: "Aquellos productos fabricados con 100% de materia reciclada",
  pitillos: "Pitillos adheridos a envases de hasta 300 ml con sistema de retención",
  no_aplica: "No Aplica",
};
const PROHIBICIONES = {
  bolsas_pago: "Bolsas de punto de pago (2024)",
  bolsas_publicidad: "Bolsas para publicidad, facturas y lavanderías (2024)",
  rollos_bolsas: "Rollos de bolsas vacías en comercios (2024)",
  mezcladores_pitillos: "Mezcladores y pitillos para bebidas (2024)",
  soportes_bombas: "Soportes plásticos para bombas de inflar (2024)",
  soportes_copitos: "Soportes plásticos de los hisopos flexibles (2024)",
  envases_liquidos: "Envases y bolsas para líquidos no preenvasados (2030)",
  platos_utensilios: "Platos, bandejas, cubiertos, vasos y guantes para comer (2030)",
  confeti_manteles: "Confeti, manteles y serpentinas (2030)",
  empaques_alimentos: "Empaques para comidas no preenvasadas (2030)",
  laminas_alimentos: "Láminas para servir o envolver alimentos (2030)",
  empaques_frutas: "Empaques para frutas, verduras y tubérculos frescos (2030)",
  adhesivos_etiquetas: "Adhesivos, etiquetas o distintivos en vegetales (2030)",
  no_aplica: "No Aplica",
};
const RETORNABLES_FILAS = [
  ["EERM", "(1) EERM"], ["EER", "(2) EER"], ["EENC", "(3) EENC"], ["EERI", "(4) EERI"], ["ER", "(5) ER"],
  ["EENC_EERI", "(EENC + EERI)"], ["MATERIAL_70", "Material con % mayor al 70%"],
  ["NINGUN_MATERIAL_70", "Ningún material con % mayor al 70%"], ["MATERIAL_1", "Material 1"],
  ["MATERIAL_2", "Material 2"], ["MATERIAL_3", "Material 3"], ["MULTIMATERIAL_N", "Multimaterial n"],
];
const RETORNABLES_COLUMNAS = [
  ["Peso total (ton)", "peso"], ["Papel", "papel"], ["Cartón", "carton"], ["Plástico rígido", "plasticoRig"],
  ["Plástico flexible", "platicoFlex"], ["Vidrio", "vidrio"], ["Metales ferrosos", "metal_ferrosos"],
  ["Metales no ferrosos", "metal_no_ferrososs"], ["Multimaterial 1", "multimaterial1"],
  ["Multimaterial n", "multimaterialn"], ["Descripción", "descripcion"],
];
const PREGUNTAS = [
  ["pregunta1", "¿La empresa realiza interna o externamente actividades de aprovechamiento de materiales? ¿Cuáles? ¿Cuenta con gestores para procesarlos?"],
  ["pregunta2", "¿La empresa realiza actividades de investigación y desarrollo para la innovación de empaques y envases o ecodiseño? ¿Cuáles?"],
  ["pregunta3", "¿La empresa realiza actividades de sensibilización o capacitación en gestión ambiental de residuos? ¿Cuáles?"],
  ["pregunta4", "¿Cuenta con gestores, recicladores de oficio o transformadores para la gestión de residuos de envases y empaques? ¿Cuáles?"],
  ["pregunta5", "¿Cuenta con un punto autogestionado?"],
  ["observaciones", "Observaciones"],
];

const numero = (v) => parseFloat(String(v ?? "").replace(",", ".")) || 0;
// Acepta objetos o texto JSON (a veces codificado dos veces)
const objeto = (v) => {
  let x = v;
  for (let i = 0; i < 2 && typeof x === "string"; i++) {
    try { x = JSON.parse(x); } catch { return {}; }
  }
  return x && typeof x === "object" ? x : {};
};
const texto = (v) => (v === null || v === undefined || v === "" ? "-" : String(v));
const fecha = (v) => (v ? String(v).slice(0, 10) : "-");

// Detalle completo de uno o de todos los vinculados del año (endpoint del back)
export async function pedirFormatos(ano, idInformacionF) {
  const response = await fetch(`${API_BASE_URL}/informacion-f/reporteFormatos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ano: parseInt(ano, 10), ...(idInformacionF ? { idInformacionF } : {}) }),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    const e = new Error(error?.message || `Error ${response.status}`);
    e.status = response.status;
    throw e;
  }
  const json = await response.json();
  return Array.isArray(json) ? json : json.data || [];
}

// Respaldo mientras el back no publique reporteFormatos: solo sirve para formularios no finalizados
export async function pedirFormatoConEndpointsActuales(idInformacionF) {
  const pedir = async (ruta) => {
    const r = await fetch(`${API_BASE_URL}/informacion-f/${ruta}/${idInformacionF}`);
    return r.ok ? r.json() : null;
  };
  const informacion = await pedir("getInformacion");
  if (!informacion) {
    throw new Error("El detalle de este formulario está en el histórico y requiere el nuevo endpoint del back (reporteFormatos).");
  }
  const [primarios, secundarios, plasticos, retornables, distribucionGeografica] = await Promise.all(
    ["getEmpaquesPrimarios", "getEmpaquesSecundarios", "getEmpaquesPlasticos", "getEnvasesRetornables", "getDistribucionGeografica"].map(pedir)
  );
  return { idInformacionF, informacion, primarios, secundarios, plasticos, retornables, distribucionGeografica };
}

export function nombreArchivoFormato(info, ano) {
  const limpio = `${info.nit || "sin-nit"}_${info.nombre || "vinculado"}`
    .replace(/[\\/:*?"<>|]+/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 90);
  return `${limpio}_LineaBase_${ano}.pdf`;
}

// fila: registro de la tabla Estado; detalle: respuesta del back. Devuelve el documento jsPDF.
export async function crearFormatoPdf(fila, detalle, ano) {
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const info = { ...fila, ...(detalle.informacion || {}) };
  let y = 14;

  const titulo = (t, tam = 13) => {
    if (y > 180) { doc.addPage(); y = 14; }
    doc.setFont("helvetica", "bold").setFontSize(tam).setTextColor(...AZUL);
    doc.text(t, 10, y);
    y += 3;
  };
  const tabla = (head, body, opciones = {}) => {
    autoTable(doc, {
      startY: y,
      margin: { left: 10, right: 10, bottom: 14 },
      head,
      body: body.length ? body : [[{ content: "Sin registros", colSpan: head[0].reduce((n, c) => n + (c.colSpan || 1), 0), styles: { halign: "center" } }]],
      theme: "grid",
      styles: { fontSize: 7.5, cellPadding: 1.4, overflow: "linebreak", valign: "middle" },
      headStyles: { fillColor: AZUL, textColor: 255, halign: "center" },
      ...opciones,
    });
    y = doc.lastAutoTable.finalY + 8;
  };

  doc.setFont("helvetica", "bold").setFontSize(16).setTextColor(...AZUL);
  doc.text(`Registro Formatos - Línea Base ${ano}`, 10, y);
  y += 6;
  doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(90);
  doc.text(`${texto(info.nombre)}  ·  NIT ${texto(info.nit)}  ·  Estado: ${texto(fila.estado)}`, 10, y);
  y += 8;

  titulo("Información sobre el vinculado");
  tabla(
    [["Campo", "Dato registrado"]],
    [
      ["Nombre o razón social", texto(info.nombre)],
      ["NIT", texto(info.nit)],
      ["Dirección", texto(info.direccion)],
      ["Ciudad", texto(info.ciudad)],
      ["País", texto(info.pais)],
      ["Correo de facturación", texto(info.correo_facturacion)],
      ["Persona de contacto", texto(info.persona_contacto)],
      ["Teléfono", texto(info.telefono)],
      ["Celular", texto(info.celular)],
      ["Cargo", texto(info.cargo)],
      ["Correo electrónico", texto(info.correo_electronico)],
      ["Fecha de diligenciamiento", fecha(info.fecha_diligenciamiento)],
      ["Año reportado", texto(info.ano_reportado)],
      ["Empresas representadas", texto(info.empresas)],
      ["Tipo de reporte", texto(info.tipo_reporte)],
    ],
    { columnStyles: { 0: { cellWidth: 60, fontStyle: "bold" } } }
  );

  // Empaques primarios y secundarios: gramos registrados y toneladas (gramos x unidades)
  const totales = {};
  [["Primarios", detalle.primarios || []], ["Secundarios", detalle.secundarios || []]].forEach(([nombre, productos]) => {
    totales[nombre] = MATERIALES.map(([, k]) => productos.reduce((s, p) => s + (numero(p[k]) * numero(p.unidades)) / 1e6, 0));
    titulo(`Empaques ${nombre.toLowerCase()} (gramos por unidad)`);
    tabla(
      [["No.", "Empresa titular", "Nombre producto", ...MATERIALES.map(([e]) => `${e} (g)`), "Multimaterial", "Unidades"]],
      productos.map((p, i) => [
        i + 1, texto(p.empresa), texto(p.nombre_producto),
        ...MATERIALES.map(([, k]) => texto(p[k])), texto(p.multimaterial), texto(p.unidades),
      ])
    );
  });

  titulo("Resumen Base (ton)");
  const general = MATERIALES.map((_, i) => totales.Primarios[i] + totales.Secundarios[i]);
  const suma = (a) => a.reduce((s, n) => s + n, 0);
  tabla(
    [["Resumen", ...MATERIALES.map(([e]) => e), "Total"]],
    [["Primarios", totales.Primarios], ["Secundarios", totales.Secundarios], ["Total", general]].map(([n, v]) => [
      n, ...v.map((x) => x.toFixed(5)), suma(v).toFixed(5),
    ])
  );

  const plasticos = (detalle.plasticos || []).map((p) => ({
    ...p, liquidos: objeto(p.liquidos), otros: objeto(p.otros), construccion: objeto(p.construccion),
  }));
  const totalPlasticos = {};
  [["Líquidos", "liquidos", LIQUIDOS], ["Otros productos plásticos", "otros", PLASTICOS], ["Plásticos de construcción", "construccion", PLASTICOS]]
    .forEach(([nombre, campo, llaves]) => {
      totalPlasticos[campo] = plasticos.reduce((s, p) => s + (suma(llaves.map((k) => numero(p[campo][k]))) * numero(p.unidades)) / 1e6, 0);
      titulo(`${nombre} (g)`);
      tabla(
        [["No.", "Empresa titular", "Nombre producto", ...llaves, "Unid."]],
        plasticos.map((p, i) => [
          i + 1, texto(p.empresa), texto(p.nombre_producto),
          ...llaves.map((k) => numero(p[campo][k]).toFixed(2)), texto(p.unidades),
        ])
      );
    });

  titulo("Excepciones y prohibiciones Ley 2232");
  tabla(
    [["No.", "Nombre producto", "Excepciones", "Prohibiciones"]],
    plasticos.map((p, i) => [
      i + 1, texto(p.nombre_producto),
      texto(EXCEPCIONES[p.excepciones] || p.excepciones), texto(PROHIBICIONES[p.prohibiciones] || p.prohibiciones),
    ])
  );

  titulo("Totales plásticos (ton)");
  const t = totalPlasticos;
  tabla(
    [["Total líquidos", "Total otros", "Total construcción", "Total general"]],
    [[t.liquidos, t.otros, t.construccion, t.liquidos + t.otros + t.construccion].map((n) => n.toFixed(10))]
  );

  titulo("Envases retornables");
  const retornable = (detalle.retornables || [])[0];
  const columnas = retornable ? RETORNABLES_COLUMNAS.map(([e, k]) => [e, objeto(retornable[k])]) : [];
  tabla(
    [["Parámetro", ...RETORNABLES_COLUMNAS.map(([e]) => e)]],
    retornable ? RETORNABLES_FILAS.map(([k, e]) => [e, ...columnas.map(([, valores]) => texto(valores[k]))]) : [],
    { styles: { fontSize: 6.5, cellPadding: 1, overflow: "linebreak" } }
  );

  const geo = (detalle.distribucionGeografica || [])[0] || {};
  titulo("Distribución geográfica");
  tabla(
    [["Departamento", "Porcentaje (%)"]],
    Object.entries(objeto(geo.departamentos)).filter(([, v]) => v !== "" && v !== null).map(([d, v]) => [d, String(v)])
  );
  titulo("Gestión ambiental");
  tabla(
    [["Pregunta", "Respuesta"]],
    PREGUNTAS.filter(([k]) => k in geo).map(([k, p]) => [p, texto(geo[k])]),
    { columnStyles: { 0: { cellWidth: 100 } } }
  );

  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(120);
    doc.text(`Punto Azul · ${texto(info.nombre)} · Página ${i} de ${paginas}`, 10, 204);
  }
  return doc;
}
