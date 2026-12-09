import React, { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import { OperationsMap } from '../components/OperationsMap';
import { StatusBadge } from '../components/StatusBadge';

export function MapPage() {
  const [locations, setLocations] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [roads, setRoads] = useState<any[]>([]);
  const [deliveries, setDeliveries] = useState<any[]>([]);
  const [selectedLoc, setSelectedLoc] = useState<any>(null);

  useEffect(() => {
    Promise.all([
      apiFetch('/emergencies/locations'),
      apiFetch('/warehouses'),
      apiFetch('/vehicles'),
      apiFetch('/roads'),
      apiFetch('/deliveries'),
    ]).then(([l, w, v, r, d]) => {
      setLocations(l.locations);
      setWarehouses(w.warehouses);
      setVehicles(v.vehicles);
      setRoads(r.roads);
      setDeliveries(d.deliveries);
    });
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-white">Interactive Operations Map</h1>
        <p className="text-xs text-slate-400">
          Riverdale Flood Basin — Click any zone, warehouse, vehicle, or road segment for telemetry
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-5">
        <div className="xl:col-span-3">
          <OperationsMap
            locations={locations}
            warehouses={warehouses}
            vehicles={vehicles}
            roads={roads}
            deliveries={deliveries}
            heightClass="h-[600px]"
            onSelectLocation={setSelectedLoc}
          />
        </div>

        <div className="bg-navy-900 border border-slate-800 rounded-xl p-4 space-y-4">
          <h2 className="text-sm font-semibold text-white">Zone Inspector</h2>
          {selectedLoc ? (
            <div className="space-y-2.5 text-xs">
              <div className="font-mono text-sky-400">{selectedLoc.code}</div>
              <div className="text-base font-bold text-white">{selectedLoc.name}</div>
              <div className="flex gap-2">
                <StatusBadge value={selectedLoc.floodLevel} />
                <StatusBadge value={selectedLoc.accessibilityStatus} />
              </div>
              <p className="text-slate-300">{selectedLoc.description}</p>
              <div className="text-slate-400">Population: {selectedLoc.population.toLocaleString()}</div>
              <div className="text-slate-400">
                Coordinates: {selectedLoc.latitude.toFixed(3)}, {selectedLoc.longitude.toFixed(3)}
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-400">
              Select an affected location marker on the map to inspect its status, population, and active requests.
            </div>
          )}

          <div className="border-t border-slate-800 pt-3">
            <div className="text-xs font-semibold text-slate-300 mb-2">All Affected Zones ({locations.length})</div>
            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {locations.map((l) => (
                <button
                  key={l.id}
                  onClick={() => setSelectedLoc(l)}
                  className="w-full text-left p-2 rounded-lg bg-navy-950 hover:bg-slate-800 border border-slate-800 text-xs flex items-center justify-between"
                >
                  <span className="truncate text-white">{l.name}</span>
                  <StatusBadge value={l.floodLevel} />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
