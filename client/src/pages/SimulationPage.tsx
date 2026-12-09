import React, { useEffect, useState } from 'react';
import { Play, Pause, StepForward, RotateCcw, AlertTriangle, CheckCircle } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { OperationsMap } from '../components/OperationsMap';
import { StatusBadge } from '../components/StatusBadge';

export function SimulationPage() {
  const [scenario, setScenario] = useState<any>(null);
  const [locations, setLocations] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [roads, setRoads] = useState<any[]>([]);
  const [deliveries, setDeliveries] = useState<any[]>([]);
  const [logMsg, setLogMsg] = useState<string | null>(null);

  const loadAll = async () => {
    const [s, l, w, v, r, d] = await Promise.all([
      apiFetch('/simulation/status'),
      apiFetch('/emergencies/locations'),
      apiFetch('/warehouses'),
      apiFetch('/vehicles'),
      apiFetch('/roads'),
      apiFetch('/deliveries'),
    ]);
    setScenario(s.scenario);
    setLocations(l.locations);
    setWarehouses(w.warehouses);
    setVehicles(v.vehicles);
    setRoads(r.roads);
    setDeliveries(d.deliveries);
  };

  useEffect(() => {
    loadAll();
    const id = setInterval(loadAll, 3000);
    return () => clearInterval(id);
  }, []);

  const callSim = async (path: string, body?: object, msg?: string) => {
    const res = await apiFetch(`/simulation/${path}`, {
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    });
    setLogMsg(msg || `Executed ${path}`);
    await loadAll();
    return res;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Autonomous Emergency Simulation</h1>
          <p className="text-xs text-slate-400">
            {scenario?.name} · Tick #{scenario?.tickCount ?? 0} · Speed {scenario?.simulationSpeed ?? 1}x
          </p>
        </div>
        {scenario && <StatusBadge value={scenario.status} />}
      </div>

      {/* Simulation Controls */}
      <div className="bg-navy-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center gap-2.5">
        {scenario?.status !== 'ACTIVE' ? (
          <button
            onClick={() => callSim('start', undefined, 'Simulation started — swarm & vehicle movement active.')}
            className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Play className="w-4 h-4" /> Start Simulation
          </button>
        ) : (
          <button
            onClick={() => callSim('pause', undefined, 'Simulation paused.')}
            className="px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Pause className="w-4 h-4" /> Pause Simulation
          </button>
        )}

        <button
          onClick={() => callSim('step', undefined, 'Executed 1 deterministic simulation tick.')}
          className="px-3 py-2 rounded-lg bg-sky-700 hover:bg-sky-600 text-white text-xs font-semibold flex items-center gap-1.5"
        >
          <StepForward className="w-4 h-4" /> Step Tick
        </button>

        <button
          onClick={() => callSim('generate-request', { urgent: true }, 'Generated urgent simulated medical request.')}
          className="px-3 py-2 rounded-lg bg-red-950/80 hover:bg-red-900 border border-red-700/60 text-red-200 text-xs font-semibold flex items-center gap-1.5"
        >
          <AlertTriangle className="w-3.5 h-3.5" /> Urgent Medical Request
        </button>

        <button
          onClick={() => callSim('block-road', { roadCode: 'RD-04' }, 'Blocked Riverdale East Bridge (RD-04) and triggered rerouting.')}
          className="px-3 py-2 rounded-lg bg-orange-950/80 hover:bg-orange-900 border border-orange-700/60 text-orange-200 text-xs font-semibold"
        >
          Block Road (RD-04)
        </button>

        <button
          onClick={() => callSim('restore-road', {}, 'Restored blocked road corridor.')}
          className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1"
        >
          <CheckCircle className="w-3.5 h-3.5 text-emerald-400" /> Restore Road
        </button>

        <button
          onClick={() => callSim('reset', undefined, 'Operation Flood Shield reset to clean baseline.')}
          className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset Scenario
        </button>

        <div className="ml-auto flex items-center gap-2 text-xs">
          <span className="text-slate-400">Speed:</span>
          {[1, 2, 4].map((spd) => (
            <button
              key={spd}
              onClick={() => callSim('speed', { speed: spd }, `Simulation speed set to ${spd}x.`)}
              className={`px-2 py-1 rounded border ${
                scenario?.simulationSpeed === spd
                  ? 'bg-sky-600 border-sky-500 text-white'
                  : 'bg-navy-950 border-slate-700 text-slate-300'
              }`}
            >
              {spd}x
            </button>
          ))}
        </div>
      </div>

      {logMsg && (
        <div className="p-2.5 rounded-lg bg-sky-950/60 border border-sky-700/50 text-sky-200 text-xs">
          {logMsg}
        </div>
      )}

      <OperationsMap
        locations={locations}
        warehouses={warehouses}
        vehicles={vehicles}
        roads={roads}
        deliveries={deliveries}
        heightClass="h-[500px]"
      />
    </div>
  );
}
