import React, { useEffect, useState, useMemo, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "font-awesome/css/font-awesome.min.css";
import "./FlightInfo.css";
import api from "../../api";

// ==========================================
// 1. CONFIGURACIÓN E ICONOS
// ==========================================

const airportIcon = new L.Icon({
    iconUrl: "/icons/a1.png",
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    popupAnchor: [0, -12],
});

const getPlaneIcon = (heading, size) => {
    const safeHeading = Number(heading) || 0;
    let snap = Math.round(safeHeading / 45) * 45;
    if (snap === 360) snap = 0;

    return new L.Icon({
        iconUrl: `/directions/d${snap}.png`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        popupAnchor: [0, -(size / 2)],
        className: "plane-icon-smooth",
    });
};

const isValidLatLng = (lat, lng) =>
    lat !== null &&
    lng !== null &&
    lat !== undefined &&
    lng !== undefined &&
    !isNaN(Number(lat)) &&
    !isNaN(Number(lng)) &&
    Number(lat) >= -90 &&
    Number(lat) <= 90 &&
    Number(lng) >= -180 &&
    Number(lng) <= 180;

// ==========================================
// 2. COMPONENTES UI DEL MAPA
// ==========================================

const MapAutoFit = ({ position, originPos, destPos }) => {
    const map = useMap();

    useEffect(() => {
        const points = [position, originPos, destPos].filter(Boolean);
        if (points.length >= 2) {
            map.fitBounds(L.latLngBounds(points), { padding: [45, 45], maxZoom: 8 });
        } else if (position) {
            map.setView(position, 7);
        }
    }, [originPos?.[0], destPos?.[0]]);

    return null;
};

const ResponsivePlaneMarker = ({ position, heading, flightCode, altitude }) => {
    const map = useMap();
    const [zoom, setZoom] = useState(map.getZoom());

    useMapEvents({
        zoomend: () => setZoom(map.getZoom()),
    });

    const newSize = Math.max(22, Math.min(54, zoom * 4));
    if (!position || !isValidLatLng(position[0], position[1])) return null;

    return (
        <Marker position={position} icon={getPlaneIcon(heading, newSize)} zIndexOffset={1000}>
            <Popup>
                <div className="text-center">
                    <strong>{flightCode || "Vuelo"}</strong><br />
                    Alt: {altitude.toLocaleString()} ft<br />
                    Hdg: {Math.round(Number(heading) || 0)}°
                </div>
            </Popup>
        </Marker>
    );
};

function StatusAlert({ onGround, callSign }) {
    let statusText = "In Air";
    let statusClass = "status-in-air";

    if (!callSign || callSign === "No Callsign") {
        statusText = "Offline / No Callsign";
        statusClass = "status-not-live";
    } else if (onGround) {
        statusText = "On Ground";
        statusClass = "status-on-ground";
    }

    return <div className={`status-alert ${statusClass}`}>{statusText}</div>;
}

const PredictionCard = ({ prediction, loading, error, onRefresh }) => {
    if (loading) {
        return (
            <div className="prediction-card loading-state">
                <i className="fa fa-circle-o-notch fa-spin"></i>
                <span>Analyzing telemetry...</span>
            </div>
        );
    }

    if (error) {
        return (
            <div className="prediction-card error-state">
                <i className="fa fa-exclamation-triangle"></i>
                <span>{error}</span>
                <button onClick={onRefresh} className="retry-btn-card">
                    <i className="fa fa-refresh"></i>
                </button>
            </div>
        );
    }

    if (!prediction) return null;

    const delay = prediction.delay_minutes;
    const severityClass =
        prediction.status === "delayed"
            ? "severe-delay"
            : prediction.status === "potential_delay"
            ? "moderate-delay"
            : prediction.status === "scheduled"
            ? "scheduled-state"
            : "on-time";

    const iconClass =
        prediction.status === "scheduled"
            ? "fa fa-plane"
            : prediction.status === "on-time"
            ? "fa fa-check-circle"
            : "fa fa-clock-o";

    const statusText =
        prediction.status === "scheduled"
            ? "Ground Ops"
            : prediction.status === "on-time"
            ? "On Time"
            : `Risk: ${delay} min`;

    return (
        <div className={`prediction-card ${severityClass}`}>
            <div className="prediction-header">
                <span className="prediction-title">
                    <i className="fa fa-microchip"></i> AI Trend Analysis
                </span>
                <button onClick={onRefresh} className="refresh-card-btn">
                    <i className="fa fa-refresh"></i> Refresh
                </button>
            </div>
            <div className="prediction-meta">
                Updated: {new Date(prediction.calculated_at || Date.now()).toLocaleTimeString()}
            </div>
            <div className="prediction-body">
                <div className="status-icon">
                    <i className={iconClass}></i>
                </div>
                <div className="status-details">
                    <span className="status-main">{statusText}</span>
                    <span className="status-sub">{prediction.explanation || "Analyzing flight profile..."}</span>
                    <div className="probability-bar-bg">
                        <div
                            className="probability-bar-fill"
                            style={{ width: `${Math.min(100, (prediction.predicted_probability || 0) * 100)}%` }}
                        ></div>
                    </div>
                    <span className="prob-text">
                        Risk Probability: {Math.round((prediction.predicted_probability || 0) * 100)}%
                    </span>
                </div>
            </div>
        </div>
    );
};

// ==========================================
// 3. COMPONENTE PRINCIPAL
// ==========================================

function FlightInfo() {
    const { icao } = useParams();
    const navigate = useNavigate();

    const [aircraftData, setAircraftData] = useState({
        Manufacturer: "Unknown",
        Model: "",
        Registration: "N/A",
        RegisteredOwners: "Private / Unknown",
        Type: "",
    });
    const [planeImgSrc, setPlaneImgSrc] = useState("/aircrafttemp.png");
    const [liveData, setLiveData] = useState(null);

    const [origin, setOrigin] = useState("Unknown");
    const [destination, setDestination] = useState("Unknown");
    const [originData, setOriginData] = useState({ airport: "", latitude: null, longitude: null, country_code: "N/A" });
    const [destinationData, setDestinationData] = useState({ airport: "", latitude: null, longitude: null, country_code: "N/A" });

    const [delayPrediction, setDelayPrediction] = useState(null);
    const [predictionError, setPredictionError] = useState(null);
    const [loadingPrediction, setLoadingPrediction] = useState(false);
    const [isRefreshing, setIsRefreshing] = useState(false);

    const fetchPrediction = async (stateVector) => {
        if (!stateVector || !icao) return;
        const telemetry = {
            icao24: icao,
            latitude: stateVector[6],
            longitude: stateVector[5],
            velocity: stateVector[9] || 0,
            heading: stateVector[10] || 0,
            baro_altitude: stateVector[7] || 0,
            geo_altitude: stateVector[13] || stateVector[7] || 0,
            on_ground: Boolean(stateVector[8]),
            vertical_rate: stateVector[11] || 0,
        };

        try {
            setPredictionError(null);
            setLoadingPrediction(true);
            const response = await api.post("/predict-delay", { flight_data: telemetry });
            setDelayPrediction(response.data);
        } catch {
            setPredictionError("AI Unavailable");
        } finally {
            setLoadingPrediction(false);
        }
    };

    const updateRouteInfo = async (callsign) => {
        try {
            const routeRes = await api.get(`/hexdb/route/${callsign}`);
            const routeText = typeof routeRes.data === "string" ? routeRes.data.trim() : "";
            if (!routeText || routeText.includes("Unknown") || !routeText.includes("-")) return;

            const [org, dst] = routeText.split("-").map((s) => s?.trim());
            if (!org || !dst) return;

            setOrigin(org);
            setDestination(dst);

            const [orgRes, dstRes] = await Promise.allSettled([
                api.get(`/hexdb/airport/${org}`),
                api.get(`/hexdb/airport/${dst}`),
            ]);

            if (orgRes.status === "fulfilled") {
                const d = orgRes.value.data;
                const lat = d?.latitude ?? d?.lat;
                const lon = d?.longitude ?? d?.lon;
                if (isValidLatLng(lat, lon)) {
                    setOriginData({
                        airport: d.airport || d.name || org,
                        latitude: Number(lat),
                        longitude: Number(lon),
                        country_code: d.country_code || d.country || "N/A",
                    });
                }
            }

            if (dstRes.status === "fulfilled") {
                const d = dstRes.value.data;
                const lat = d?.latitude ?? d?.lat;
                const lon = d?.longitude ?? d?.lon;
                if (isValidLatLng(lat, lon)) {
                    setDestinationData({
                        airport: d.airport || d.name || dst,
                        latitude: Number(lat),
                        longitude: Number(lon),
                        country_code: d.country_code || d.country || "N/A",
                    });
                }
            }
        } catch (e) {
            console.warn("Error al actualizar la ruta:", e);
        }
    };

    const fetchFlightData = useCallback(async () => {
        if (!icao) return;
        setIsRefreshing(true);
        try {
            const response = await api.get(`/flight-live/${icao.toLowerCase().trim()}`);
            const data = response.data;

            if (data?.states?.[0] && isValidLatLng(data.states[0][6], data.states[0][5])) {
                setLiveData(data);
                const callsign = (data.states[0][1] || "").trim();
                if (callsign && callsign !== "No Callsign") {
                    updateRouteInfo(callsign);
                    fetchPrediction(data.states[0]);
                }
            }
        } catch (error) {
            console.error("Error al obtener flight-live:", error);
        } finally {
            setIsRefreshing(false);
        }
    }, [icao]);

    useEffect(() => {
        if (!icao) return;
        const cleanIcao = String(icao).toLowerCase().trim();

        setLiveData(null);
        setDelayPrediction(null);
        setPlaneImgSrc("/aircrafttemp.png");
        setOrigin("Unknown");
        setDestination("Unknown");
        setOriginData({ airport: "", latitude: null, longitude: null, country_code: "N/A" });
        setDestinationData({ airport: "", latitude: null, longitude: null, country_code: "N/A" });

        // Datos del avión (HexDB)
        api.get(`/hexdb/aircraft/${cleanIcao}`)
            .then((r) => r.data && setAircraftData(r.data))
            .catch(() => {});

        // Foto real del avión (Planespotters.net)
        fetch(`https://api.planespotters.net/pub/photos/hex/${cleanIcao}`)
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
                const img = data?.photos?.[0]?.thumbnail_large?.src || data?.photos?.[0]?.thumbnail?.src;
                if (img) setPlaneImgSrc(img);
            })
            .catch(() => {});

        fetchFlightData();
    }, [icao, fetchFlightData]);

    const currentFlight = liveData?.states?.[0];
    const lastUpdate = currentFlight?.[4] ? new Date(currentFlight[4] * 1000) : null;

    const position = useMemo(() => {
        if (!currentFlight) return null;
        const lat = Number(currentFlight[6]);
        const lon = Number(currentFlight[5]);
        return isValidLatLng(lat, lon) ? [lat, lon] : null;
    }, [currentFlight]);

    const originPos = useMemo(
        () => (isValidLatLng(originData.latitude, originData.longitude) ? [originData.latitude, originData.longitude] : null),
        [originData]
    );

    const destPos = useMemo(
        () => (isValidLatLng(destinationData.latitude, destinationData.longitude) ? [destinationData.latitude, destinationData.longitude] : null),
        [destinationData]
    );

    const heading = Number(currentFlight?.[10]) || 0;
    const displayAltitude = currentFlight
        ? Math.round(((Number(currentFlight[13]) || Number(currentFlight[7])) || 0) * 3.28084)
        : 0;
    const displaySpeed = currentFlight ? Math.round((Number(currentFlight[9]) * 18) / 5) : 0;

    return (
        <div className="flight-info-container">
            <div className="flight-header">
                <div style={{ display: "flex", alignItems: "center", gap: "15px" }}>
                    <button onClick={() => navigate(-1)} className="back-btn-header" title="Go Back">
                        <i className="fa fa-arrow-left"></i>
                    </button>
                    <h2>{currentFlight?.[1]?.trim() || icao?.toUpperCase() || "Cargando..."}</h2>
                    <button onClick={fetchFlightData} className="refresh-btn" title="Refresh">
                        <i className={`fa fa-refresh ${isRefreshing ? "fa-spin" : ""}`}></i>
                    </button>
                </div>
                {lastUpdate && <p className="last-update">Updated: {lastUpdate.toLocaleTimeString()}</p>}
            </div>

            <StatusAlert onGround={Boolean(currentFlight?.[8])} callSign={currentFlight?.[1]} />

            <div className="flight-content">
                <div className="map-container">
                    {position ? (
                        <MapContainer center={position} zoom={7} scrollWheelZoom className="flight-map">
                            <TileLayer
                                attribution="&copy; OpenStreetMap"
                                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                            />

                            <MapAutoFit position={position} originPos={originPos} destPos={destPos} />

                            {originPos && (
                                <Marker position={originPos} icon={airportIcon}>
                                    <Popup><strong>Origin:</strong> {originData.airport || origin}</Popup>
                                </Marker>
                            )}

                            {destPos && (
                                <Marker position={destPos} icon={airportIcon}>
                                    <Popup><strong>Destination:</strong> {destinationData.airport || destination}</Popup>
                                </Marker>
                            )}

                            {/* Tramo ya recorrido (azul sólido) */}
                            {originPos && !currentFlight?.[8] && (
                                <Polyline
                                    positions={[originPos, position]}
                                    pathOptions={{ color: "#2563eb", weight: 3, opacity: 0.85 }}
                                />
                            )}

                            {/* Tramo restante (gris discontinuo) */}
                            {destPos && !currentFlight?.[8] && (
                                <Polyline
                                    positions={[position, destPos]}
                                    pathOptions={{ color: "#9ca3af", weight: 2, dashArray: "6, 8" }}
                                />
                            )}

                            <ResponsivePlaneMarker
                                position={position}
                                heading={heading}
                                flightCode={currentFlight?.[1]}
                                altitude={displayAltitude}
                            />
                        </MapContainer>
                    ) : (
                        <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#f3f4f6", borderRadius: "12px" }}>
                            <p style={{ color: "#6b7280" }}>
                                {isRefreshing ? "Cargando posición en vivo..." : "Posición radar no disponible"}
                            </p>
                        </div>
                    )}
                </div>

                <div className="flight-details">
                    <div className="route-info">
                        <h3>Flight Route</h3>
                        <div className="route-airports">
                            <div className="airport">
                                <div className="airport-label">From</div>
                                <div className="airport-name">{originData.airport || origin}</div>
                                <div className="airport-code">
                                    {originData.country_code && originData.country_code !== "N/A" && (
                                        <img
                                            src={`https://flagcdn.com/w40/${String(originData.country_code).toLowerCase()}.png`}
                                            alt="Flag"
                                            style={{ width: "20px", display: "inline-block", marginRight: "6px", verticalAlign: "middle" }}
                                            onError={(e) => { e.target.style.display = "none"; }}
                                        />
                                    )}
                                    <span>{origin}</span>
                                </div>
                            </div>

                            <div className="route-separator">→</div>

                            <div className="airport">
                                <div className="airport-label">To</div>
                                <div className="airport-name">{destinationData.airport || destination}</div>
                                <div className="airport-code">
                                    {destinationData.country_code && destinationData.country_code !== "N/A" && (
                                        <img
                                            src={`https://flagcdn.com/w40/${String(destinationData.country_code).toLowerCase()}.png`}
                                            alt="Flag"
                                            style={{ width: "20px", display: "inline-block", marginRight: "6px", verticalAlign: "middle" }}
                                            onError={(e) => { e.target.style.display = "none"; }}
                                        />
                                    )}
                                    <span>{destination}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="flight-stats">
                        <div className="stat-item">
                            <div className="stat-label">Altitude (GPS)</div>
                            <div className="stat-value">{displayAltitude.toLocaleString()} ft</div>
                        </div>
                        <div className="stat-item">
                            <div className="stat-label">Ground Speed</div>
                            <div className="stat-value">{displaySpeed} km/h</div>
                        </div>
                        <PredictionCard
                            prediction={delayPrediction}
                            loading={loadingPrediction || isRefreshing}
                            error={predictionError}
                            onRefresh={fetchFlightData}
                        />
                    </div>
                </div>

                <div className="aircraft-info">
                    <h3>Aircraft Details</h3>
                    <div className="aircraft-content">
                        <div className="aircraft-text">
                            <div className="info-row">
                                <span className="info-label">Reg:</span>
                                <span className="info-value">{aircraftData?.Registration || "N/A"}</span>
                            </div>
                            <div className="info-row">
                                <span className="info-label">Type:</span>
                                <span className="info-value">
                                    {`${aircraftData?.Manufacturer || ""} ${aircraftData?.Type || aircraftData?.Model || ""}`.trim() || "Unknown"}
                                </span>
                            </div>
                            <div className="info-row">
                                <span className="info-label">Airline:</span>
                                <span className="info-value">{aircraftData?.RegisteredOwners || "Private / Unknown"}</span>
                            </div>
                        </div>
                        <div className="aircraft-image">
                            <img
                                src={planeImgSrc}
                                alt="Aircraft"
                                onError={(e) => {
                                    e.target.onerror = null;
                                    e.target.src = "/aircrafttemp.png";
                                }}
                            />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default FlightInfo;