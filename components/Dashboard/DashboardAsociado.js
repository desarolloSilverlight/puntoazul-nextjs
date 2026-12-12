import React, { useState, useEffect } from "react";
import { API_BASE_URL } from "../../utils/config";
import FormHome from "./Cards/FormHome";

export default function DashboardAsociado() {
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

        // Verificar si existe formulario para este usuario
        const response = await fetch(`${API_BASE_URL}/informacion-b/getByIdUsuario/${idUsuario}`);
        
        if (response.status === 404) {
          // No existe formulario
          setEstadoFormulario("sin_formulario");
        } else if (response.ok) {
          const data = await response.json();
          const estado = data.estado?.toLowerCase() || "guardado";
          setEstadoFormulario(estado);
        } else {
          throw new Error("Error al consultar el formulario");
        }

      } catch (err) {
        setError(err.message);
        console.error("Error:", err);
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
      icono: "📝",
      titulo: "¡Bienvenido!",
      mensaje: "Aún no has creado tu formulario Literal B para este año. Te ayudamos a comenzar de manera fácil y rápida.",
      color: "blue",
      botonTexto: "Crear mi formulario",
      botonIcono: "fas fa-plus"
    },
    guardado: {
      icono: "💾",
      titulo: "Formulario en progreso",
      mensaje: "Has guardado tu formulario pero aún no lo has enviado para revisión. Puedes continuar editándolo cuando quieras.",
      color: "yellow",
      botonTexto: "Continuar editando",
      botonIcono: "fas fa-edit"
    },
    pendiente: {
      icono: "⏳",
      titulo: "Formulario en revisión",
      mensaje: "Tu formulario ha sido enviado y está siendo revisado por nuestro equipo. Te notificaremos cuando tengamos una respuesta.",
      color: "orange",
      botonTexto: "Ver mi formulario",
      botonIcono: "fas fa-eye"
    },
    aprobado: {
      icono: "✅",
      titulo: "¡Formulario aprobado!",
      mensaje: "Felicitaciones, tu formulario ha sido aprobado. Ya puedes cargar tu pdf firmado.",
      color: "green",
      botonTexto: "Ver formulario aprobado",
      botonIcono: "fas fa-eye"
    },
    rechazado: {
      icono: "❌",
      titulo: "Formulario requiere correcciones",
      mensaje: "Tu formulario necesita algunas correcciones. Revisa los comentarios enviados en el correo y realiza los ajustes necesarios.",
      color: "red",
      botonTexto: "Hacer correcciones",
      botonIcono: "fas fa-edit"
    },
    finalizado: {
      icono: "🎉",
      titulo: "¡Proceso completado!",
      mensaje: "Has completado exitosamente el proceso. Tu formulario está finalizado y archivado.",
      color: "green",
      botonTexto: "Ver formulario final",
      botonIcono: "fas fa-check-circle"
    }
  };

  const config = configuracionesMensajes[estadoFormulario] || configuracionesMensajes.sin_formulario;

  return (
    <FormHome
      config={config}
      href="/admin/literalb"
      formulario="Formulario Literal B"
      sobreTitulo="Sobre el formulario"
      puntos={["Reporte anual obligatorio", "Proceso 100% digital", "Soporte técnico disponible"]}
      contacto={{ email: "literalb@puntoazul.com.co", telefono: "+57 3157829533" }}
    />
  );
}
