import React, { useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";
import useCache from "../../hooks/useCache";
import api from "./../../api";
import "./InfoPopup.css";

const CACHE_KEYS = {
  AIRCRAFT_DATA: "aircraftDataCache",
  ROUTE_DATA: "routeDataCache",
  PHOTO_DATA: "aircraftPhotoCache",
};

const DEFAULT_AIRCRAFT_DATA = {
  ICAOTypeCode: "",
  Manufacturer: "Unknown",
  ModeS: "",
  OperatorFlagCode: "",
  RegisteredOwners: "Unknown",
  Registration: "",
  Type: "",
  Model: "",
};

function InfoPopup({ icao, callsign, altitude, speed, position, onClose }) {
  const { getFromCache, setToCache } = useCache();

  const [aircraftData, setAircraftData] = useState(DEFAULT_AIRCRAFT_DATA);
  const [route, setRoute] = useState(" - ");
  const [photoUrl, setPhotoUrl] = useState("/aircrafttemp.png");
  const [loading, setLoading] = useState(true);

  const popupRef = useRef(null);

  // ==========================================
  // CARGA EN PARALELO (Datos + Ruta + Foto real)
  // ==========================================
  useEffect(() => {
    let isMounted = true;

    const fetchAllData = async () => {
      if (!icao) return;

      setLoading(true);
      const icaoUpper = icao.trim().toUpperCase();
      const icaoLower = icao.trim().toLowerCase();
      const cleanCallsign = callsign ? callsign.trim().toUpperCase() : "";

      // 1. Promesa: Datos técnicos del avión (Laravel -> HexDB)
      const fetchAircraft = async () => {
        const cacheKey = `${CACHE_KEYS.AIRCRAFT_DATA}_${icaoUpper}`;
        const cached = getFromCache(cacheKey);
        if (cached) return cached;

        try {
          const res = await api.get(`/hexdb/aircraft/${icaoLower}`);
          if (res.data) {
            const merged = { ...DEFAULT_AIRCRAFT_DATA, ...res.data };
            // Solo cacheamos si tiene matrícula real (no el fallback genérico)
            if (merged.Registration && merged.Registration !== "N/A") {
              setToCache(cacheKey, merged);
            }
            return merged;
          }
        } catch (err) {
          console.warn(`Error datos avión (${icaoLower}):`, err.message);
        }
        return DEFAULT_AIRCRAFT_DATA;
      };

      // 2. Promesa: Ruta del vuelo (Laravel -> HexDB)
      const fetchRoute = async () => {
        if (!cleanCallsign) return " - ";
        const cacheKey = `${CACHE_KEYS.ROUTE_DATA}_${cleanCallsign}`;
        const cached = getFromCache(cacheKey);
        if (cached) return cached;

        try {
          const res = await api.get(`/hexdb/route/${cleanCallsign}`);
          if (res.data && String(res.data).trim().length > 0) {
            const routeText = String(res.data).trim();
            setToCache(cacheKey, routeText);
            return routeText;
          }
        } catch {
          // 204/404: sin ruta registrada
        }
        return " - ";
      };

      // 3. Promesa: Foto real del avión (Planespotters.net)
      const fetchPhoto = async () => {
        const cacheKey = `${CACHE_KEYS.PHOTO_DATA}_${icaoUpper}`;
        const cached = getFromCache(cacheKey);
        if (cached) return cached;

        try {
          const res = await fetch(`https://api.planespotters.net/pub/photos/hex/${icaoLower}`);
          if (res.ok) {
            const data = await res.json();
            const img = data?.photos?.[0]?.thumbnail_large?.src || data?.photos?.[0]?.thumbnail?.src;
            if (img) {
              setToCache(cacheKey, img);
              return img;
            }
          }
        } catch {
          // Si no hay foto, usará la imagen por defecto
        }
        return "/aircrafttemp.png";
      };

      try {
        const [aircraftRes, routeRes, photoRes] = await Promise.all([
          fetchAircraft(),
          fetchRoute(),
          fetchPhoto(),
        ]);

        if (isMounted) {
          setAircraftData(aircraftRes);
          setRoute(routeRes);
          setPhotoUrl(photoRes);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchAllData();

    return () => {
      isMounted = false;
    };
  }, [icao, callsign]);

  // ==========================================
  // POSICIONAMIENTO FLOTANTE (Solo si se usa fuera de Leaflet Popup)
  // ==========================================
  useEffect(() => {
    if (!popupRef.current || !position) return;
    const popupEl = popupRef.current;
    const mapContainer = popupEl.parentElement;
    if (!mapContainer) return;

    const rect = mapContainer.getBoundingClientRect();
    let x = position.x;
    let y = position.y - 120;

    const popupWidth = popupEl.offsetWidth;
    const popupHeight = popupEl.offsetHeight;

    if (x + popupWidth / 2 > rect.width) x = rect.width - popupWidth / 2 - 10;
    if (x - popupWidth / 2 < 0) x = popupWidth / 2 + 10;
    if (y - popupHeight < 0) y = popupHeight + 10;

    popupEl.style.left = `${x}px`;
    popupEl.style.top = `${y}px`;
  }, [position, loading]);

  if (loading) {
    return (
      <div className="popup-card loading">
        <div className="spinner" />
        <span>Loading...</span>
      </div>
    );
  }

  return (
    <div ref={popupRef} className="popup-card floating-popup">
      {onClose && (
        <button className="popup-close-btn" onClick={onClose} aria-label="Cerrar">
          ✕
        </button>
      )}

      <div className="popup-header">
        <h2>{aircraftData?.RegisteredOwners || "Unknown"}</h2>
        <p>{callsign || aircraftData?.ModeS || "N/A"}</p>
      </div>

      <div className="popup-image-container">
        <img
          src={photoUrl}
          alt={`Aeronave ${icao}`}
          loading="lazy"
          onError={({ currentTarget }) => {
            currentTarget.onerror = null;
            currentTarget.src = "/aircrafttemp.png";
          }}
        />
      </div>

      <div className="popup-details">
        <div className="route">{route}</div>

        <div className="specs">
          <span>{aircraftData?.ICAOTypeCode || aircraftData?.Model || aircraftData?.Manufacturer || "Unknown"}</span>
          <span>{aircraftData?.Registration || "N/A"}</span>
        </div>

        <div className="alt-speed">
          <span>{altitude ? Math.round(altitude * 3.2808) : 0} ft</span>
          <span>{speed ? Math.round((speed * 18) / 5) : 0} km/h</span>
        </div>

        <Link to={`/flight-info/${icao}`} className="details-link">
          View flight details →
        </Link>
      </div>
    </div>
  );
}

export default InfoPopup;