import React, { useEffect, useState, useCallback } from 'react';
import api from './../api';

const TOP_AIRLINES = [
  { iata: 'IBE', name: 'Iberia', logo: 'https://images.kiwi.com/airlines/64/IB.png' },
  { iata: 'VLG', name: 'Vueling', logo: 'https://images.kiwi.com/airlines/64/VY.png' },
  { iata: 'RYR', name: 'Ryanair', logo: 'https://images.kiwi.com/airlines/64/FR.png' },
  { iata: 'AEA', name: 'Air Europa', logo: 'https://images.kiwi.com/airlines/64/UX.png' },
  { iata: 'DLH', name: 'Lufthansa', logo: 'https://images.kiwi.com/airlines/64/LH.png' },
  { iata: 'AFR', name: 'Air France', logo: 'https://images.kiwi.com/airlines/64/AF.png' },
  { iata: 'BAW', name: 'British Airways', logo: 'https://images.kiwi.com/airlines/64/BA.png' },
  { iata: 'UAE', name: 'Emirates', logo: 'https://images.kiwi.com/airlines/64/EK.png' },
  { iata: 'DAL', name: 'Delta Air Lines', logo: 'https://images.kiwi.com/airlines/64/DL.png' },
  { iata: 'AAL', name: 'American Airlines', logo: 'https://images.kiwi.com/airlines/64/AA.png' },
  { iata: 'KLM', name: 'KLM Royal Dutch', logo: 'https://images.kiwi.com/airlines/64/KL.png' },
  { iata: 'QTR', name: 'Qatar Airways', logo: 'https://images.kiwi.com/airlines/64/QR.png' },
];

export default function AirlinesData() {
  const [airlineStats, setAirlineStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [totalFlightsScanned, setTotalFlightsScanned] = useState(0);

  const analyzeGlobalTraffic = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get('/flights/live');
      const allFlights = response.data?.states || [];
      setTotalFlightsScanned(allFlights.length);

      const stats = {};
      TOP_AIRLINES.forEach((airline) => {
        stats[airline.iata] = { count: 0, airCount: 0, groundCount: 0, totalVelocity: 0, totalAltitude: 0 };
      });

      allFlights.forEach((flight) => {
        const callsign = flight[1]?.trim().toUpperCase();
        if (!callsign || callsign.length < 3) return;

        const prefix = callsign.substring(0, 3);
        if (stats[prefix]) {
          stats[prefix].count++;
          const onGround = Boolean(flight[8]);
          const velocity = Number(flight[9]) || 0;
          const altitude = Number(flight[13]) || Number(flight[7]) || 0;

          if (onGround) {
            stats[prefix].groundCount++;
          } else {
            stats[prefix].airCount++;
            stats[prefix].totalVelocity += velocity;
            stats[prefix].totalAltitude += altitude;
          }
        }
      });

      setAirlineStats(stats);
    } catch (error) {
      console.error('Error analizando tráfico:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    analyzeGlobalTraffic();
  }, [analyzeGlobalTraffic]);

  const sortedAirlines = [...TOP_AIRLINES].sort(
    (a, b) => (airlineStats[b.iata]?.count || 0) - (airlineStats[a.iata]?.count || 0)
  );

  return (
    <div className="max-w-7xl mx-auto">
      <div className="text-center mb-10">
        <h2 className="text-3xl font-extrabold text-black dark:text-white tracking-tight mb-2">
          Airline Fleet Monitor
        </h2>
        <p className="text-sm text-neutral-500 dark:text-neutral-400 max-w-xl mx-auto">
          Real-time operational analysis of major carriers across global ADS-B hubs.
        </p>

        {!loading && (
          <div className="mt-5 flex items-center justify-center gap-3 flex-wrap">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-neutral-100 dark:bg-neutral-900 text-black dark:text-white rounded-full text-xs font-mono font-bold border border-neutral-200 dark:border-neutral-800">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-black dark:bg-white opacity-60"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-black dark:bg-white"></span>
              </span>
              Analyzing {totalFlightsScanned.toLocaleString()} active aircraft
            </div>
            <button
              onClick={analyzeGlobalTraffic}
              className="px-4 py-2 bg-black dark:bg-white hover:opacity-85 text-white dark:text-black rounded-full text-xs font-mono font-bold transition"
            >
              <i className="fa fa-refresh mr-1.5"></i> Refresh
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <div className="animate-spin rounded-full h-9 w-9 border-2 border-black dark:border-white border-t-transparent mb-4"></div>
          <p className="text-xs text-neutral-500 animate-pulse font-mono uppercase tracking-widest">
            Aggregating global data streams...
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sortedAirlines.map((airline) => {
            const data = airlineStats[airline.iata] || { count: 0, groundCount: 0, airCount: 0, totalVelocity: 0, totalAltitude: 0 };
            const avgSpeed = data.airCount > 0 ? Math.round((data.totalVelocity / data.airCount) * 3.6) : 0;
            const avgAlt = data.airCount > 0 ? Math.round((data.totalAltitude / data.airCount) * 3.28084) : 0;
            const efficiency = data.count > 0 ? Math.round((data.airCount / data.count) * 100) : 0;

            let statusStyle = 'optimal';
            let statusText = 'OPTIMAL';
            if (data.count === 0) {
              statusStyle = 'offline'; statusText = 'NO SIGNAL';
            } else if (efficiency < 40) {
              statusStyle = 'ground'; statusText = 'GROUND OPS';
            } else if (efficiency > 85) {
              statusStyle = 'peak'; statusText = 'PEAK OPS';
            }

            const badges = {
              peak: 'bg-black text-white border-black dark:bg-white dark:text-black dark:border-white',
              optimal: 'bg-neutral-100 text-black border-neutral-300 dark:bg-neutral-900 dark:text-white dark:border-neutral-700',
              ground: 'bg-neutral-100 text-neutral-600 border-neutral-200 dark:bg-neutral-900 dark:text-neutral-300 dark:border-neutral-800',
              offline: 'bg-transparent text-neutral-400 border-neutral-200 dark:border-neutral-800',
            };

            return (
              <div
                key={airline.iata}
                className="bg-white dark:bg-black rounded-2xl p-6 shadow-sm dark:shadow-none hover:border-black dark:hover:border-white transition-all border border-neutral-200 dark:border-neutral-800"
              >
                <div className="flex justify-between items-start mb-5">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-xl bg-white p-1.5 border border-neutral-200 dark:border-neutral-800 flex items-center justify-center">
                      <img src={airline.logo} alt={airline.name} className="w-full h-full object-contain" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-black dark:text-white leading-tight">{airline.name}</h3>
                      <span className="text-xs font-mono text-neutral-400">{airline.iata}</span>
                    </div>
                  </div>
                  <span className={`px-2 py-1 rounded-md text-[10px] font-mono font-bold tracking-wider border ${badges[statusStyle]}`}>
                    {statusText}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 mb-5">
                  <div className="text-center p-2.5 bg-neutral-50 dark:bg-neutral-950 border border-neutral-100 dark:border-neutral-900 rounded-xl">
                    <div className="text-lg font-extrabold font-mono text-black dark:text-white">{data.count}</div>
                    <div className="text-[9px] text-neutral-400 uppercase font-mono font-semibold">Detected</div>
                  </div>
                  <div className="text-center p-2.5 bg-neutral-50 dark:bg-neutral-950 border border-neutral-100 dark:border-neutral-900 rounded-xl">
                    <div className="text-lg font-extrabold font-mono text-black dark:text-white">{data.airCount}</div>
                    <div className="text-[9px] text-neutral-400 uppercase font-mono font-semibold">Airborne</div>
                  </div>
                  <div className="text-center p-2.5 bg-neutral-50 dark:bg-neutral-950 border border-neutral-100 dark:border-neutral-900 rounded-xl">
                    <div className="text-lg font-extrabold font-mono text-black dark:text-white">{avgSpeed}</div>
                    <div className="text-[9px] text-neutral-400 uppercase font-mono font-semibold">Avg km/h</div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-neutral-500 font-medium">Airborne Ratio</span>
                    <span className="font-mono font-bold text-black dark:text-white">{efficiency}%</span>
                  </div>
                  <div className="w-full bg-neutral-100 dark:bg-neutral-900 rounded-full h-1.5 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-700 bg-black dark:bg-white"
                      style={{ width: `${efficiency}%` }}
                    ></div>
                  </div>
                  <p className="text-[10px] text-neutral-400 text-right font-mono">
                    Avg Altitude: {avgAlt.toLocaleString()} ft
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}