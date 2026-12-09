import React from 'react';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/StatusBadge';

export function ProfilePage() {
  const { user } = useAuth();

  return (
    <div className="space-y-5 max-w-2xl">
      <div>
        <h1 className="text-xl font-bold text-white">Operator Profile</h1>
        <p className="text-xs text-slate-400">Role-based access control & credentials</p>
      </div>

      <div className="bg-navy-900 border border-slate-800 rounded-xl p-5 space-y-4 text-sm">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-lg font-bold text-white">{user?.name}</div>
            <div className="text-xs text-slate-400">{user?.email}</div>
          </div>
          {user && <StatusBadge value={user.role} />}
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-800">
          <div>
            <span className="text-slate-400">Badge ID: </span>
            <span className="font-mono text-white">{user?.badgeId || 'N/A'}</span>
          </div>
          <div>
            <span className="text-slate-400">Phone: </span>
            <span className="font-mono text-white">{user?.phone || 'N/A'}</span>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-800 text-xs space-y-1.5 text-slate-300">
          <div className="font-semibold text-white">Role Permissions Summary:</div>
          <div>• <strong>ADMIN</strong>: Full scenario control, warehouse/vehicle management, approvals, analytics.</div>
          <div>• <strong>COORDINATOR</strong>: Request triage, priority overrides, delivery approval/dispatch, routing.</div>
          <div>• <strong>OPERATOR</strong>: Field delivery handover confirmation & road condition reporting.</div>
        </div>
      </div>
    </div>
  );
}
