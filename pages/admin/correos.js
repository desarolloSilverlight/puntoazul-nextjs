import React, { useState, useEffect } from "react";
import Admin from "layouts/Admin.js";
import { API_BASE_URL } from "../../utils/config";

const plantillaPorDefecto = {
  "linea_base": {
    asunto: "Acceso al Formulario Línea Base - {NOMBRE}",
    cuerpo:
      "Estimado/a {NOMBRE},\n\nLe compartimos el acceso a la plataforma para diligenciar el Formulario Línea Base.\n\nPara acceder al sistema:\n1. Ingrese al siguiente enlace: {LINK_PRIMER_ACCESO}\n2. Use su correo electrónico registrado: {EMAIL}\n3. El sistema le dará acceso automáticamente\n4. Una vez dentro, deberá establecer su contraseña personal\n\nPlataforma principal: {LINK}\n\nSaludos cordiales,\nEquipo Punto Azul",
  },
  "literal_b": {
    asunto: "Acceso al Formulario Literal B - {NOMBRE}",
    cuerpo:
      "Estimado/a {NOMBRE},\n\nLe compartimos el acceso a la plataforma para diligenciar el Formulario Literal B.\n\nPara acceder al sistema:\n1. Ingrese al siguiente enlace: {LINK_PRIMER_ACCESO}\n2. Use su correo electrónico registrado: {EMAIL}\n3. El sistema le dará acceso automáticamente\n4. Una vez dentro, deberá establecer su contraseña personal\n\nPlataforma principal: {LINK}\n\nSaludos cordiales,\nEquipo Punto Azul",
  },
};

export default function EnviarCorreos() {
  const [tipoFormulario, setTipoFormulario] = useState("linea_base");
  const [usuarios, setUsuarios] = useState([]);
  const [seleccionados, setSeleccionados] = useState([]);
  const [busqueda, setBusqueda] = useState("");
  const [asunto, setAsunto] = useState(plantillaPorDefecto.linea_base.asunto);
  const [cuerpo, setCuerpo] = useState(plantillaPorDefecto.linea_base.cuerpo);
  const [loading, setLoading] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const platformLink = "https://gestionliterales.puntoazul.com.co/";
  const primerAccesoLink = "https://gestionliterales.puntoazul.com.co/auth/primer-acceso";

  // Convierte saltos de línea en <br> para correos HTML
  const toHtml = (text) => (text || "").replace(/\n/g, "<br>");

  // Reemplaza variables en plantillas con datos del usuario
  const renderTemplate = (tpl, u) => {
    const values = {
      "{NOMBRE}": u?.nombre || "",
      "{EMAIL}": u?.email || "",
      "{LINK}": platformLink,
      "{LINK_PRIMER_ACCESO}": primerAccesoLink,
      "{FORMULARIO}": tipoFormulario === "linea_base" ? "Línea Base" : "Literal B",
    };
    return Object.entries(values).reduce((acc, [k, v]) => acc.split(k).join(v), tpl || "");
  };

  // Cargar usuarios según tipo de formulario
  useEffect(() => {
    setLoading(true);
    setSeleccionados([]);
    setAsunto(plantillaPorDefecto[tipoFormulario].asunto);
    setCuerpo(plantillaPorDefecto[tipoFormulario].cuerpo);
    let perfil = tipoFormulario === "linea_base" ? "Vinculado" : "Asociado";
    fetch(`${API_BASE_URL}/users/perfilUser?nombrePerfil=${perfil}`)
      .then(res => res.json())
        .then(data => {
          console.log("Usuarios recibidos en correos.js:", data);
          setUsuarios(data);
          setLoading(false);
        })
      .catch(() => setLoading(false));
  }, [tipoFormulario]);

  // Lista filtrada por término de búsqueda (nombre o email)
  const usuariosFiltrados = usuarios.filter(u => {
    if (!busqueda.trim()) return true;
    const term = busqueda.toLowerCase();
    return (
      (u.nombre || "").toLowerCase().includes(term) ||
      (u.email || "").toLowerCase().includes(term)
    );
  });

  // Seleccionar/deseleccionar todos (sobre la lista filtrada)
  const handleSelectTodos = (e) => {
    if (e.target.checked) {
      setSeleccionados(prev => {
        const idsFiltrados = usuariosFiltrados.map(u => u.idUsuario);
        // Unir sin duplicar
        const set = new Set([ ...prev.filter(id => !idsFiltrados.includes(id)), ...idsFiltrados ]);
        return Array.from(set);
      });
    } else {
      // Quitar solo los filtrados
      setSeleccionados(prev => prev.filter(id => !usuariosFiltrados.map(u => u.idUsuario).includes(id)));
    }
  };

  // Seleccionar individual
  const handleSelectUsuario = (id) => {
    setSeleccionados(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  // Enviar correos
  const handleEnviar = async () => {
    setEnviando(true);
    setMensaje("");
    // Obtener usuarios seleccionados
    const usuariosSeleccionados = usuarios.filter(u => seleccionados.includes(u.idUsuario));
    if (usuariosSeleccionados.length === 0) {
      setMensaje("Debes seleccionar al menos un destinatario.");
      setEnviando(false);
      return;
    }
    // Armar mensajes personalizados
    const mensajes = usuariosSeleccionados.map(u => {
      const asuntoFinal = renderTemplate(asunto, u);
      const cuerpoTexto = renderTemplate(cuerpo, u);
      const cuerpoHtml = toHtml(cuerpoTexto);
      
      return {
        destinatario: u.email,
        asunto: asuntoFinal,
        cuerpo: cuerpoTexto,
        cuerpoHtml, // para preservar saltos si el backend envía HTML
        idUsuario: u.idUsuario,
        tipoFormulario,
        marcarCambioPassword: true, // Marcar que debe cambiar password
      };
    });
    // Enviar al backend
    try {
      const modulo = tipoFormulario === "linea_base" ? "informacion-f" : "informacion-b";
      const urlEnvio = `${API_BASE_URL}/${modulo}/enviarCorreo`;
      console.log("Enviando correos a:", urlEnvio);
      const resp = await fetch(urlEnvio, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          mensajes, 
          enviarComoHtml: true, 
          activarCambioPassword: true // Activar el flag changePass en BD
        })
      });
      if (resp.ok) {
        setMensaje("Correos enviados correctamente.");
        setSeleccionados([]);
      } else {
        setMensaje("Error al enviar correos.");
      }
    } catch {
      setMensaje("Error de red al enviar correos.");
    }
    setEnviando(false);
  };

  return (
    <div>
      <div className="pa-page-head">
        <div>
          <h1 className="pa-title">Enviar Formulario</h1>
          <p className="pa-subtitle">Elige los destinatarios, ajusta el mensaje y envíalo</p>
        </div>
      </div>
      <div className="pa-mail">
      <div className="pa-card">
      <div className="mb-4">
        <label className="block font-semibold mb-2">Tipo de formulario:</label>
        <select
          className="border p-2 rounded w-full"
          value={tipoFormulario}
          onChange={e => setTipoFormulario(e.target.value)}
        >
          <option value="linea_base">Línea Base (Vinculados)</option>
          <option value="literal_b">Literal B (Asociados)</option>
        </select>
      </div>
      <div className="mb-4">
        <label className="block font-semibold mb-2">Destinatarios:</label>
        {loading ? (
          <div className="p-2 text-gray-500">Cargando usuarios...</div>
        ) : (
          <>
            <div className="mb-2 flex gap-2 items-center">
              <input
                type="text"
                placeholder="Buscar por nombre o email..."
                className="border p-2 rounded w-full text-sm"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
              {busqueda && (
                <button
                  type="button"
                  className="text-xs px-2 py-1 bg-gray-200 rounded hover:bg-gray-300"
                  onClick={() => setBusqueda("")}
                >Limpiar</button>
              )}
            </div>
            <div className="pa-recipients">
              <div className="pa-recipients__head">
                <label className="pa-recipient">
                  <input
                    type="checkbox"
                    onChange={handleSelectTodos}
                    checked={
                      usuariosFiltrados.length > 0 &&
                      usuariosFiltrados.every(u => seleccionados.includes(u.idUsuario))
                    }
                  />
                  <span>{busqueda ? "Seleccionar visibles" : "Seleccionar todos"}</span>
                </label>
                <span className="text-xs text-gray-500">
                  {usuariosFiltrados.length} / {usuarios.length} mostrados
                </span>
              </div>
              {usuariosFiltrados.map(u => (
                <label key={u.idUsuario} className="pa-recipient">
                  <input
                    type="checkbox"
                    checked={seleccionados.includes(u.idUsuario)}
                    onChange={() => handleSelectUsuario(u.idUsuario)}
                  />
                  <span className="pa-recipient__text" title={`${u.nombre} (${u.email})`}>
                    <span className="pa-recipient__name">{u.nombre}</span>
                    <span className="pa-recipient__mail">{u.email}</span>
                  </span>
                </label>
              ))}
              {usuariosFiltrados.length === 0 && (
                <div className="p-3 text-gray-500 text-sm">Sin resultados para "{busqueda}".</div>
              )}
            </div>
          </>
        )}
      </div>
      </div>
      <div className="pa-card">
      <div className="mb-4">
        <label className="block font-semibold mb-2">Asunto:</label>
        <input
          className="border p-2 rounded w-full"
          value={asunto}
          onChange={e => setAsunto(e.target.value)}
        />
        <p className="text-xs text-gray-500 mt-1">Variables disponibles: {"{NOMBRE}"}, {"{EMAIL}"}</p>
      </div>
      <div className="mb-4">
        <label className="block font-semibold mb-2">Cuerpo del correo:</label>
        <textarea
          className="border p-2 rounded w-full pa-mail__body"
          value={cuerpo}
          onChange={e => setCuerpo(e.target.value)}
        />
        <p className="text-xs text-gray-500 mt-1">Variables disponibles: {"{NOMBRE}"}, {"{EMAIL}"}, {"{LINK}"}, {"{LINK_PRIMER_ACCESO}"}, {"{FORMULARIO}"}</p>
      </div>
      <div className="mb-4 pa-preview">
        <div className="font-semibold mb-1">Vista previa</div>
        {(() => {
          const ejemplo = { nombre: "Nombre Ejemplo", email: "correo@ejemplo.com", contraseña: "123456" };
          const usuarioPreview = usuarios.find(u => seleccionados.includes(u.idUsuario)) || ejemplo;
          return (
            <div className="text-sm">
              <div className="mb-1"><span className="font-semibold">Asunto:</span> {renderTemplate(asunto, usuarioPreview)}</div>
              <div className="whitespace-pre-wrap"><span className="font-semibold">Cuerpo:</span>{"\n"}{renderTemplate(cuerpo, usuarioPreview)}</div>
            </div>
          );
        })()}
      </div>
      {mensaje && (
        <div className={`mb-4 text-sm ${mensaje.includes("correctamente") ? "text-green-600" : "text-red-600"}`}>{mensaje}</div>
      )}
      <button
        className="pa-btn w-full"
        onClick={handleEnviar}
        disabled={enviando}
      >
        <i className="fas fa-paper-plane"></i>
        {enviando ? "Enviando..." : "Enviar"}
        {!enviando && seleccionados.length > 0 && ` (${seleccionados.length})`}
      </button>
      </div>
      </div>
    </div>
  );
}

EnviarCorreos.layout = Admin;
