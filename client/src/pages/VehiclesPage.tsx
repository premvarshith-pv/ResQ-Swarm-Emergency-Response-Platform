import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';

export function VehiclesPage() {
  const { user } = useAuth();
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: '', type: 'TRUCK', capacity: 500, driverName: '' });

  const load = () => apiFetch('/vehicles').then((res) => setVehicles(res.vehicles));

  useEffect(() => {
    load();
  }, []);

  const addVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/vehicles', { method: 'POST', body: JSON.stringify(form) });
    setShowAdd(false);
    setForm({ name: '', type: 'TRUCK', capacity: 500, driverName: '' });
    load();
  };

  const changeStatus = async (id: string, status: string) => {
    await apiFetch(`/vehicles/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">Vehicle Fleet Management</h1>
          <p className="text-xs text-slate-400">Simulated relief fleet ({vehicles.length} vehicles)</p>
        </div>
        {(user?.role === 'ADMIN' || user?.role === 'COORDINATOR') && (
          <button
            onClick={() => setShowAdd(true)}
            className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Add Vehicle
          </button>
        )}
      </div>

      <div className="bg-navy-900 border border-slate-800 rounded-xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 text-slate-400 uppercase">
            <tr>
              <th className="p-3">Code</th>
              <th className="p-3">Vehicle</th>
              <th className="p-3">Type</th>
              <th className="p-3">Capacity</th>
              <th className="p-3">Driver</th>
              <th className="p-3">Status</th>
              <th className="p-3">Update Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {vehicles.map((v) => (
              <tr key={v.id} className="hover:bg-slate-800/30">
                <td className="p-3 font-mono text-sky-400">{v.code}</td>
                <td className="p-3 font-medium text-white">{v.name}</td>
                <td className="p-3 text-slate-300">{v.type}</td>
                <td className="p-3 font-mono">{v.capacity} units</td>
                <td className="p-3 text-slate-300">{v.driverName}</td>
                <td className="p-3"><StatusBadge value={v.status} /></td>
                <td className="p-3">
                  <select
                    value={v.status}
                    onChange={(e) => changeStatus(v.id, e.target.value)}
                    className="bg-navy-950 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                  >
                    <option value="AVAILABLE">AVAILABLE</option>
                    <option value="ASSIGNED">ASSIGNED</option>
                    <option value="IN_TRANSIT">IN_TRANSIT</option>
                    <option value="MAINTENANCE">MAINTENANCE</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showAdd && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <form onSubmit={addVehicle} className="w-full max-w-md bg-navy-900 border border-slate-700 rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-bold text-white">Add Fleet Vehicle</h2>
            <input
              required
              placeholder="Vehicle Name (e.g. Rescue Truck Golf)"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full bg-navy-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="bg-navy-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
              >
                <option value="TRUCK">Truck</option>
                <option value="BOAT">Boat</option>
                <option value="VAN">Van</option>
                <option value="AMBULANCE">Ambulance</option>
                <option value="HELICOPTER">Helicopter</option>
              </select>
              <input
                type="number"
                min={50}
                value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })}
                className="bg-navy-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
              />
            </div>
            <input
              required
              placeholder="Driver Name"
              value={form.driverName}
              onChange={(e) => setForm({ ...form, driverName: e.target.value })}
              className="w-full bg-navy-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAdd(false)} className="px-3 py-2 text-xs text-slate-400">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-sky-600 text-white text-xs font-semibold">Add Vehicle</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
