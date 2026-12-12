import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import Image from "next/image";
import { API_BASE_URL } from "../../utils/config";

export default function Sidebar({ open = false, collapsed = false, onClose }) {
  const [permisos, setPermisos] = useState([]); // Estado para almacenar los permisos del usuario
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const router = useRouter();

  // Lista de accesos totales disponibles en el frontend
  const ACCESOS_DISPONIBLES = [
    { nombre: "Formulario Linea Base", ruta: "/admin/literalf", icono: "fas fa-chart-line" },
    { nombre: "Formulario Literal B", ruta: "/admin/literalb", icono: "fas fa-file-alt" },
    { nombre: "Enviar Formulario", ruta: "/admin/correos", icono: "fas fa-envelope" },
    { nombre: "Validar Linea Base", ruta: "/admin/validarf", icono: "fas fa-clipboard-check" },
    { nombre: "Validar Literal B", ruta: "/admin/validarb", icono: "fas fa-check-double" },
    { nombre: "Reportes", ruta: "/admin/reportes", icono: "fas fa-table" },
    { nombre: "Usuarios", ruta: "/admin/usuarios", icono: "fas fa-user-circle" },
    { nombre: "Perfiles", ruta: "/admin/perfiles", icono: "fas fa-user-tie" },
    { nombre: "Asociados", ruta: "/admin/asociados", icono: "fas fa-people-arrows" },
    { nombre: "Vinculados", ruta: "/admin/vinculados", icono: "fas fa-people-arrows" },
    { nombre: "Parametros", ruta: "/admin/parametros", icono: "fas fa-wand-magic" },
    { nombre: "Limpiar Formularios", ruta: "/admin/limpiar-formularios", icono: "fas fa-trash-alt" },
    { nombre: "Renovar Formularios B", ruta: "/admin/renovar-formularios-b", icono: "fas fa-sync-alt" },
  ];

  // Fetch para obtener los permisos del usuario o perfil actual
  useEffect(() => {
    const fetchPermisos = async () => {
      try {
        let nombre = localStorage.getItem("perfil");
        if (!nombre) {
          // Si no hay perfil, redirigir al login
          router.push("/auth/login");
          return;
        }
        const response = await fetch(`${API_BASE_URL}/users/accesos?idPerfil=${nombre}`, {
          method: "GET",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
        });

        if (!response.ok) {
          throw new Error(`Error ${response.status}: ${response.statusText}`);
        }

        const data = await response.json();
        console.log("Permisos obtenidos:", data); // Verifica los permisos obtenidos
        setPermisos(data.map((item) => item.permiso)); // Extraer solo los nombres de los permisos
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchPermisos();
  }, [router]);

  // En móvil, cerrar el menú al navegar a otra página
  useEffect(() => {
    if (open && onClose) onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router.asPath]);

  const handleLogout = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/logout`, {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Error al cerrar sesión");
      }
      localStorage.clear();
      router.push("/auth/login");
    } catch (error) {
      console.error("Error:", error);
    }
  };

  const accesosVisibles = [
    { nombre: "Inicio", ruta: "/admin/dashboard", icono: "fas fa-home" },
    ...ACCESOS_DISPONIBLES.filter((acceso) => permisos.includes(acceso.nombre)),
  ];

  return (
    <>
      {/* Fondo oscuro detrás del menú (solo móvil) */}
      <div className={`pa-overlay ${open ? "is-open" : ""}`} onClick={onClose} aria-hidden="true" />

      <nav className={`pa-sidebar ${open ? "is-open" : ""} ${collapsed ? "is-collapsed" : ""}`} aria-label="Menú principal">
        {/* Brand */}
        <div className="pa-sidebar__brand">
          <Link href="/admin/dashboard">
            <Image
              src="/Logo_PuntoAzul_Horizontal.png"
              alt="Logo Punto Azul"
              width={250}
              height={125}
              priority
            />
          </Link>
          <button type="button" className="pa-sidebar__close" aria-label="Cerrar menú" onClick={onClose}>
            <i className="fas fa-times"></i>
          </button>
        </div>

        {/* Navigation */}
        <p className="pa-sidebar__label">Menú</p>
        <ul className="pa-menu">
          {loading && [0, 1, 2, 3, 4, 5].map((i) => <li key={i} className="pa-menu__skeleton" aria-hidden="true" />)}
          {!loading && error && (
            <li className="pa-menu__error">Error al cargar permisos: {error}</li>
          )}
          {!loading && !error && accesosVisibles.map((acceso) => (
            // Mostrar solo si el permiso está en la lista
            <li key={acceso.nombre}>
              <Link
                href={acceso.ruta}
                className={`pa-menu__item ${router.pathname === acceso.ruta ? "is-active" : ""}`}
                aria-current={router.pathname === acceso.ruta ? "page" : undefined}
              >
                <i className={acceso.icono}></i>
                <span>{acceso.nombre}</span>
              </Link>
            </li>
          ))}
        </ul>

        {/* Logout */}
        <div className="pa-sidebar__footer">
          <button type="button" onClick={handleLogout} className="pa-menu__item">
            <i className="fas fa-sign-out-alt"></i>
            <span>Cerrar Sesión</span>
          </button>
        </div>
      </nav>
    </>
  );
}
