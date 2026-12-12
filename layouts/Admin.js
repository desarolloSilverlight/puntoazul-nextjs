import React, { useEffect, useState } from "react";

// components
import AdminNavbar from "components/Navbars/AdminNavbar.js";
import Sidebar from "components/Sidebar/Sidebar.js";
import HeaderStatsB from "components/Headers/HeaderStatsB.js";
import HeaderStatsF from "components/Headers/HeaderStatsF.js";
import FooterAdmin from "components/Footers/FooterAdmin.js";

export default function Admin({ children, username }) {
  const [perfil, setPerfil] = useState("");
  const [menuOpen, setMenuOpen] = useState(false); // Menú lateral en móvil

  const [collapsed, setCollapsed] = useState(false); // Menú lateral oculto en escritorio

  // Obtener el perfil y la preferencia del menú desde localStorage
  useEffect(() => {
    const storedPerfil = localStorage.getItem("perfil");
    setPerfil(storedPerfil);
    setCollapsed(localStorage.getItem("menuOculto") === "1");
  }, []);

  // El mismo botón abre el menú en móvil y lo muestra/oculta en escritorio
  const toggleMenu = () => {
    if (window.matchMedia("(max-width: 767px)").matches) {
      setMenuOpen(true);
      return;
    }
    localStorage.setItem("menuOculto", collapsed ? "0" : "1");
    setCollapsed(!collapsed);
  };

  // Con el menú abierto en móvil: bloquear el scroll de fondo y cerrar con Escape
  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  // Banner de imágenes para Asociados y Vinculados
  const renderBanner = () => {
    const p = (perfil || "").toLowerCase();
    const Banner = p.includes("asociado") ? HeaderStatsB : p.includes("vinculado") ? HeaderStatsF : null;
    return Banner ? (
      <div className="pa-banner">
        <Banner />
      </div>
    ) : null;
  };

  return (
    <>
      <Sidebar open={menuOpen} collapsed={collapsed} onClose={() => setMenuOpen(false)} />
      <div className={`pa-main ${collapsed ? "is-wide" : ""}`}>
        <AdminNavbar username={username} onMenuClick={toggleMenu} />
        <div className="pa-content">
          {renderBanner()}
          {children}
          <FooterAdmin />
        </div>
      </div>
    </>
  );
}
