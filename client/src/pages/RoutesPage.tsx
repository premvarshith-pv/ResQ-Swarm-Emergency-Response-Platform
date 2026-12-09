import React, { useEffect, useState } from 'react';
import { Route as RouteIcon } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';

export function RoutesPage() {
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [roads, setRoads] = useState<any[]>([]);
  const [originCode, setOriginCode] = useState('WH-CENTRAL');
  const [destinationCode, setDestinationCode] = useState('LOC-01');
  const [comparison, setComparison] = useState<any>(null);

  const load = async () => {
    const [w, l, r] = await Promise.all([
      apiFetch('/warehouses'),
      apiFetch('/emergencies/locations'),
      apiFetch('/roads'),
    ]);
    setWarehouses(w.warehouses);
    setLocations(l.locations);
    setRoads(r.roads);
  };

  const calculateRoute = async () => {
    const res = await apiFetch('/agents/route-plan', {
      method: 'POST',
      body: JSON.stringify({ originCode, destinationCode }),
    });
    setComparison(res.comparison);
  };

  useEffect(() => {
    load().then(calculateRoute);
  }, []);

  const updateRoadStatus = async (roadId: string, status: string) => {
    await apiFetch(`/roads/${roadId}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
    await load();
    await calculateRoute();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Route Optimization Engine</h1>
        <p className="text-xs text-slate-400">
          Deterministic Dijkstra shortest-path planner — blocked roads are strictly excluded
        </p>
      </div>

      {/* Route Planner */}
      <div className="bg-navy-900 border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Origin Warehouse</label>
            <select
              value={originCode}
              onChange={(e) => setOriginCode(e.target.value)}
              className="bg-navy-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
            >
              {warehouses.map((w) => (
                <option key={w.id} value={w.code}>{w.name} ({w.code})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Destination Zone</label>
            <select
              value={destinationCode}
              onChange={(e) => setDestinationCode(e.target.value)}
              className="bg-navy-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
            >
              {locations.map((l) => (
                <option key={l.id} value={l.code}>{l.name} ({l.code})</option>
              ))}
            </select>
          </div>
          <button
            onClick={calculateRoute}
            className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <RouteIcon className="w-4 h-4" /> Calculate Safe Routes
          </button>
        </div>

        {comparison && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="p-4 rounded-xl bg-navy-950 border border-emerald-700/50 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-emerald-400">Recommended Route</span>
                <StatusBadge value={comparison.recommended.status} />
              </div>
              {comparison.recommended.feasible ? (
                <>
                  <div className="text-lg font-bold text-white">
                    {comparison.recommended.totalDistanceKm} km · {comparison.recommended.estimatedMinutes} min
                  </div>
                  <div className="text-xs text-slate-300">{comparison.recommended.explanation}</div>
                </>
              ) : (
                <div className="text-xs text-red-400 font-semibold">{comparison.recommended.explanation}</div>
              )}
            </div>

            <div className="p-4 rounded-xl bg-navy-950 border border-slate-700 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-sky-400">Alternative Route</span>
                {comparison.alternative && <StatusBadge value={comparison.alternative.status} />}
              </div>
              {comparison.alternative?.feasible ? (
                <>
                  <div className="text-lg font-bold text-white">
                    {comparison.alternative.totalDistanceKm} km · {comparison.alternative.estimatedMinutes} min
                  </div>
                  <div className="text-xs text-slate-300">{comparison.alternative.explanation}</div>
                </>
              ) : (
                <div className="text-xs text-slate-400">No distinct alternative corridor currently available.</div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Road Segments Table */}
      <div className="bg-navy-900 border border-slate-800 rounded-xl overflow-x-auto">
        <div className="p-4 border-b border-slate-800 text-sm font-semibold text-white">
          Simulated Road Network ({roads.length} segments)
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 text-slate-400 uppercase">
            <tr>
              <th className="p-3">Code</th>
              <th className="p-3">Road Name</th>
              <th className="p-3">Corridor</th>
              <th className="p-3">Distance</th>
              <th className="p-3">Base Time</th>
              <th className="p-3">Status</th>
              <th className="p-3">Report Condition</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {roads.map((r) => (
              <tr key={r.id} className="hover:bg-slate-800/30">
                <td className="p-3 font-mono text-sky-400">{r.code}</td>
                <td className="p-3 font-medium text-white">{r.name}</td>
                <td className="p-3 text-slate-300">{r.fromName} ↔ {r.toName}</td>
                <td className="p-3">{r.distanceKm} km</td>
                <td className="p-3">{r.baseTimeMin} min</td>
                <td className="p-3"><StatusBadge value={r.status} /></td>
                <td className="p-3">
                  <select
                    value={r.status}
                    onChange={(e) => updateRoadStatus(r.id, e.target.value)}
                    className="bg-navy-950 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                  >
                    <option value="OPEN">OPEN</option>
                    <option value="CONGESTED">CONGESTED</option>
                    <option value="RESTRICTED">RESTRICTED</option>
                    <option value="BLOCKED">BLOCKED</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
