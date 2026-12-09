import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';

export function DeliveryDetailPage() {
  const { id } = useParams();
  const [delivery, setDelivery] = useState<any>(null);

  const load = () => apiFetch(`/deliveries/${id}`).then((res) => setDelivery(res.delivery));

  useEffect(() => {
    load();
  }, [id]);

  if (!delivery) return <div className="text-sm text-slate-400">Loading delivery details...</div>;

  let routeNodes: any[] = [];
  try {
    routeNodes = JSON.parse(delivery.routeJson);
  } catch {
    routeNodes = [];
  }

  return (
    <div className="space-y-5 max-w-4xl">
      <Link to="/deliveries" className="inline-flex items-center gap-1.5 text-xs text-sky-400 hover:underline">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Deliveries
      </Link>

      <div className="bg-navy-900 border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-mono text-sky-400">{delivery.deliveryCode}</div>
            <h1 className="text-xl font-bold text-white">
              {delivery.warehouse?.name} → {delivery.request?.location?.name}
            </h1>
          </div>
          <StatusBadge value={delivery.status} />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-navy-950 border border-slate-800">
            <div className="text-slate-400">Vehicle</div>
            <div className="font-semibold text-white mt-0.5">{delivery.vehicle?.name} ({delivery.vehicle?.code})</div>
          </div>
          <div className="p-3 rounded-lg bg-navy-950 border border-slate-800">
            <div className="text-slate-400">Distance</div>
            <div className="font-semibold text-white mt-0.5">{delivery.totalDistanceKm} km</div>
          </div>
          <div className="p-3 rounded-lg bg-navy-950 border border-slate-800">
            <div className="text-slate-400">Estimated Time</div>
            <div className="font-semibold text-white mt-0.5">{delivery.estimatedMinutes} min</div>
          </div>
          <div className="p-3 rounded-lg bg-navy-950 border border-slate-800">
            <div className="text-slate-400">Progress</div>
            <div className="font-semibold text-sky-400 mt-0.5">{Math.round(delivery.progressPct)}%</div>
          </div>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase text-slate-400 mb-2">Route Waypoints</h3>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {routeNodes.map((n, idx) => (
              <React.Fragment key={n.code}>
                <span className="px-2.5 py-1 rounded bg-navy-950 border border-slate-700 text-white">
                  {n.name} ({n.code})
                </span>
                {idx < routeNodes.length - 1 && <span className="text-sky-400">→</span>}
              </React.Fragment>
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase text-slate-400 mb-2">Allocated Cargo</h3>
          <div className="grid sm:grid-cols-3 gap-2">
            {delivery.items?.map((i: any) => (
              <div key={i.id} className="p-3 rounded-lg bg-navy-950 border border-slate-800 text-xs">
                <div className="font-semibold text-white">{i.category.replace(/_/g, ' ')}</div>
                <div className="text-sky-400 font-mono mt-1">{i.quantity} units</div>
              </div>
            ))}
          </div>
        </div>

        {delivery.notes && (
          <div className="text-xs text-slate-300 bg-navy-950 p-3 rounded-lg border border-slate-800">
            {delivery.notes}
          </div>
        )}
      </div>
    </div>
  );
}
