import React, { useEffect, useState } from 'react';
import { Warehouse as WarehouseIcon, AlertTriangle } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';

export function WarehousesPage() {
  const { user } = useAuth();
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    apiFetch('/warehouses')
      .then((res) => setWarehouses(res.warehouses))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const triggerShortage = async (whId: string) => {
    await apiFetch(`/warehouses/${whId}/shortage`, {
      method: 'POST',
      body: JSON.stringify({ category: 'DRINKING_WATER' }),
    });
    load();
  };

  if (loading) return <div className="text-sm text-slate-400">Loading warehouses...</div>;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-white">Warehouse Management</h1>
        <p className="text-xs text-slate-400">Regional supply hubs and real-time stock capacity</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {warehouses.map((wh) => {
          const totalAvail = wh.inventory.reduce((s: number, i: any) => s + i.quantityAvailable, 0);
          return (
            <div key={wh.id} className="bg-navy-900 border border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-sky-950 border border-sky-700/50 flex items-center justify-center text-sky-400">
                    <WarehouseIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-mono text-sky-400">{wh.code}</div>
                    <div className="font-bold text-white">{wh.name}</div>
                  </div>
                </div>
                <StatusBadge value={wh.status} />
              </div>

              <div className="text-xs text-slate-400 flex justify-between">
                <span>Region: {wh.regionName}</span>
                <span>Manager: {wh.managerName}</span>
              </div>

              <div className="space-y-1.5">
                {wh.inventory.map((inv: any) => (
                  <div key={inv.id} className="flex items-center justify-between text-xs p-2 rounded-lg bg-navy-950 border border-slate-800">
                    <span className="text-slate-300">{inv.category.replace(/_/g, ' ')}</span>
                    <span className={inv.quantityAvailable < inv.minThreshold ? 'text-red-400 font-semibold' : 'text-emerald-400 font-mono'}>
                      {inv.quantityAvailable} {inv.unit}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
                <span className="text-slate-400">Total Stock: {totalAvail.toLocaleString()}</span>
                {(user?.role === 'ADMIN' || user?.role === 'COORDINATOR') && (
                  <button
                    onClick={() => triggerShortage(wh.id)}
                    className="px-2.5 py-1 rounded bg-amber-950/70 hover:bg-amber-900 border border-amber-700/60 text-amber-300 flex items-center gap-1"
                  >
                    <AlertTriangle className="w-3 h-3" /> Simulate Shortage
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
