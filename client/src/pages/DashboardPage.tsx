import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Package,
  RefreshCw,
  Road,
  RotateCcw,
  Send,
  Truck,
  Zap,
  ShieldAlert,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { OperationsMap } from '../components/OperationsMap';
import { StatusBadge } from '../components/StatusBadge';

export function DashboardPage() {
  const [overview, setOverview] = useState<any>(null);
  const [locations, setLocations] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [roads, setRoads] = useState<any[]>([]);
  const [deliveries, setDeliveries] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [activity, setActivity] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  const loadAll = async () => {
    try {
      const [ov, locRes, whRes, vehRes, rdRes, delRes, reqRes, actRes] = await Promise.all([
        apiFetch('/analytics/overview'),
        apiFetch('/emergencies/locations'),
        apiFetch('/warehouses'),
        apiFetch('/vehicles'),
        apiFetch('/roads'),
        apiFetch('/deliveries'),
        apiFetch('/emergencies'),
        apiFetch('/agents/activity'),
      ]);
      setOverview(ov);
      setLocations(locRes.locations);
      setWarehouses(whRes.warehouses);
      setVehicles(vehRes.vehicles);
      setRoads(rdRes.roads);
      setDeliveries(delRes.deliveries);
      setRequests(reqRes.requests);
      setActivity(actRes);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    const id = setInterval(loadAll, 6000);
    return () => clearInterval(id);
  }, []);

  const runAction = async (label: string, fn: () => Promise<any>) => {
    setBusyAction(label);
    setBannerMsg(null);
    try {
      const msg = await fn();
      setBannerMsg(msg);
      await loadAll();
    } catch (err) {
      setBannerMsg(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusyAction(null);
    }
  };

  if (loading) {
    return <div className="text-sm text-slate-400 p-6">Loading Emergency Operations Command Center...</div>;
  }

  const kpis = overview?.kpis || {};
  const pendingApproval = deliveries.find((d) => d.status === 'AWAITING_APPROVAL');
  const activeDelivery = deliveries.find((d) => ['APPROVED', 'DISPATCHED', 'IN_TRANSIT'].includes(d.status));

  const kpiCards = [
    { label: 'Active Emergencies', value: kpis.activeEmergencies, icon: AlertTriangle, color: 'text-amber-400' },
    { label: 'Critical Requests', value: kpis.criticalRequests, icon: ShieldAlert, color: 'text-red-400' },
    { label: 'Affected Regions', value: kpis.affectedRegions, icon: Zap, color: 'text-orange-400' },
    { label: 'Available Inventory', value: kpis.totalInventoryUnits?.toLocaleString(), icon: Package, color: 'text-sky-400' },
    { label: 'Available Vehicles', value: `${kpis.availableVehicles}/${kpis.totalVehicles}`, icon: Truck, color: 'text-sky-400' },
    { label: 'Active Deliveries', value: kpis.activeDeliveries, icon: Send, color: 'text-amber-400' },
    { label: 'Completed Deliveries', value: kpis.completedDeliveries, icon: CheckCircle2, color: 'text-emerald-400' },
    { label: 'Blocked Roads', value: kpis.blockedRoads, icon: RefreshCw, color: 'text-red-400' },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Competition Quick-Demo Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Emergency Operations Dashboard</h1>
          <p className="text-xs text-slate-400">
            {overview?.scenario?.name} — {overview?.scenario?.region} · AI Mode:{' '}
            <span className="text-sky-400 font-mono">{activity?.aiStatus?.mode}</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            disabled={Boolean(busyAction)}
            onClick={() =>
              runAction('run', async () => {
                const res = await apiFetch('/agents/run', { method: 'POST' });
                return `Swarm workflow ${res.workflow.workflowCode} completed (${res.workflow.status}).`;
              })
            }
            className="px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
          >
            <Bot className="w-4 h-4" />
            {busyAction === 'run' ? 'Running Swarm...' : 'Run AI Emergency Response'}
          </button>

          <button
            disabled={Boolean(busyAction)}
            onClick={() =>
              runAction('block', async () => {
                const res = await apiFetch('/simulation/block-road', {
                  method: 'POST',
                  body: JSON.stringify({ roadCode: 'RD-04' }),
                });
                return `Simulated blockage on ${res.road.name}; routes recalculated.`;
              })
            }
            className="px-3 py-2 rounded-lg bg-red-950/80 hover:bg-red-900 border border-red-700/60 text-red-200 text-xs font-semibold disabled:opacity-50"
          >
            Simulate Road Blockage
          </button>

          {activeDelivery && (
            <button
              disabled={Boolean(busyAction)}
              onClick={() =>
                runAction('complete', async () => {
                  await apiFetch(`/deliveries/${activeDelivery.id}/complete`, { method: 'POST' });
                  return `Completed delivery ${activeDelivery.deliveryCode} and updated inventory.`;
                })
              }
              className="px-3 py-2 rounded-lg bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-700/60 text-emerald-200 text-xs font-semibold disabled:opacity-50"
            >
              Complete Demo Delivery
            </button>
          )}

          <button
            disabled={Boolean(busyAction)}
            onClick={() =>
              runAction('reset', async () => {
                await apiFetch('/simulation/reset', { method: 'POST' });
                return 'Operation Flood Shield reset to clean baseline.';
              })
            }
            className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Load Demo Scenario
          </button>
        </div>
      </div>

      {bannerMsg && (
        <div className="p-3 rounded-xl bg-sky-950/60 border border-sky-700/60 text-sky-200 text-xs flex items-center justify-between">
          <span>{bannerMsg}</span>
          <button onClick={() => setBannerMsg(null)} className="text-sky-400 hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3">
        {kpiCards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="bg-navy-900 border border-slate-800 rounded-xl p-3.5">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] text-slate-400">{c.label}</span>
                <Icon className={`w-4 h-4 ${c.color}`} />
              </div>
              <div className="text-xl font-bold text-white">{c.value ?? 0}</div>
            </div>
          );
        })}
      </div>

      {/* Map + Priority Queue */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Live Tactical Operations Map</h2>
            <Link to="/map" className="text-xs text-sky-400 hover:underline">
              Expand Full Map →
            </Link>
          </div>
          <OperationsMap
            locations={locations}
            warehouses={warehouses}
            vehicles={vehicles}
            roads={roads}
            deliveries={deliveries}
            heightClass="h-[420px]"
          />
        </div>

        <div className="bg-navy-900 border border-slate-800 rounded-xl p-4 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-white">Top Priority Requests</h2>
            <Link to="/emergencies" className="text-xs text-sky-400 hover:underline">
              View All
            </Link>
          </div>
          <div className="space-y-2.5 overflow-y-auto max-h-[380px] pr-1">
            {requests.slice(0, 6).map((r) => (
              <Link
                key={r.id}
                to={`/emergencies/${r.id}`}
                className="block p-3 rounded-lg bg-navy-950 border border-slate-800 hover:border-slate-700 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-sky-400">{r.requestCode}</span>
                  <StatusBadge value={r.severity} />
                </div>
                <div className="text-sm font-medium text-white mt-1">{r.location.name}</div>
                <div className="text-xs text-slate-400 mt-1 flex items-center justify-between">
                  <span>Score: {r.priorityScore}</span>
                  <StatusBadge value={r.fulfillmentStatus} />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Pending Approvals & Recent Swarm Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-navy-900 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Deliveries & Coordinator Queue</h2>
            <Link to="/deliveries" className="text-xs text-sky-400 hover:underline">
              Manage Deliveries →
            </Link>
          </div>
          {pendingApproval && (
            <div className="p-3 rounded-lg bg-amber-950/40 border border-amber-700/50 flex items-center justify-between gap-3">
              <div className="text-xs">
                <div className="font-semibold text-amber-200">
                  Approval Needed: {pendingApproval.deliveryCode}
                </div>
                <div className="text-amber-300/80">
                  {pendingApproval.warehouse?.code} → {pendingApproval.request?.location?.name}
                </div>
              </div>
              <button
                onClick={() =>
                  runAction('approve', async () => {
                    await apiFetch(`/deliveries/${pendingApproval.id}/approve`, { method: 'POST' });
                    return `Approved and dispatched ${pendingApproval.deliveryCode}.`;
                  })
                }
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shrink-0"
              >
                Approve & Dispatch
              </button>
            </div>
          )}
          <div className="space-y-2">
            {deliveries.slice(0, 4).map((d) => (
              <Link
                key={d.id}
                to={`/deliveries/${d.id}`}
                className="flex items-center justify-between p-2.5 rounded-lg bg-navy-950 border border-slate-800 hover:border-slate-700 text-xs"
              >
                <div>
                  <span className="font-mono text-sky-400 mr-2">{d.deliveryCode}</span>
                  <span className="text-white">{d.request?.location?.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-400">{Math.round(d.progressPct)}%</span>
                  <StatusBadge value={d.status} />
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="bg-navy-900 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Real-Time Swarm Activity Feed</h2>
            <Link to="/activity" className="text-xs text-sky-400 hover:underline">
              Full Timeline →
            </Link>
          </div>
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {(activity?.timeline || []).slice(0, 8).map((log: any) => (
              <div key={log.id} className="p-2.5 rounded-lg bg-navy-950 border border-slate-800 text-xs flex items-start justify-between gap-2">
                <div>
                  <span className="font-semibold text-sky-300">{log.actorName}</span>{' '}
                  <span className="text-slate-300">{log.action.replace(/_/g, ' ').toLowerCase()}</span>
                </div>
                <span className="text-[11px] text-slate-500 shrink-0">
                  {new Date(log.createdAt).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
