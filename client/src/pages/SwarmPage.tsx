import React, { useEffect, useState } from 'react';
import { Bot, Play, ArrowRight } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';

export function SwarmPage() {
  const [data, setData] = useState<any>(null);
  const [running, setRunning] = useState(false);

  const load = () => apiFetch('/agents/activity').then(setData);

  useEffect(() => {
    load();
  }, []);

  const runSwarm = async () => {
    setRunning(true);
    try {
      await apiFetch('/agents/run', { method: 'POST' });
      await load();
    } finally {
      setRunning(false);
    }
  };

  if (!data) return <div className="text-sm text-slate-400">Loading Swarm Intelligence...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Swarm Intelligence</h1>
          <p className="text-xs text-slate-400">
            6 collaborative AI & deterministic agents · Provider:{' '}
            <span className="font-mono text-sky-400">{data.aiStatus?.mode}</span> ({data.aiStatus?.model})
          </p>
        </div>
        <button
          disabled={running}
          onClick={runSwarm}
          className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
        >
          <Play className="w-4 h-4" />
          {running ? 'Executing 6-Agent Pipeline...' : 'Run Swarm Pipeline'}
        </button>
      </div>

      {/* Visual Orchestration Pipeline */}
      <div className="bg-navy-900 border border-slate-800 rounded-xl p-4 overflow-x-auto">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
          Central Orchestration Sequence
        </div>
        <div className="flex items-center gap-2 min-w-max text-xs">
          {data.agents.map((a: any, idx: number) => (
            <React.Fragment key={a.agentName}>
              <div className="px-3 py-2 rounded-lg bg-navy-950 border border-slate-700 text-white font-medium">
                {idx + 1}. {a.agentName.replace(' Agent', '')}
              </div>
              {idx < data.agents.length - 1 && <ArrowRight className="w-4 h-4 text-sky-400 shrink-0" />}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* 6 Agent Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {data.agents.map((ag: any) => (
          <div key={ag.agentName} className="bg-navy-900 border border-slate-800 rounded-xl p-4 space-y-3 flex flex-col">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-sky-950 border border-sky-700/50 flex items-center justify-center text-sky-400">
                  <Bot className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-white">{ag.agentName}</div>
                  <div className="text-[11px] text-slate-400">{ag.agentRole}</div>
                </div>
              </div>
              <StatusBadge value={ag.status} />
            </div>

            <div className="grid grid-cols-3 gap-2 text-[11px] bg-navy-950 p-2.5 rounded-lg border border-slate-800">
              <div>
                <div className="text-slate-500">Exec Time</div>
                <div className="font-mono text-white">{ag.executionTimeMs} ms</div>
              </div>
              <div>
                <div className="text-slate-500">Completed</div>
                <div className="font-mono text-emerald-400">{ag.completedTasks}</div>
              </div>
              <div>
                <div className="text-slate-500">Failed</div>
                <div className="font-mono text-red-400">{ag.failedTasks}</div>
              </div>
            </div>

            <div className="flex-1 bg-navy-950 border border-slate-800 rounded-lg p-2.5 text-[11px] font-mono text-slate-300 overflow-auto max-h-36">
              {ag.latestOutput ? JSON.stringify(ag.latestOutput, null, 2) : 'No output recorded yet.'}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
