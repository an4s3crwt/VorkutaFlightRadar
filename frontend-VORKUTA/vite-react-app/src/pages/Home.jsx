import React from "react";
import { Link } from "react-router-dom";
import ThreeBackground from "../components/ThreeBackground";
import { useAuth } from "../context/AuthContext";
import "./home.css";

export default function Home() {
  const { isAuthenticated, user } = useAuth();

  return (
    <section className="home-container">
      {/* CAPA 1: FONDO 3D */}
      <ThreeBackground />

      {/* CAPA 2: VIÑETA SUTIL */}
      <div className="home-vignette" />

      {/* CAPA 3: ESTRUCTURA PRINCIPAL */}
      <div className="home-layout">
        {/* BARRA SUPERIOR */}
        <header className="home-top-bar">
          <div className="home-status-pill">
            <span className="home-status-dot" />
            <span>
              {isAuthenticated && user?.name
                ? `OPERATOR: ${user.name.toUpperCase()}`
                : "ADS-B NETWORK • LIVE"}
            </span>
          </div>

          <div className="home-coords">
            <span>40.4168° N / 3.7038° W</span>
            <span className="home-divider">•</span>
            <span>SYS_ONLINE</span>
          </div>
        </header>

        {/* CUERPO CENTRAL EN 2 COLUMNAS (CERO COLISIONES) */}
        <div className="home-main-grid">
          {/* COLUMNA IZQUIERDA: IDENTIDAD */}
          <div className="home-hero">
            <span className="home-kicker">01 // REAL-TIME AIRSPACE TELEMETRY</span>
            <h1 className="home-title">VORKUTA</h1>

            {/* Mini-especificaciones técnicas para dar peso visual */}
            <div className="home-specs">
              <div className="home-spec-item">
                <span className="spec-label">PROTOCOL</span>
                <span className="spec-value">ADS-B 1090MHz</span>
              </div>
              <div className="home-spec-item">
                <span className="spec-label">COVERAGE</span>
                <span className="spec-value">GLOBAL FEED</span>
              </div>
              <div className="home-spec-item">
                <span className="spec-label">STATUS</span>
                <span className="spec-value">ACTIVE</span>
              </div>
            </div>
          </div>

          {/* COLUMNA DERECHA: RADAR + AVIÓN ENCUADRADO */}
          <div className="home-visual-stage" aria-hidden="true">
            <div className="home-radar-visual">
              <div className="radar-ring ring-1" />
              <div className="radar-ring ring-2" />
              <div className="radar-ring ring-3" />
              <div className="radar-axis axis-x" />
              <div className="radar-axis axis-y" />
              <div className="radar-sweep" />

              <span className="radar-blip blip-1" data-label="IBE341" />
              <span className="radar-blip blip-2" data-label="RYR802" />
              <span className="radar-blip blip-3" data-label="DLH19A" />
            </div>

            <img
              src="/DEFO.png"
              alt="Vorkuta Aircraft"
              className="home-plane-visual"
            />
          </div>
        </div>

        {/* BARRA INFERIOR */}
        <footer className="home-bottom-bar">
          <div className="home-actions">
            <Link to="/map" className="home-btn-primary">
              <span>Live Map</span>
              <i className="fa fa-arrow-right text-xs" />
            </Link>

            <div className="home-secondary-links">
              <Link to="/scanner/100" className="home-link-ghost">
                Proximity Scanner
              </Link>
              <span className="home-divider">/</span>
              {isAuthenticated ? (
                <Link to="/data/airlines" className="home-link-ghost">
                  Data Hub
                </Link>
              ) : (
                <Link to="/login" className="home-link-ghost">
                  Operator Login
                </Link>
              )}
            </div>
          </div>

          <div className="home-meta">
            <span>MULTI-PROVIDER FEED</span>
            <span className="home-divider">•</span>
            <span>v2.0</span>
          </div>
        </footer>
      </div>
    </section>
  );
}