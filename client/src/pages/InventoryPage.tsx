import React, { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export function InventoryPage() {
  const { user } = useAuth();
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [editing, setEditing] = useState<{ whId: string; category: string; val: string } | null>(null);

  const load = () => apiFetch('/warehouses').then((res) => setWarehouses(res.warehouses));

  useEffect(() => {
    load();
  }, []);

  const saveEdit = async () => {
    if (!editing) return;
    await apiFetch(`/warehouses/${editing.whId}/inventory`, {
      method: 'PATCH',
      body: JSON.stringify({
        category: editing.category,
        quantityAvailable: Math.max(0, Number(editing.val)),
      }),
    });
    setEditing(null);
    load();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-white">Resource Inventory</h1>
        <p className="text-xs text-slate-400">
          Persistent transactional stock tracking across all supply categories (negative inventory prevented)
        </p>
      </div>

      <div className="bg-navy-900 border border-slate-800 rounded-xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 text-slate-400 uppercase">
            <tr>
              <th className="p-3">Warehouse</th>
              <th className="p-3">Supply Category</th>
              <th className="p-3">Available</th>
              <th className="p-3">Reserved</th>
              <th className="p-3">Threshold</th>
              <th className="p-3">Health</th>
              {(user?.role === 'ADMIN' || user?.role === 'COORDINATOR') && <th className="p-3">Action</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {warehouses.flatMap((wh) =>
              wh.inventory.map((inv: any) => {
                const isEditing = editing?.whId === wh.id && editing?.category === inv.category;
                const low = inv.quantityAvailable < inv.minThreshold;
                return (
                  <tr key={inv.id} className="hover:bg-slate-800/30">
                    <td className="p-3 font-mono text-sky-400">{wh.code}</td>
                    <td className="p-3 font-medium text-white">{inv.category.replace(/_/g, ' ')}</td>
                    <td className="p-3 font-mono">
                      {isEditing ? (
                        <input
                          type="number"
                          min={0}
                          value={editing?.val ?? ''}
                          onChange={(e) => setEditing({ whId: wh.id, category: inv.category, val: e.target.value })}
                          className="bg-navy-950 border border-sky-500 rounded px-2 py-1 w-24 text-white"
                        />
                      ) : (
                        <span>{inv.quantityAvailable} {inv.unit}</span>
                      )}
                    </td>
                    <td className="p-3 font-mono text-amber-300">{inv.quantityReserved}</td>
                    <td className="p-3 text-slate-400">{inv.minThreshold}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded text-[11px] ${low ? 'bg-red-950 text-red-300' : 'bg-emerald-950 text-emerald-300'}`}>
                        {low ? 'LOW STOCK' : 'HEALTHY'}
                      </span>
                    </td>
                    {(user?.role === 'ADMIN' || user?.role === 'COORDINATOR') && (
                      <td className="p-3">
                        {isEditing ? (
                          <div className="flex gap-2">
                            <button onClick={saveEdit} className="text-emerald-400 hover:underline">Save</button>
                            <button onClick={() => setEditing(null)} className="text-slate-400 hover:underline">Cancel</button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setEditing({ whId: wh.id, category: inv.category, val: String(inv.quantityAvailable) })}
                            className="text-sky-400 hover:underline"
                          >
                            Adjust
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
