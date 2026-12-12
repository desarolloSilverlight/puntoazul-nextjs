import React from "react";
import Link from "next/link";

const TONOS = {
  blue: "pa-tone-blue",
  yellow: "pa-tone-orange",
  orange: "pa-tone-orange",
  green: "pa-tone-green",
  red: "pa-tone-red",
};

// Inicio de Asociados y Vinculados: estado del formulario, acción principal y ayuda
export default function FormHome({ config, href, formulario, sobreTitulo, puntos, contacto }) {
  return (
    <div className="pa-home">
      <div className="pa-card pa-hero">
        <span className={`pa-hero__icon ${TONOS[config.color]}`} aria-hidden="true">{config.icono}</span>
        <h1 className="pa-title">{config.titulo}</h1>
        <p>{config.mensaje}</p>
        <Link href={href} className="pa-btn">
          <i className={config.botonIcono}></i>
          <span>{config.botonTexto}</span>
        </Link>
        <p className="pa-stat__sub">{formulario}</p>
      </div>

      <div className="pa-grid pa-grid--info">
        <div className="pa-card">
          <div className="pa-card__head">
            <h3 className="pa-card__title">{sobreTitulo}</h3>
          </div>
          <ul className="pa-list pa-list--check">
            {puntos.map((punto) => (
              <li key={punto}>
                <i className="fas fa-check"></i>
                <span>{punto}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="pa-card">
          <div className="pa-card__head">
            <h3 className="pa-card__title">¿Necesitas ayuda?</h3>
          </div>
          <ul className="pa-list">
            <li><i className="fas fa-envelope"></i><span>{contacto.email}</span></li>
            <li><i className="fas fa-phone"></i><span>{contacto.telefono}</span></li>
            <li><i className="fas fa-clock"></i><span>Lunes a viernes, 8:00 AM - 5:00 PM</span></li>
          </ul>
        </div>
      </div>
    </div>
  );
}
