import React from "react";
import PropTypes from "prop-types";
import Link from "next/link";

export default function FormStatusCard({ title, states, totalUsers, type }) {
  const safeStates = states || {};

  const statusConfig = {
    sinIniciar: { color: "#94a3b8", label: "Sin Iniciar" },
    sin_iniciar: { color: "#94a3b8", label: "Sin Iniciar" },
    iniciados: { color: "#3b82f6", label: "Iniciados" },
    finalizados: { color: "#1c9fd4", label: "Finalizados" },
    guardados: { color: "#eab308", label: "Guardados" },
    pendientes: { color: "#f97316", label: "Pendientes" },
    aprobados: { color: "#8cbf3f", label: "Aprobados" },
    rechazados: { color: "#ef4444", label: "Rechazados" }
  };

  // Mantener solo estados reportados por backend (no inferir "Sin Iniciar" en frontend)
  const allStates = Object.entries(safeStates).reduce((acc, [status, count]) => {
    acc[status] = Number(count) || 0;
    return acc;
  }, {});

  const totalEstados = Object.values(allStates).reduce((sum, count) => sum + count, 0);
  const denominator = totalEstados > 0 ? totalEstados : (Number(totalUsers) || 0);

  return (
    <div className="pa-card">
      <div className="pa-card__head">
        <h3 className="pa-card__title">{title}</h3>
        <span className="pa-chip">{totalUsers} usuarios totales</span>
      </div>

      {/* Barra de progreso visual */}
      <div className="pa-meter">
        {Object.entries(allStates).map(([status, count]) => {
          const config = statusConfig[status];
          if (!config || count === 0) return null;
          const percentage = denominator > 0 ? (count / denominator) * 100 : 0;

          return (
            <div
              key={status}
              style={{ width: `${percentage}%`, background: config.color }}
              title={`${config.label}: ${count} (${percentage.toFixed(1)}%)`}
            ></div>
          );
        })}
      </div>

      {/* Grid de estados */}
      <div className="pa-states">
        {Object.entries(allStates).map(([status, count]) => {
          const config = statusConfig[status];
          if (!config) return null;
          const percentage = denominator > 0 ? ((count / denominator) * 100).toFixed(1) : '0.0';

          return (
            <div key={status} className="pa-state">
              <span className="pa-state__label">
                <span className="pa-state__dot" style={{ background: config.color }}></span>
                {config.label}
              </span>
              <span className="pa-state__value">
                {count}
                <span className="pa-state__pct">{percentage}%</span>
              </span>
            </div>
          );
        })}
      </div>

      {/* Acceso rápido a validación */}
      {states.pendientes > 0 && (
        <Link href={type === 'lineaBase' ? '/admin/validarf' : '/admin/validarb'} className="pa-btn pa-btn--warn">
          <i className="fas fa-clipboard-check"></i>
          Validar ({states.pendientes})
        </Link>
      )}
    </div>
  );
}

FormStatusCard.propTypes = {
  title: PropTypes.string.isRequired,
  states: PropTypes.shape({
    sinIniciar: PropTypes.number,
    sin_iniciar: PropTypes.number,
    iniciados: PropTypes.number,
    finalizados: PropTypes.number,
    guardados: PropTypes.number,
    pendientes: PropTypes.number,
    aprobados: PropTypes.number,
    rechazados: PropTypes.number
  }).isRequired,
  totalUsers: PropTypes.number.isRequired,
  type: PropTypes.string.isRequired
};
