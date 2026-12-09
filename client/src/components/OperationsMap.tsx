import React, { useState } from 'react';
import { MapContainer, TileLayer, CircleMarker, Polyline, Popup } from 'react-leaflet';
import { Layers } from 'lucide-react';

interface OperationsMapProps {
  locations: any[];
  warehouses: any[];
  vehicles: any[];
  roads: any[];
  deliveries: any[];
  heightClass?: string;
  onSelectLocation?: (loc: any) => void;
}

const ROAD_COLORS: Record<string, string> = {
  OPEN: '#10b981',
  CONGESTED: '#f59e0b',
  RESTRICTED: '#f97316',
  BLOCKED: '#ef4444',
};

export function OperationsMap({
  locations,
  warehouses,
  vehicles,
  roads,
  deliveries,
  heightClass = 'h-[460px]',
  onSelectLocation,
}: OperationsMapProps) {
  const [useFallbackSvg, setUseFallbackSvg] = useState(false);
  const [tileErrors, setTileErrors] = useState(0);

  const center: [number, number] = [40.425, -82.405];

  const activeRoutes = deliveries
    .filter((d) => ['APPROVED', 'DISPATCHED', 'IN_TRANSIT', 'AWAITING_APPROVAL'].includes(d.status))
    .map((d) => {
      try {
        const nodes = JSON.parse(d.routeJson);
        return { id: d.id, code: d.deliveryCode, status: d.status, nodes };
      } catch {
        return null;
      }
    })
    .filter(Boolean) as Array<{ id: string; code: string; status: string; nodes: any[] }>;

  // Projection for SVG fallback map
  const minLat = 40.35;
  const maxLat = 40.50;
  const minLng = -82.48;
  const maxLng = -82.32;
  const proj = (lat: number, lng: number) => ({
    x: ((lng - minLng) / (maxLng - minLng)) * 760 + 20,
    y: 420 - ((lat - minLat) / (maxLat - minLat)) * 380 - 20,
  });

  return (
    <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-navy-900">
      <div className="absolute top-3 right-3 z-[400] flex items-center gap-2">
        <button
          onClick={() => setUseFallbackSvg(!useFallbackSvg)}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-navy-900/90 border border-slate-700 text-xs text-slate-200 hover:bg-slate-800 shadow"
        >
          <Layers className="w-3.5 h-3.5 text-sky-400" />
          {useFallbackSvg ? 'Switch to Leaflet Map' : 'Tactical SVG View'}
        </button>
      </div>

      {/* Legend */}
      <div className="absolute bottom-3 left-3 z-[400] bg-navy-900/90 backdrop-blur border border-slate-700 rounded-lg px-3 py-2 text-[11px] flex flex-wrap gap-3 text-slate-300">
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-sky-400" /> Warehouse</span>
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-red-500" /> Critical Zone</span>
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-400" /> Safe Zone</span>
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Vehicle</span>
        <span className="flex items-center gap-1.5"><span className="w-4 h-0.5 bg-red-500" /> Blocked Road</span>
      </div>

      {useFallbackSvg || tileErrors >= 3 ? (
        <div className={`${heightClass} w-full bg-navy-950 flex items-center justify-center`}>
          <svg viewBox="0 0 800 420" className="w-full h-full">
            <defs>
              <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1e293b" strokeWidth="0.6" />
              </pattern>
            </defs>
            <rect width="800" height="420" fill="url(#grid)" />
            <text x="16" y="24" fill="#64748b" fontSize="11" fontFamily="monospace">
              RIVERDALE FLOOD BASIN — LOCAL TACTICAL VECTOR MAP (SIMULATED)
            </text>

            {/* Roads */}
            {roads.map((r) => {
              const p1 = proj(r.fromLat, r.fromLng);
              const p2 = proj(r.toLat, r.toLng);
              return (
                <line
                  key={r.id}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={ROAD_COLORS[r.status] || '#64748b'}
                  strokeWidth={r.status === 'BLOCKED' ? 3 : 2}
                  strokeDasharray={r.status === 'BLOCKED' ? '6,4' : undefined}
                  opacity={0.75}
                />
              );
            })}

            {/* Active Delivery Routes */}
            {activeRoutes.map((ar) => {
              const pts = ar.nodes.map((n) => {
                const p = proj(n.lat, n.lng);
                return `${p.x},${p.y}`;
              });
              return (
                <polyline
                  key={ar.id}
                  points={pts.join(' ')}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth={3.5}
                  strokeDasharray="8,4"
                />
              );
            })}

            {/* Warehouses */}
            {warehouses.map((w) => {
              const p = proj(w.latitude, w.longitude);
              return (
                <g key={w.id}>
                  <rect x={p.x - 7} y={p.y - 7} width={14} height={14} rx={3} fill="#0284c7" stroke="#bae6fd" strokeWidth={2} />
                  <text x={p.x + 10} y={p.y + 4} fill="#bae6fd" fontSize="10" fontWeight="bold">
                    {w.code}
                  </text>
                </g>
              );
            })}

            {/* Locations */}
            {locations.map((loc) => {
              const p = proj(loc.latitude, loc.longitude);
              const color = loc.isSafeZone
                ? '#10b981'
                : loc.floodLevel === 'CRITICAL'
                ? '#ef4444'
                : '#f59e0b';
              return (
                <g key={loc.id} className="cursor-pointer" onClick={() => onSelectLocation?.(loc)}>
                  <circle cx={p.x} cy={p.y} r={8} fill={color} stroke="#0f172a" strokeWidth={2} />
                  <text x={p.x + 11} y={p.y + 4} fill="#e2e8f0" fontSize="10">
                    {loc.name}
                  </text>
                </g>
              );
            })}

            {/* Vehicles */}
            {vehicles.map((v) => {
              const p = proj(v.currentLat, v.currentLng);
              return (
                <circle
                  key={v.id}
                  cx={p.x}
                  cy={p.y}
                  r={4.5}
                  fill="#fbbf24"
                  stroke="#0f172a"
                  strokeWidth={1.5}
                />
              );
            })}
          </svg>
        </div>
      ) : (
        <MapContainer center={center} zoom={12} className={`${heightClass} w-full z-10`}>
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            eventHandlers={{
              tileerror: () => setTileErrors((c) => c + 1),
            }}
          />

          {/* Roads */}
          {roads.map((r) => (
            <Polyline
              key={r.id}
              positions={[
                [r.fromLat, r.fromLng],
                [r.toLat, r.toLng],
              ]}
              pathOptions={{
                color: ROAD_COLORS[r.status] || '#64748b',
                weight: r.status === 'BLOCKED' ? 5 : 3,
                dashArray: r.status === 'BLOCKED' ? '8, 6' : undefined,
                opacity: 0.85,
              }}
            >
              <Popup>
                <div className="text-xs space-y-1">
                  <div className="font-bold">{r.name} ({r.code})</div>
                  <div>{r.fromName} ↔ {r.toName}</div>
                  <div>Distance: {r.distanceKm} km · Base: {r.baseTimeMin} min</div>
                  <div>Status: <span className="font-semibold">{r.status}</span></div>
                </div>
              </Popup>
            </Polyline>
          ))}

          {/* Active Delivery Routes */}
          {activeRoutes.map((ar) => (
            <Polyline
              key={ar.id}
              positions={ar.nodes.map((n) => [n.lat, n.lng])}
              pathOptions={{ color: '#38bdf8', weight: 5, dashArray: '10, 6', opacity: 0.95 }}
            >
              <Popup>
                <div className="text-xs font-semibold">
                  Route {ar.code} ({ar.status})
                </div>
              </Popup>
            </Polyline>
          ))}

          {/* Warehouses */}
          {warehouses.map((w) => (
            <CircleMarker
              key={w.id}
              center={[w.latitude, w.longitude]}
              radius={10}
              pathOptions={{ color: '#bae6fd', fillColor: '#0284c7', fillOpacity: 0.95, weight: 2 }}
            >
              <Popup>
                <div className="text-xs space-y-1">
                  <div className="font-bold text-sky-300">{w.name} ({w.code})</div>
                  <div>Manager: {w.managerName}</div>
                  <div>Status: {w.status}</div>
                </div>
              </Popup>
            </CircleMarker>
          ))}

          {/* Affected Locations */}
          {locations.map((loc) => {
            const color = loc.isSafeZone
              ? '#10b981'
              : loc.floodLevel === 'CRITICAL'
              ? '#ef4444'
              : '#f59e0b';
            return (
              <CircleMarker
                key={loc.id}
                center={[loc.latitude, loc.longitude]}
                radius={9}
                pathOptions={{ color: '#0f172a', fillColor: color, fillOpacity: 0.9, weight: 2 }}
                eventHandlers={{
                  click: () => onSelectLocation?.(loc),
                }}
              >
                <Popup>
                  <div className="text-xs space-y-1 max-w-[220px]">
                    <div className="font-bold">{loc.name} ({loc.code})</div>
                    <div>Flood Level: <span className="font-semibold">{loc.floodLevel}</span></div>
                    <div>Population: {loc.population.toLocaleString()}</div>
                    <div>Access: {loc.accessibilityStatus}</div>
                    <div className="text-slate-300">{loc.description}</div>
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}

          {/* Vehicles */}
          {vehicles.map((v) => (
            <CircleMarker
              key={v.id}
              center={[v.currentLat, v.currentLng]}
              radius={5.5}
              pathOptions={{ color: '#0f172a', fillColor: '#fbbf24', fillOpacity: 1, weight: 1.5 }}
            >
              <Popup>
                <div className="text-xs space-y-1">
                  <div className="font-bold text-amber-300">{v.name} ({v.code})</div>
                  <div>Type: {v.type} · Capacity: {v.capacity}</div>
                  <div>Driver: {v.driverName}</div>
                  <div>Status: {v.status}</div>
                </div>
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>
      )}
    </div>
  );
}
