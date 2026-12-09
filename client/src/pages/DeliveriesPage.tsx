import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, X, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';

export function DeliveriesPage() {
  const { user } = useAuth();
  const [deliveries, setDeliveries] = useState<any[]>([]);
  const [filter, setFilter] = useState('ALL');

  const load = () => {
    apiFetch(`/deliveries?status=${filter}`).then((res) => setDeliveries(res.deliveries));
  };

  useEffect(() => {
    load();
  }, [filter]);

  const act = async (id: string, endpoint: string) => {
    await apiFetch(`/deliveries/${id}/${endpoint}`, { method: 'POST' });
    load();
  };

  const canApprove = user?.role === 'ADMIN' || user?.role === 'COORDINATOR';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Delivery Management</h1>
          <p className="text-xs text-slate-400">Coordinator approval workflow & live dispatch tracking</p>
        </div>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="bg-navy-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
        >
          <option value="ALL">All Statuses</option>
          <option value="AWAITING_APPROVAL">Awaiting Approval</option>
          <option value="APPROVED">Approved</option>
          <option value="DISPATCHED">Dispatched</option>
          <option value="IN_TRANSIT">In Transit</option>
          <option value="DELAYED">Delayed</option>
          <option value="DELIVERED">Delivered</option>
        </select>
      </div>

      <div className="bg-navy-900 border border-slate-800 rounded-xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 text-slate-400 uppercase">
            <tr>
              <th className="p-3">Delivery ID</th>
              <th className="p-3">Origin → Destination</th>
              <th className="p-3">Vehicle</th>
              <th className="p-3">Cargo</th>
              <th className="p-3">ETA / Dist</th>
              <th className="p-3">Progress</th>
              <th className="p-3">Status</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {deliveries.map((d) => (
              <tr key={d.id} className="hover:bg-slate-800/30">
                <td className="p-3 font-mono text-sky-400">
                  <Link to={`/deliveries/${d.id}`} className="hover:underline">{d.deliveryCode}</Link>
                </td>
                <td className="p-3 text-white">
                  {d.warehouse?.code} → {d.request?.location?.name}
                </td>
                <td className="p-3 text-slate-300">{d.vehicle?.code || 'Unassigned'}</td>
                <td className="p-3 text-slate-300">
                  {d.items?.map((i: any) => `${i.category.replace('_', ' ')}: ${i.quantity}`).join(', ')}
                </td>
                <td className="p-3 text-slate-300">{d.totalDistanceKm} km · {d.estimatedMinutes}m</td>
                <td className="p-3 font-mono">{Math.round(d.progressPct)}%</td>
                <td className="p-3"><StatusBadge value={d.status} /></td>
                <td className="p-3">
                  <div className="flex items-center gap-1.5">
                    {canApprove && d.status === 'AWAITING_APPROVAL' && (
                      <>
                        <button
                          onClick={() => act(d.id, 'approve')}
                          className="px-2 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white flex items-center gap-1"
                        >
                          <Check className="w-3 h-3" /> Approve
                        </button>
                        <button
                          onClick={() => act(d.id, 'reject')}
                          className="px-2 py-1 rounded bg-red-800 hover:bg-red-700 text-white flex items-center gap-1"
                        >
                          <X className="w-3 h-3" /> Reject
                        </button>
                      </>
                    )}
                    {['APPROVED', 'DISPATCHED', 'IN_TRANSIT', 'DELAYED'].includes(d.status) && (
                      <button
                        onClick={() => act(d.id, 'complete')}
                        className="px-2 py-1 rounded bg-sky-700 hover:bg-sky-600 text-white flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3 h-3" /> Confirm Handover
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
