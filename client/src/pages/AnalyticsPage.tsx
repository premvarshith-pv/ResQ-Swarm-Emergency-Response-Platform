import React, { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { apiFetch } from '../lib/api';

const COLORS = ['#38bdf8', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

export function AnalyticsPage() {
  const [overview, setOverview] = useState<any>(null);
  const [resources, setResources] = useState<any>(null);
  const [deliveries, setDeliveries] = useState<any>(null);

  useEffect(() => {
    Promise.all([
      apiFetch('/analytics/overview'),
      apiFetch('/analytics/resources'),
      apiFetch('/analytics/deliveries'),
    ]).then(([ov, res, del]) => {
      setOverview(ov);
      setResources(res);
      setDeliveries(del);
    });
  }, []);

  if (!overview || !resources || !deliveries) {
    return <div className="text-sm text-slate-400">Calculating real-time analytics...</div>;
  }

  const k = overview.kpis;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Operational Analytics</h1>
        <p className="text-xs text-slate-400">Metrics computed directly from persistent SQLite/Prisma records</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-navy-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Requests Fulfilled / Total</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">
            {k.fulfilledRequests} / {k.totalRequests}
          </div>
        </div>
        <div className="bg-navy-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Supplies Delivered</div>
          <div className="text-2xl font-bold text-sky-400 mt-1">{k.deliveredItemsCount} units</div>
        </div>
        <div className="bg-navy-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Avg Delivery Distance</div>
          <div className="text-2xl font-bold text-white mt-1">{k.avgDistanceKm} km</div>
        </div>
        <div className="bg-navy-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Vehicle Utilization</div>
          <div className="text-2xl font-bold text-amber-400 mt-1">{k.vehicleUtilizationPct}%</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-navy-900 border border-slate-800 rounded-xl p-4">
          <h2 className="text-sm font-semibold text-white mb-4">Inventory by Supply Category</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={resources.byCategory}>
                <XAxis dataKey="category" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: 12 }} />
                <Bar dataKey="available" name="Available" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="reserved" name="Reserved" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-navy-900 border border-slate-800 rounded-xl p-4">
          <h2 className="text-sm font-semibold text-white mb-4">Requests by Severity</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={deliveries.requestSeverityBreakdown}
                  dataKey="count"
                  nameKey="severity"
                  cx="50%"
                  cy="50%"
                  outerRadius={95}
                  label
                >
                  {deliveries.requestSeverityBreakdown.map((_: any, idx: number) => (
                    <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: 12 }} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
