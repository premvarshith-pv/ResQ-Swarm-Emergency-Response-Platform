import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';

const CATEGORIES = [
  'DRINKING_WATER',
  'FOOD_PACKETS',
  'MEDICAL_KITS',
  'BLANKETS',
  'RESCUE_EQUIPMENT',
  'HYGIENE_KITS',
];

export function EmergenciesPage() {
  const [requests, setRequests] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [severity, setSeverity] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const [form, setForm] = useState({
    locationId: '',
    emergencyType: 'FLOOD',
    severity: 'CRITICAL',
    affectedPeople: 500,
    rawReport: '',
    category: 'MEDICAL_KITS',
    quantityRequired: 50,
  });

  const load = async () => {
    setLoading(true);
    try {
      const [reqRes, locRes] = await Promise.all([
        apiFetch(`/emergencies?severity=${severity}&search=${encodeURIComponent(search)}`),
        apiFetch('/emergencies/locations'),
      ]);
      setRequests(reqRes.requests);
      setLocations(locRes.locations);
      if (!form.locationId && locRes.locations.length > 0) {
        setForm((f) => ({ ...f, locationId: locRes.locations[0].id }));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [severity]);

  const createRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/emergencies', {
      method: 'POST',
      body: JSON.stringify({
        locationId: form.locationId,
        emergencyType: form.emergencyType,
        severity: form.severity,
        affectedPeople: Number(form.affectedPeople),
        rawReport: form.rawReport,
        items: [{ category: form.category, quantityRequired: Number(form.quantityRequired) }],
      }),
    });
    setShowModal(false);
    setForm((f) => ({ ...f, rawReport: '' }));
    load();
  };

  const filtered = requests.filter(
    (r) =>
      !search ||
      r.location?.name?.toLowerCase().includes(search.toLowerCase()) ||
      r.requestCode.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Emergency Requests</h1>
          <p className="text-xs text-slate-400">Prioritized disaster relief requests across Riverdale Basin</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1.5 self-start"
        >
          <Plus className="w-4 h-4" /> New Emergency Request
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
          <input
            placeholder="Search by location or request ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-navy-900 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-sm text-white"
          />
        </div>
        <select
          value={severity}
          onChange={(e) => setSeverity(e.target.value)}
          className="bg-navy-900 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white"
        >
          <option value="ALL">All Severities</option>
          <option value="CRITICAL">Critical</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </select>
      </div>

      {loading ? (
        <div className="text-sm text-slate-400">Loading requests...</div>
      ) : filtered.length === 0 ? (
        <div className="p-8 text-center bg-navy-900 border border-slate-800 rounded-xl text-sm text-slate-400">
          No emergency requests match the current filter.
        </div>
      ) : (
        <div className="bg-navy-900 border border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-slate-400 uppercase">
              <tr>
                <th className="p-3">ID</th>
                <th className="p-3">Location</th>
                <th className="p-3">Type</th>
                <th className="p-3">Severity</th>
                <th className="p-3">Affected</th>
                <th className="p-3">Priority Score</th>
                <th className="p-3">Supplies</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-slate-800/40">
                  <td className="p-3 font-mono text-sky-400">
                    <Link to={`/emergencies/${r.id}`} className="hover:underline">
                      {r.requestCode}
                    </Link>
                  </td>
                  <td className="p-3 font-medium text-white">{r.location?.name}</td>
                  <td className="p-3 text-slate-300">{r.emergencyType}</td>
                  <td className="p-3"><StatusBadge value={r.severity} /></td>
                  <td className="p-3 text-slate-300">{r.affectedPeople.toLocaleString()}</td>
                  <td className="p-3 font-mono text-amber-300">{r.priorityScore}</td>
                  <td className="p-3 text-slate-300">
                    {r.items?.map((i: any) => `${i.category.replace('_', ' ')}: ${i.quantityRequired}`).join(', ')}
                  </td>
                  <td className="p-3"><StatusBadge value={r.fulfillmentStatus} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={createRequest}
            className="w-full max-w-lg bg-navy-900 border border-slate-700 rounded-2xl p-5 space-y-4"
          >
            <h2 className="text-base font-bold text-white">Submit Emergency Request</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Location</label>
                <select
                  value={form.locationId}
                  onChange={(e) => setForm({ ...form, locationId: e.target.value })}
                  className="w-full bg-navy-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white"
                >
                  {locations.map((l) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Type</label>
                <select
                  value={form.emergencyType}
                  onChange={(e) => setForm({ ...form, emergencyType: e.target.value })}
                  className="w-full bg-navy-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white"
                >
                  <option value="FLOOD">Flood</option>
                  <option value="EARTHQUAKE">Earthquake</option>
                  <option value="CYCLONE">Cyclone</option>
                  <option value="FIRE">Fire</option>
                  <option value="SUPPLY_DISRUPTION">Supply Disruption</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Severity</label>
                <select
                  value={form.severity}
                  onChange={(e) => setForm({ ...form, severity: e.target.value })}
                  className="w-full bg-navy-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white"
                >
                  <option value="CRITICAL">Critical</option>
                  <option value="HIGH">High</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="LOW">Low</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Affected People</label>
                <input
                  type="number"
                  min={1}
                  value={form.affectedPeople}
                  onChange={(e) => setForm({ ...form, affectedPeople: Number(e.target.value) })}
                  className="w-full bg-navy-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Supply Category</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full bg-navy-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c.replace('_', ' ')}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Quantity Required</label>
                <input
                  type="number"
                  min={1}
                  value={form.quantityRequired}
                  onChange={(e) => setForm({ ...form, quantityRequired: Number(e.target.value) })}
                  className="w-full bg-navy-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Field Report</label>
              <textarea
                required
                rows={3}
                value={form.rawReport}
                onChange={(e) => setForm({ ...form, rawReport: e.target.value })}
                placeholder="Describe emergency conditions, casualties, or road access..."
                className="w-full bg-navy-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowModal(false)} className="px-3 py-2 text-xs text-slate-400">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-sky-600 text-white text-xs font-semibold">
                Create Request
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
