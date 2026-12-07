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
          aria-label="Abrir menú"
          onClick={onMenuClick}
        >
          <i className="fas fa-bars"></i>
        </button>
        {mostrarPerfil && <span className="pa-navbar__role">{perfil}</span>}
        <Link href="/admin/mi-perfil" className="pa-navbar__user" title="Mi perfil">
          <i className="fas fa-user-circle"></i>
          {username}
        </Link>
      </nav>
      {/* End Navbar */}
    </>
  );
}
