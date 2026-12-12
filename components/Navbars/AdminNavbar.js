import React, { useEffect, useState } from "react";
import Link from "next/link";

export default function Navbar({ onMenuClick }) {
  const [username, setUsername] = useState("Admin"); // Valor predeterminado
  const [perfil, setPerfil] = useState("Admin"); // Valor predeterminado

  useEffect(() => {
    // Verificar si estamos en el cliente antes de acceder a localStorage
    if (typeof window !== "undefined") {
      const storedUsername = localStorage.getItem("username") || "Admin";
      const perfil = localStorage.getItem("perfil") || "Admin";
      setUsername(storedUsername);
      setPerfil(perfil);
    }
  }, []);

  // Si el perfil y el usuario se llaman igual (ej. "Administrador"), mostrarlo una sola vez
  const mostrarPerfil = perfil.trim().toLowerCase() !== username.trim().toLowerCase();

  return (
    <>
      {/* Navbar */}
      <nav className="pa-navbar">
        <button
          type="button"
          className="pa-burger"
          aria-label="Mostrar u ocultar menú"
          title="Mostrar u ocultar menú"
          onClick={onMenuClick}
        >
          <i className="fas fa-bars"></i>
        </button>
        <Link href="/admin/mi-perfil" className="pa-navbar__user" title="Mi perfil">
          <span className="pa-avatar" aria-hidden="true">{username.trim().charAt(0)}</span>
          <span className="pa-navbar__id">
            <span className="pa-navbar__name">{username}</span>
            {mostrarPerfil && <span className="pa-navbar__role">{perfil}</span>}
          </span>
        </Link>
      </nav>
      {/* End Navbar */}
    </>
  );
}
