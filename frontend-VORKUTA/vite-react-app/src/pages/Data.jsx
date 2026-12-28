import React from "react";
import { Outlet, NavLink, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const TABS = [
  { name: "Airlines", path: "airlines", icon: "fa-plane" },
  { name: "Airports", path: "airports", icon: "fa-building-o" },
];

const Data = () => {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  // Evita expulsar al login mientras se verifica la sesión al recargar
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-2 border-black dark:border-white border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Si entra a "/data" a secas, redirigir a la primera pestaña
  if (location.pathname === "/data" || location.pathname === "/data/") {
    return <Navigate to="/data/airlines" replace />;
  }

  return (
    <div className="max-w-7xl w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8 mx-auto">
      {/* CABECERA + PESTAÑAS */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 sm:mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-black dark:text-white tracking-tight">
            Aviation Data Hub
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Live operational telemetry for global airlines and major airport hubs.
          </p>
        </div>

        {/* BARRA DE PESTAÑAS MONOCROMA */}
        <nav
          aria-label="Data sections"
          className="inline-flex self-start sm:self-auto bg-neutral-100 dark:bg-neutral-900 
                     border border-neutral-200 dark:border-neutral-800 rounded-2xl p-1.5"
        >
          {TABS.map((tab) => (
            <NavLink
              key={tab.path}
              to={`/data/${tab.path}`}
              className={({ isActive }) =>
                `flex items-center gap-2 px-5 py-2 text-xs font-mono font-bold uppercase tracking-wider rounded-xl transition-all duration-200 ${
                  isActive
                    ? "bg-black text-white dark:bg-white dark:text-black shadow-sm"
                    : "text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white"
                }`
              }
            >
              <i className={`fa ${tab.icon} text-xs`}></i>
              <span>{tab.name}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      {/* CONTENIDO DINÁMICO (Airlines / Airports) */}
      <div
        className="w-full bg-white dark:bg-black rounded-3xl 
                   shadow-[0_10px_40px_-15px_rgba(0,0,0,0.06)] dark:shadow-none 
                   p-4 sm:p-6 lg:p-8 border border-neutral-200 dark:border-neutral-800"
      >
        <Outlet />
      </div>
    </div>
  );
};

export default Data;