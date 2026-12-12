import React from "react";
import PropTypes from "prop-types";

export default function StatsCard({ title, value, subtitle, icon, color }) {
  return (
    <div className="pa-card pa-stat">
      <div className={`pa-stat__icon pa-tone-${color}`}>
        <i className={icon}></i>
      </div>
      <div className="pa-stat__body">
        <h3 className="pa-stat__title">{title}</h3>
        <div className="pa-stat__value">{value}</div>
        {subtitle && <p className="pa-stat__sub">{subtitle}</p>}
      </div>
    </div>
  );
}

StatsCard.propTypes = {
  title: PropTypes.string.isRequired,
  value: PropTypes.node.isRequired,
  subtitle: PropTypes.string,
  icon: PropTypes.string.isRequired,
  color: PropTypes.oneOf(['blue', 'green', 'orange', 'purple', 'red'])
};

StatsCard.defaultProps = {
  color: 'blue'
};
