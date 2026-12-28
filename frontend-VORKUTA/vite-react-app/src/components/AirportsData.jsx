import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';

const POPULAR_AIRPORTS = [
  { iata: 'MAD', icao: 'LEMD', name: 'Madrid Barajas', country: 'ES', lat: 40.4839, lon: -3.5679 },
  { iata: 'BCN', icao: 'LEBL', name: 'Barcelona El Prat', country: 'ES', lat: 41.2974, lon: 2.0833 },
  { iata: 'LHR', icao: 'EGLL', name: 'London Heathrow', country: 'UK', lat: 51.4700, lon: -0.4543 },
  { iata: 'CDG', icao: 'LFPG', name: 'Paris Charles de Gaulle', country: 'FR', lat: 49.0097, lon: 2.5479 },
  { iata: 'AMS', icao: 'EHAM', name: 'Amsterdam Schiphol', country: 'NL', lat: 52.3080, lon: 4.7642 },
  { iata: 'FRA', icao: 'EDDF', name: 'Frankfurt Intl', country: 'DE', lat: 50.0333, lon: 8.5705 },
];

const formatCoord = (val, pos, neg) => `${Math.abs(val).toFixed(2)}°${val >= 0 ? pos : neg}`;

export default function AirportsData() {
  const [selectedAirport, setSelectedAirport] = useState(null);
  const [airports, setAirports] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const savedState = sessionStorage.getItem('radarState');
    if (savedState) {
      try {
        const parsed = JSON.parse(savedState);
        if (parsed.airport && parsed.flights?.length > 0) {
          setSelectedAirport(parsed.airport);
          setAirports(parsed.flights);
        }
      } catch {}
    }
  }, []);

  const handleFlightClick = (flight) => {
    sessionStorage.setItem('radarState', JSON.stringify({ airport: selectedAirport, flights: airports }));
    navigate(`/flight-info/${flight.icao24}`);
  };

  const handleBackToDashboard = () => {
    sessionStorage.removeItem('radarState');
    setSelectedAirport(null);
    setAirports([]);
  };

  const fetchAreaFlights = useCallback(async (airport) => {
    setLoading(true);
    setError(null);
    setAirports([]);

    try {
      const R = 0.45;
      const statesRes = await api.get('/flights/area', {
        params: {
          lamin: airport.lat - R,
          lomin: airport.lon - R,
          lamax: airport.lat + R,
          lomax: airport.lon + R,
        },
      });

      const rawStates = statesRes.data?.states || [];
      const currentBatch = rawStates.filter((s) => s[1]?.trim()).slice(0, 15);

      const results = await Promise.all(
        currentBatch.map(async (stateVector) => {
          const callsign = stateVector[1].trim().toUpperCase();
          try {
            const telemetry = {
              icao24: stateVector[0],
              longitude: stateVector[5],
              latitude: stateVector[6],
              baro_altitude: stateVector[7] || 0,
              on_ground: Boolean(stateVector[8]),
              velocity: stateVector[9] || 0,
              heading: stateVector[10] || 0,
              vertical_rate: stateVector[11] || 0,
              geo_altitude: stateVector[13] || stateVector[7] || 0,
            };

            const [routeRes, predRes] = await Promise.allSettled([
              api.get(`/hexdb/route/${callsign}`),
              api.post('/predict-delay', { flight_data: telemetry }),
            ]);

            let dep = '---';
            let arr = '---';
            if (routeRes.status === 'fulfilled' && typeof routeRes.value.data === 'string' && routeRes.value.data.includes('-')) {
              [dep, arr] = routeRes.value.data.split('-').map((s) => s.trim());
            }

            return {
              callsign,
              icao24: stateVector[0],
              departure: dep,
              arrival: arr,
              telemetry: {
                alt: Math.round((Number(stateVector[13]) || Number(stateVector[7]) || 0) * 3.28084),
                spd: Math.round((Number(stateVector[9]) || 0) * 3.6),
              },
              prediction: predRes.status === 'fulfilled' ? predRes.value.data : null,
            };
          } catch {
            return null;
          }
        })
      );

      setAirports(results.filter(Boolean));
    } catch (e) {
      console.error(e);
      setError('Connection error. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedAirport && airports.length === 0) {
      fetchAreaFlights(selectedAirport);
    }
  }, [selectedAirport, airports.length, fetchAreaFlights]);

  // VISTA A: SELECTOR DE HUBS (TÁCTICO B&W SIN FOTOS)
  if (!selectedAirport) {
    return (
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-10">
          <h2 className="text-3xl font-extrabold text-black dark:text-white tracking-tight mb-2">
            Global Operations Center
          </h2>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            Select a major hub to perform real-time ADS-B & AI delay scanning
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {POPULAR_AIRPORTS.map((airport) => (
            <div
              key={airport.iata}
              onClick={() => setSelectedAirport(airport)}
              className="group relative h-48 rounded-2xl overflow-hidden cursor-pointer bg-white dark:bg-black border border-neutral-200 dark:border-neutral-800 hover:border-black dark:hover:border-white transition-all duration-300 hover:-translate-y-1 p-6 flex flex-col justify-between"
            >
              {/* Cuadrícula táctica de fondo */}
              <div
                className="absolute inset-0 opacity-[0.04] dark:opacity-[0.08] group-hover:opacity-[0.08] dark:group-hover:opacity-[0.14] transition-opacity pointer-events-none"
                style={{
                  backgroundImage: 'radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)',
                  backgroundSize: '18px 18px',
                }}
              />

              {/* Cabecera técnica */}
              <div className="relative z-10 flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-md bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-[10px] font-mono font-bold tracking-widest text-neutral-600 dark:text-neutral-400">
                  {airport.icao} // {airport.country}
                </span>
                <span className="text-[10px] font-mono text-neutral-400">
                  {formatCoord(airport.lat, 'N', 'S')} {formatCoord(airport.lon, 'E', 'W')}
                </span>
              </div>

              {/* Bloque inferior: IATA + Nombre + Botón Scan */}
              <div className="relative z-10 flex justify-between items-end">
                <div>
                  <h3 className="text-4xl font-black tracking-tight text-black dark:text-white leading-none mb-1.5">
                    {airport.iata}
                  </h3>
                  <p className="font-medium text-xs text-neutral-500 dark:text-neutral-400">
                    {airport.name}
                  </p>
                </div>

                <span className="px-3.5 py-1.5 rounded-full text-xs font-mono font-bold bg-black text-white dark:bg-white dark:text-black opacity-80 group-hover:opacity-100 transition-all">
                  SCAN →
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const statusStyles = {
    ontime: {
      badge: 'bg-neutral-100 text-black border-neutral-300 dark:bg-neutral-900 dark:text-white dark:border-neutral-700',
      bar: 'bg-black dark:bg-white',
    },
    delayed: {
      badge: 'bg-red-50/80 text-red-600 border-red-200 dark:bg-red-950/40 dark:text-red-400 dark:border-red-900/60',
      bar: 'bg-red-500',
    },
    risk: {
      badge: 'bg-neutral-100 text-neutral-700 border-neutral-300 dark:bg-neutral-900 dark:text-neutral-300 dark:border-neutral-700',
      bar: 'bg-neutral-500',
    },
    ground: {
      badge: 'bg-transparent text-neutral-500 border-neutral-200 dark:border-neutral-800 dark:text-neutral-400',
      bar: 'bg-neutral-300 dark:bg-neutral-700',
    },
  };

  // VISTA B: RADAR DEL AEROPUERTO SELECCIONADO
  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <button
          onClick={handleBackToDashboard}
          className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white transition font-bold px-3.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 hover:border-black dark:hover:border-white"
        >
          ← Back to Hubs
        </button>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <h2 className="text-xl font-extrabold text-black dark:text-white tracking-tight">
              Radar: {selectedAirport.iata} <span className="text-neutral-400 font-mono text-sm">({selectedAirport.icao})</span>
            </h2>
            <p className="text-[11px] text-neutral-500 font-mono">
              RADIUS: 50KM • TARGETS: {airports.length}
            </p>
          </div>
          <button
            onClick={() => fetchAreaFlights(selectedAirport)}
            disabled={loading}
            className="px-3.5 py-2 bg-black dark:bg-white hover:opacity-85 disabled:opacity-50 text-white dark:text-black rounded-xl text-xs font-mono font-bold transition"
          >
            <i className={`fa fa-refresh ${loading ? 'fa-spin' : ''}`}></i>
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {airports.map((flight) => {
          const delayMinutes = flight.prediction?.delay_minutes || 0;
          const status = flight.prediction?.status || 'on-time';

          let styleKey = 'ontime';
          let labelText = 'ON TIME';
          if (status === 'delayed') { styleKey = 'delayed'; labelText = 'DELAYED'; }
          else if (status === 'potential_delay') { styleKey = 'risk'; labelText = 'RISK'; }
          else if (status === 'scheduled') { styleKey = 'ground'; labelText = 'TAXI/GND'; }

          const currentStyle = statusStyles[styleKey];

          return (
            <div
              key={flight.icao24}
              onClick={() => handleFlightClick(flight)}
              className="group relative bg-white dark:bg-black border border-neutral-200 dark:border-neutral-800 rounded-2xl p-4 sm:p-5 hover:border-black dark:hover:border-white transition-all cursor-pointer overflow-hidden"
            >
              <div className={`absolute left-0 top-0 bottom-0 w-1 ${currentStyle.bar}`}></div>

              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pl-3">
                <div>
                  <h3 className="text-lg font-extrabold text-black dark:text-white tracking-tight">
                    {flight.callsign}
                  </h3>
                  <div className="flex items-center gap-2 mt-1.5 text-xs font-mono font-bold">
                    <span
                      className={`px-2 py-0.5 rounded border ${
                        flight.departure === selectedAirport.iata
                          ? 'bg-black text-white border-black dark:bg-white dark:text-black dark:border-white'
                          : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 border-neutral-200 dark:border-neutral-800'
                      }`}
                    >
                      {flight.departure}
                    </span>
                    <span className="text-neutral-400">→</span>
                    <span
                      className={`px-2 py-0.5 rounded border ${
                        flight.arrival === selectedAirport.iata
                          ? 'bg-black text-white border-black dark:bg-white dark:text-black dark:border-white'
                          : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 border-neutral-200 dark:border-neutral-800'
                      }`}
                    >
                      {flight.arrival}
                    </span>
                  </div>
                </div>

                <div className="flex gap-6 text-xs text-neutral-500 font-mono">
                  <div>
                    <div className="font-bold text-black dark:text-white text-sm">
                      {flight.telemetry.alt.toLocaleString()} ft
                    </div>
                    <div className="text-[10px] uppercase text-neutral-400">Altitude</div>
                  </div>
                  <div>
                    <div className="font-bold text-black dark:text-white text-sm">
                      {flight.telemetry.spd} km/h
                    </div>
                    <div className="text-[10px] uppercase text-neutral-400">Speed</div>
                  </div>
                </div>

                <div className="flex flex-col items-end min-w-[115px]">
                  <div className={`px-3 py-1 rounded-lg text-[11px] font-mono font-bold flex items-center gap-2 border ${currentStyle.badge}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${currentStyle.bar}`}></span>
                    {labelText}
                  </div>
                  <span className="text-[11px] text-neutral-400 mt-1 font-mono">
                    {status === 'on-time' || status === 'on_time'
                      ? 'On Schedule'
                      : status === 'scheduled'
                      ? 'Ground Ops'
                      : `+${Math.round(delayMinutes)} min est.`}
                  </span>
                </div>
              </div>
            </div>
          );
        })}

        {loading && (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-2 border-black dark:border-white border-t-transparent mx-auto"></div>
            <p className="mt-3 text-xs font-mono uppercase tracking-widest text-neutral-500">
              Scanning local airspace & running AI predictions...
            </p>
          </div>
        )}

        {error && (
          <div className="text-center py-8 text-red-500 dark:text-red-400 text-sm font-medium">{error}</div>
        )}

        {!loading && airports.length === 0 && !error && (
          <div className="text-center py-12 bg-neutral-50 dark:bg-neutral-950 rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-800">
            <p className="text-neutral-600 dark:text-neutral-300 font-medium text-sm">
              No active flights found near {selectedAirport.iata}.
            </p>
            <p className="text-xs font-mono text-neutral-400 mt-1">Try refreshing in a few moments.</p>
          </div>
        )}
      </div>
    </div>
  );
}