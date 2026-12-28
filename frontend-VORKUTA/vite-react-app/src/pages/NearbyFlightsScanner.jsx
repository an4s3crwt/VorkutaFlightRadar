import React, { useState, useEffect, useMemo } from "react";
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import api from "./../api";
import { useNavigate, useParams } from "react-router-dom";

// Iconos pre-creados fuera del componente (máximo rendimiento)
const PLANE_ICONS = [0, 45, 90, 135, 180, 225, 270, 315].reduce((acc, deg) => {
    acc[deg] = new L.Icon({
        iconUrl: `/directions/d${deg}.png`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
        popupAnchor: [0, -12],
    });
    return acc;
}, {});

const getPlaneIcon = (heading) => {
    const snap = (Math.round((Number(heading) || 0) / 45) * 45) % 360;
    return PLANE_ICONS[snap] || PLANE_ICONS[0];
};

// Pin monocromo de posición del usuario
const userIcon = new L.DivIcon({
    className: "custom-user-pin",
    html: `<div style="width:14px;height:14px;background:#000000;border:3px solid #ffffff;border-radius:50%;box-shadow:0 0 0 6px rgba(0,0,0,0.22);"></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
});

// Controlador de zoom automático según el radio elegido
function AutoMapController({ lat, lon, radius }) {
    const map = useMap();
    useEffect(() => {
        if (!lat || !lon) return;
        let targetZoom = 9;
        if (radius <= 25) targetZoom = 11;
        else if (radius <= 50) targetZoom = 10;
        else if (radius <= 100) targetZoom = 9;
        else if (radius <= 250) targetZoom = 7;
        else targetZoom = 6;

        map.flyTo([lat, lon], targetZoom, { duration: 0.8 });
    }, [lat, lon, radius, map]);
    return null;
}

const RADIUS_OPTIONS = [
    { value: 25, label: "25 km", desc: "Local" },
    { value: 50, label: "50 km", desc: "City" },
    { value: 100, label: "100 km", desc: "Metro" },
    { value: 250, label: "250 km", desc: "Regional" },
    { value: 450, label: "450 km", desc: "Max Range" },
];

export default function NearbyFlightsScanner() {
    const { radius } = useParams();
    const navigate = useNavigate();

    const initialRadius = radius ? parseInt(radius, 10) : 100;

    const [location, setLocation] = useState(null);
    const [flights, setFlights] = useState([]);
    const [searchTerm, setSearchTerm] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [scanRadius, setScanRadius] = useState(initialRadius);

    // Restaurar sesión o iniciar escaneo al cambiar el radio en la URL
    useEffect(() => {
        const savedState = sessionStorage.getItem("scannerState");

        if (radius) {
            const r = parseInt(radius, 10);
            setScanRadius(r);

            if (savedState) {
                try {
                    const parsed = JSON.parse(savedState);
                    if (parsed.location) {
                        setLocation(parsed.location);
                        fetchNearbyFlights(parsed.location.lat, parsed.location.lon, r);
                        return;
                    }
                } catch {}
            }
            startGpsSequence(r);
        } else if (savedState) {
            try {
                const parsed = JSON.parse(savedState);
                if (parsed.location) {
                    setLocation(parsed.location);
                    setFlights(parsed.flights || []);
                    setScanRadius(parsed.radius || 100);
                    navigate(`/scanner/${parsed.radius || 100}`, { replace: true });
                }
            } catch {
                sessionStorage.removeItem("scannerState");
            }
        }
    }, [radius]);

    const startGpsSequence = (radiusToScan) => {
        if (location) {
            fetchNearbyFlights(location.lat, location.lon, radiusToScan);
            return;
        }

        setLoading(true);
        setError(null);

        if (!navigator.geolocation) {
            setError("Tu navegador no soporta geolocalización.");
            setLoading(false);
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const coords = { lat: pos.coords.latitude, lon: pos.coords.longitude };
                setLocation(coords);
                fetchNearbyFlights(coords.lat, coords.lon, radiusToScan);
            },
            () => {
                setLoading(false);
                setError("Acceso al GPS denegado. Activa la ubicación o usa el modo demo.");
            },
            { enableHighAccuracy: true, timeout: 8000 }
        );
    };

    const useDemoLocation = () => {
        const madrid = { lat: 40.4168, lon: -3.7038 };
        setLocation(madrid);
        setError(null);
        sessionStorage.setItem(
            "scannerState",
            JSON.stringify({ location: madrid, flights: [], radius: scanRadius })
        );
        navigate(`/scanner/${scanRadius}`);
        fetchNearbyFlights(madrid.lat, madrid.lon, scanRadius);
    };

    const fetchNearbyFlights = async (lat, lon, r) => {
        setLoading(true);
        setError(null);

        try {
            const res = await api.get("/flights/nearby", {
                params: { lat, lon, radius: r },
            });

            const foundFlights = res.data?.nearby_flights || [];
            setFlights(foundFlights);

            sessionStorage.setItem(
                "scannerState",
                JSON.stringify({ location: { lat, lon }, flights: foundFlights, radius: r })
            );
        } catch (e) {
            console.error(e);
            setError("No se pudo conectar con el radar.");
        } finally {
            setLoading(false);
        }
    };

    const handleRadiusChange = (newRadius) => {
        setScanRadius(newRadius);
        navigate(`/scanner/${newRadius}`);
    };

    const handleFlightClick = (icao) => {
        if (!icao) return;
        sessionStorage.setItem(
            "scannerState",
            JSON.stringify({ location, flights, radius: scanRadius })
        );
        navigate(`/flight-info/${icao.toLowerCase()}`);
    };

    const filteredFlights = useMemo(() => {
        if (!searchTerm.trim()) return flights;
        const q = searchTerm.trim().toLowerCase();
        return flights.filter(
            (f) =>
                (f[1] || "").toLowerCase().includes(q) ||
                (f[0] || "").toLowerCase().includes(q) ||
                (f[2] || "").toLowerCase().includes(q)
        );
    }, [flights, searchTerm]);

    // VISTA A: PANTALLA DE INICIO (MONOCROMA)
    if (!location && !loading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-full p-4">
                <div className="bg-white dark:bg-black p-8 sm:p-10 rounded-3xl shadow-xl dark:shadow-none max-w-md w-full border border-neutral-200 dark:border-neutral-800 text-center">
                    <div className="relative w-20 h-20 mx-auto mb-6 flex items-center justify-center">
                        <span className="absolute inset-0 rounded-full bg-black/10 dark:bg-white/15 animate-ping"></span>
                        <div className="relative w-20 h-20 bg-black dark:bg-white rounded-full flex items-center justify-center">
                            <i className="fa fa-crosshairs text-3xl text-white dark:text-black"></i>
                        </div>
                    </div>

                    <h2 className="text-2xl sm:text-3xl font-extrabold text-black dark:text-white tracking-tight mb-2">
                        Airspace Scanner
                    </h2>
                    <p className="text-sm text-neutral-500 dark:text-neutral-400 mb-7">
                        Detecta vuelos reales sobrevolando tu posición en tiempo real.
                    </p>

                    <div className="mb-6 text-left">
                        <label className="block text-[11px] font-mono font-bold text-neutral-400 uppercase tracking-widest mb-2 ml-1">
                            Radio de escaneo
                        </label>
                        <div className="grid grid-cols-5 gap-1.5">
                            {RADIUS_OPTIONS.map((opt) => (
                                <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => setScanRadius(opt.value)}
                                    className={`py-2.5 px-1 rounded-xl text-xs font-mono font-bold transition-all border ${
                                        scanRadius === opt.value
                                            ? "bg-black text-white border-black dark:bg-white dark:text-black dark:border-white"
                                            : "bg-neutral-50 dark:bg-neutral-950 text-neutral-600 dark:text-neutral-400 border-neutral-200 dark:border-neutral-800 hover:border-black dark:hover:border-white"
                                    }`}
                                >
                                    {opt.value}km
                                </button>
                            ))}
                        </div>
                    </div>

                    {error && (
                        <div className="mb-5 p-3 bg-red-50/70 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 rounded-xl text-xs font-medium">
                            {error}
                        </div>
                    )}

                    <button
                        onClick={() => navigate(`/scanner/${scanRadius}`)}
                        className="w-full py-3.5 bg-black dark:bg-white hover:opacity-85 active:scale-[0.98] text-white dark:text-black rounded-xl font-bold text-sm tracking-wide transition-all mb-3"
                    >
                        <i className="fa fa-location-arrow mr-2"></i> Activar Radar GPS
                    </button>

                    <button
                        onClick={useDemoLocation}
                        className="w-full py-2.5 bg-transparent hover:bg-neutral-100 dark:hover:bg-neutral-900 text-neutral-500 dark:text-neutral-400 rounded-xl font-mono font-semibold text-xs transition"
                    >
                        Probar sin GPS (Madrid)
                    </button>
                </div>
            </div>
        );
    }

    // VISTA B: RADAR ACTIVO (MONOCROMO)
    return (
        <div className="flex flex-col h-full rounded-3xl overflow-hidden bg-white dark:bg-black border border-neutral-200 dark:border-neutral-800 shadow-xl dark:shadow-none">
            {/* HEADER */}
            <div className="bg-white dark:bg-black px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800 flex flex-wrap justify-between items-center gap-3 z-20">
                <div className="flex items-center gap-3">
                    <span className="relative flex h-2.5 w-2.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-60 bg-black dark:bg-white"></span>
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-black dark:bg-white"></span>
                    </span>
                    <div>
                        <h1 className="text-sm font-extrabold text-black dark:text-white leading-tight tracking-tight">
                            Live Proximity Radar
                        </h1>
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-mono">
                            {filteredFlights.length} AIRCRAFT • {scanRadius} KM RADIUS
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <div className="hidden sm:flex bg-neutral-100 dark:bg-neutral-900 p-1 rounded-xl gap-1 border border-neutral-200 dark:border-neutral-800">
                        {RADIUS_OPTIONS.map((opt) => (
                            <button
                                key={opt.value}
                                onClick={() => handleRadiusChange(opt.value)}
                                className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition ${
                                    scanRadius === opt.value
                                        ? "bg-black text-white dark:bg-white dark:text-black shadow-sm"
                                        : "text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white"
                                }`}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>

                    <select
                        value={scanRadius}
                        onChange={(e) => handleRadiusChange(Number(e.target.value))}
                        className="sm:hidden bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold text-black dark:text-white outline-none"
                    >
                        {RADIUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                                {opt.label}
                            </option>
                        ))}
                    </select>

                    <button
                        onClick={() => location && fetchNearbyFlights(location.lat, location.lon, scanRadius)}
                        disabled={loading}
                        className="px-3.5 py-2 bg-black dark:bg-white hover:opacity-85 disabled:opacity-50 text-white dark:text-black rounded-xl text-xs font-mono font-bold transition flex items-center gap-1.5"
                    >
                        <i className={`fa fa-refresh ${loading ? "fa-spin" : ""}`}></i>
                        <span className="hidden sm:inline">Scan</span>
                    </button>
                </div>
            </div>

            {/* CONTENIDO PRINCIPAL */}
            <div className="flex-1 flex flex-col md:flex-row relative overflow-hidden">
                {/* LISTA LATERAL */}
                <div className="w-full md:w-80 lg:w-96 h-64 md:h-auto bg-white dark:bg-black border-b md:border-b-0 md:border-r border-neutral-200 dark:border-neutral-800 flex flex-col z-10">
                    <div className="p-3 border-b border-neutral-100 dark:border-neutral-900">
                        <div className="relative">
                            <i className="fa fa-search absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 text-xs"></i>
                            <input
                                type="text"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                placeholder="Filtrar por callsign o matrícula..."
                                className="w-full pl-8 pr-3 py-2 bg-neutral-100 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs rounded-xl text-black dark:text-white placeholder-neutral-400 outline-none focus:border-black dark:focus:border-white transition-colors"
                            />
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-900">
                        {filteredFlights.length === 0 ? (
                            <div className="p-8 text-center text-neutral-400 flex flex-col items-center justify-center h-full">
                                {loading ? (
                                    <>
                                        <div className="animate-spin rounded-full h-7 w-7 border-2 border-black dark:border-white border-t-transparent mb-3"></div>
                                        <p className="text-xs font-mono">Escaneando espacio aéreo...</p>
                                    </>
                                ) : (
                                    <>
                                        <i className="fa fa-plane text-3xl mb-2 opacity-30"></i>
                                        <p className="text-sm font-medium text-neutral-600 dark:text-neutral-300">
                                            Sin vuelos en {scanRadius} km
                                        </p>
                                        <p className="text-xs mt-1 font-mono text-neutral-400">
                                            Prueba a ampliar el radio
                                        </p>
                                    </>
                                )}
                            </div>
                        ) : (
                            filteredFlights.map((flight, idx) => {
                                const dist = Number(flight[flight.length - 1]) || 0;
                                const altFt = Math.round((flight[7] || 0) * 3.28084);
                                const speedKmh = Math.round((flight[9] || 0) * 3.6);

                                return (
                                    <div
                                        key={flight[0]}
                                        onClick={() => handleFlightClick(flight[0])}
                                        className="p-3.5 hover:bg-neutral-100 dark:hover:bg-neutral-900 cursor-pointer transition flex justify-between items-center group"
                                    >
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <h3 className="font-bold text-black dark:text-white text-sm">
                                                    {flight[1]?.trim() || flight[0].toUpperCase()}
                                                </h3>
                                                {idx === 0 && (
                                                    <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-black text-white dark:bg-white dark:text-black rounded-md">
                                                        CLOSEST
                                                    </span>
                                                )}
                                            </div>
                                            <div className="flex gap-3 mt-1 text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
                                                <span>
                                                    <i className="fa fa-arrow-up text-[10px] mr-1"></i>
                                                    {altFt.toLocaleString()} ft
                                                </span>
                                                <span>
                                                    <i className="fa fa-tachometer text-[10px] mr-1"></i>
                                                    {speedKmh} km/h
                                                </span>
                                            </div>
                                        </div>

                                        <div className="text-right flex items-center gap-2">
                                            <span className="px-2.5 py-1 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-black dark:text-white rounded-lg text-xs font-extrabold font-mono">
                                                {dist.toFixed(1)} km
                                            </span>
                                            <i className="fa fa-chevron-right text-xs text-neutral-300 dark:text-neutral-700 group-hover:text-black dark:group-hover:text-white transition"></i>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>

                {/* MAPA INTERACTIVO */}
                <div className="flex-1 relative bg-neutral-100 dark:bg-neutral-950">
                    {location && (
                        <MapContainer center={[location.lat, location.lon]} zoom={9} style={{ height: "100%", width: "100%" }}>
                            <TileLayer
                                attribution="&copy; OpenStreetMap"
                                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                            />

                            <AutoMapController lat={location.lat} lon={location.lon} radius={scanRadius} />

                            <Circle
                                center={[location.lat, location.lon]}
                                radius={scanRadius * 1000}
                                pathOptions={{
                                    color: "#000000",
                                    fillColor: "#000000",
                                    fillOpacity: 0.05,
                                    dashArray: "8, 8",
                                    weight: 1.5,
                                }}
                            />

                            <Marker position={[location.lat, location.lon]} icon={userIcon}>
                                <Popup>
                                    <div className="text-center font-mono font-bold text-xs">Tu posición</div>
                                </Popup>
                            </Marker>

                            {filteredFlights.map((flight) => {
                                const dist = Number(flight[flight.length - 1]) || 0;
                                return (
                                    <Marker
                                        key={flight[0]}
                                        position={[flight[6], flight[5]]}
                                        icon={getPlaneIcon(flight[10])}
                                    >
                                        <Popup>
                                            <div className="text-center font-sans p-1">
                                                <div className="font-bold text-sm text-black">{flight[1]?.trim() || flight[0].toUpperCase()}</div>
                                                <div className="text-xs font-mono text-neutral-500 my-1">
                                                    {Math.round((flight[7] || 0) * 3.28084).toLocaleString()} ft • {dist.toFixed(1)} km
                                                </div>
                                                <button
                                                    onClick={() => handleFlightClick(flight[0])}
                                                    className="mt-1 px-3 py-1 bg-black text-white text-xs font-mono font-bold rounded-lg hover:opacity-85 transition"
                                                >
                                                    Ver detalles →
                                                </button>
                                            </div>
                                        </Popup>
                                    </Marker>
                                );
                            })}
                        </MapContainer>
                    )}
                </div>
            </div>
        </div>
    );
}