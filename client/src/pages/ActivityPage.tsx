import React, { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';

export function ActivityPage() {
  const [workflows, setWorkflows] = useState<any[]>([]);
  const [timeline, setTimeline] = useState<any[]>([]);

  useEffect(() => {
    Promise.all([apiFetch('/agents/workflows'), apiFetch('/agents/activity')]).then(([w, a]) => {
      setWorkflows(w.workflows);
      setTimeline(a.timeline);
    });
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Agent Activity Center</h1>
        <p className="text-xs text-slate-400">Auditable backend workflow executions & event timeline</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-navy-900 border border-slate-800 rounded-xl p-4 space-y-3">
          <h2 className="text-sm font-semibold text-white">Orchestrator Workflows</h2>
          <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
            {workflows.map((wf) => (
              <div key={wf.id} className="p-3.5 rounded-lg bg-navy-950 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-sky-400">{wf.workflowCode}</span>
                  <StatusBadge value={wf.status} />
                </div>
                <div className="text-xs text-slate-300">{wf.outputSummary || wf.inputSummary}</div>
                <div className="text-[11px] text-slate-500">
                  Trigger: {wf.triggerType} · {new Date(wf.startedAt).toLocaleString()}
                </div>
                <div className="space-y-1 pt-1 border-t border-slate-800/80">
                  {wf.executions?.map((ex: any) => (
                    <div key={ex.id} className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-300">{ex.stepOrder}. {ex.agentName}</span>
                      <span className="font-mono text-slate-400">{ex.durationMs}ms · {ex.status}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-navy-900 border border-slate-800 rounded-xl p-4 space-y-3">
          <h2 className="text-sm font-semibold text-white">System & Agent Event Timeline</h2>
          <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
            {timeline.map((log) => (
              <div key={log.id} className="p-2.5 rounded-lg bg-navy-950 border border-slate-800 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sky-300">{log.actorName}</span>
                  <span className="text-[11px] text-slate-500">
                    {new Date(log.createdAt).toLocaleTimeString()}
                  </span>
                </div>
                <div className="text-slate-300 mt-0.5">
                  {log.action.replace(/_/g, ' ')} ({log.entityType})
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
