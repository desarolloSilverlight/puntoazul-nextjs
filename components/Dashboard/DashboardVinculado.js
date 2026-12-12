import React, { useState, useEffect } from "react";
import { API_BASE_URL } from "../../utils/config";
import FormHome from "./Cards/FormHome";

export default function DashboardVinculado() {
  const [estadoFormulario, setEstadoFormulario] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchEstadoFormulario = async () => {
      try {
        setLoading(true);
        const idUsuario = localStorage.getItem("id");
        
        if (!idUsuario) {
          setEstadoFormulario("sin_formulario");
          return;
        }

        // Verificar si existe formulario de línea base para este usuario
        const response = await fetch(`${API_BASE_URL}/informacion-f/getByIdUsuario/${idUsuario}`, { credentials: 'include' });

        if (response.status === 404 || response.status === 204) {
          // No existe formulario
          setEstadoFormulario("sin_formulario");
        } else if (response.ok) {
          let data = null;
          try {
            data = await response.json();
          } catch (e) {
            // Si no hay cuerpo JSON, tratar como sin formulario
            setEstadoFormulario("sin_formulario");
            return;
          }
          // Algunas APIs devuelven arrays o un envoltorio { data: [...] }
          const payload = Array.isArray(data) ? data
                        : Array.isArray(data?.data) ? data.data
                        : (data ? [data] : []);
          if (!payload || payload.length === 0) {
            setEstadoFormulario("sin_formulario");
          } else {
            const item = payload[0] || {};
            const estado = (item.estado || data.estado || "guardado").toString().toLowerCase();
            setEstadoFormulario(estado);
          }
        } else {
          // Para cualquier respuesta no OK, mostrar estado sin_formulario en lugar de error en pantalla
          console.warn("Consulta formulario línea base no OK:", response.status, response.statusText);
          setEstadoFormulario("sin_formulario");
        }

      } catch (err) {
        // En fallos de red o parseo, preferimos mostrar 'sin_formulario' en lugar de error bloqueante
        console.warn("Fallo consultando formulario línea base:", err);
        setEstadoFormulario("sin_formulario");
        setError(null);
      } finally {
        setLoading(false);
      }
    };

    fetchEstadoFormulario();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-lightBlue-600 text-lg font-semibold animate-pulse">
          Cargando...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-red-600 text-lg">
          Error: {error}
        </div>
      </div>
    );
  }

  // Configuraciones de mensajes según el estado
  const configuracionesMensajes = {
    sin_formulario: {
      icono: "📊",
      titulo: "¡Bienvenido!",
      mensaje: "Aún no has creado tu formulario de Línea Base para este año. Te ayudamos a comenzar de manera fácil y rápida.",
      color: "blue",
      botonTexto: "Crear mi línea base",
      botonIcono: "fas fa-plus"
    },
    guardado: {
      icono: "💾",
      titulo: "Línea Base en progreso",
      mensaje: "Has guardado tu formulario de línea base pero aún no lo has enviado para revisión. Puedes continuar editándolo cuando quieras.",
      color: "yellow",
      botonTexto: "Continuar editando",
      botonIcono: "fas fa-edit"
    },
    pendiente: {
      icono: "⏳",
      titulo: "Línea Base en revisión",
      mensaje: "Tu formulario de línea base ha sido enviado y está siendo revisado por nuestro equipo. Te notificaremos cuando tengamos una respuesta.",
      color: "orange",
      botonTexto: "Ver mi línea base",
      botonIcono: "fas fa-eye"
    },
    aprobado: {
      icono: "✅",
      titulo: "¡Línea Base aprobada!",
      mensaje: "Felicitaciones, tu formulario de línea base ha sido aprobado. Ya puedes cargar tu pdf firmado.",
      color: "green",
      botonTexto: "Ver línea base aprobada",
      botonIcono: "fas fa-eye"
    },
    rechazado: {
      icono: "❌",
      titulo: "Línea Base requiere correcciones",
      mensaje: "Tu formulario de línea base necesita algunas correcciones. Revisa los comentarios enviados en el correo y realiza los ajustes necesarios.",
      color: "red",
      botonTexto: "Hacer correcciones",
      botonIcono: "fas fa-edit"
    },
    finalizado: {
      icono: "🎉",
      titulo: "¡Proceso completado!",
      mensaje: "Has completado exitosamente el proceso. Tu formulario de línea base está finalizado y archivado.",
      color: "green",
      botonTexto: "Ver línea base final",
      botonIcono: "fas fa-check-circle"
    }
  };

  const config = configuracionesMensajes[estadoFormulario] || configuracionesMensajes.sin_formulario;

  return (
    <FormHome
      config={config}
      href="/admin/literalf"
      formulario="Formulario Línea Base"
      sobreTitulo="Sobre la línea base"
      puntos={["Establecimiento de línea base inicial", "Proceso 100% digital", "Soporte técnico disponible", "Seguimiento personalizado"]}
      contacto={{ email: "a.efectobumeran@puntoazul.com.co", telefono: "+57 3164815868" }}
    />
  );
}
