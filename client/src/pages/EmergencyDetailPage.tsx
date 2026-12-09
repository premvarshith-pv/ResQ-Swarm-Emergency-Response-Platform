import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';

export function EmergencyDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [req, setReq] = useState<any>(null);
  const [overrideScore, setOverrideScore] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const res = await apiFetch(`/emergencies/${id}`);
      setReq(res.request);
      setOverrideScore(String(res.request.priorityScore));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  const handleOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch(`/emergencies/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        priorityScore: Number(overrideScore),
        manualOverride: true,
      }),
    });
    load();
  };

  if (loading) return <div className="text-sm text-slate-400">Loading request details...</div>;
  if (!req) return <div className="text-sm text-red-400">Request not found.</div>;

  return (
    <div className="space-y-5 max-w-4xl">
      <Link to="/emergencies" className="inline-flex items-center gap-1.5 text-xs text-sky-400 hover:underline">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Emergency Requests
      </Link>

      <div className="bg-navy-900 border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-sky-400">{req.requestCode}</div>
            <h1 className="text-xl font-bold text-white">{req.location?.name}</h1>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge value={req.severity} />
            <StatusBadge value={req.fulfillmentStatus} />
          </div>
        </div>

        <p className="text-sm text-slate-300 bg-navy-950 p-3.5 rounded-lg border border-slate-800">
          {req.rawReport}
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-navy-950 border border-slate-800">
            <div className="text-slate-400">Affected People</div>
            <div className="text-base font-bold text-white mt-0.5">{req.affectedPeople.toLocaleString()}</div>
          </div>
          <div className="p-3 rounded-lg bg-navy-950 border border-slate-800">
            <div className="text-slate-400">Priority Score</div>
            <div className="text-base font-bold text-amber-300 mt-0.5">{req.priorityScore}</div>
          </div>
          <div className="p-3 rounded-lg bg-navy-950 border border-slate-800">
            <div className="text-slate-400">Access Status</div>
            <div className="mt-1"><StatusBadge value={req.accessibilityStatus} /></div>
          </div>
          <div className="p-3 rounded-lg bg-navy-950 border border-slate-800">
            <div className="text-slate-400">Emergency Type</div>
            <div className="text-sm font-semibold text-white mt-1">{req.emergencyType}</div>
          </div>
        </div>

        <div className="text-xs text-slate-300 bg-slate-900/60 p-3 rounded-lg border border-slate-800">
          <span className="font-semibold text-sky-300">Priority Explanation: </span>
          {req.priorityExplanation}
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Required Supplies</h3>
          <div className="grid sm:grid-cols-3 gap-2">
            {req.items?.map((item: any) => (
              <div key={item.id} className="p-3 rounded-lg bg-navy-950 border border-slate-800 text-xs">
                <div className="font-semibold text-white">{item.category.replace(/_/g, ' ')}</div>
                <div className="text-slate-400 mt-1">
                  Required: {item.quantityRequired} · Allocated: {item.quantityAllocated} · Delivered: {item.quantityDelivered}
                </div>
              </div>
            ))}
          </div>
        </div>

        {(user?.role === 'ADMIN' || user?.role === 'COORDINATOR') && (
          <form onSubmit={handleOverride} className="pt-3 border-t border-slate-800 flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Coordinator Priority Override</label>
              <input
                type="number"
                step="0.1"
                value={overrideScore}
                onChange={(e) => setOverrideScore(e.target.value)}
                className="bg-navy-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white w-36"
              />
            </div>
            <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold">
              Apply Override
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
