export function StatusBadge({ value }: { value: string }) {
  const v = value.toUpperCase();
  let cls = 'bg-slate-800 text-slate-300 border-slate-700';

  if (['CRITICAL', 'BLOCKED', 'FAILED', 'CANCELLED', 'ISOLATED', 'OFFLINE'].includes(v)) {
    cls = 'bg-red-950/80 text-red-300 border-red-700/60';
  } else if (['HIGH', 'CONGESTED', 'DELAYED', 'NEEDS_REVIEW', 'AWAITING_APPROVAL', 'PARTIAL', 'SEVERE', 'RESTRICTED', 'LOW_STOCK'].includes(v)) {
    cls = 'bg-amber-950/80 text-amber-300 border-amber-700/60';
  } else if (['OPEN', 'OPERATIONAL', 'AVAILABLE', 'DELIVERED', 'FULFILLED', 'COMPLETED', 'LOW', 'ACCESSIBLE', 'ACTIVE'].includes(v)) {
    cls = 'bg-emerald-950/80 text-emerald-300 border-emerald-700/60';
  } else if (['IN_TRANSIT', 'DISPATCHED', 'APPROVED', 'ASSIGNED', 'PROCESSING', 'RUNNING', 'IN_PROGRESS', 'PLANNED', 'ANALYZED', 'MEDIUM', 'MODERATE'].includes(v)) {
    cls = 'bg-sky-950/80 text-sky-300 border-sky-700/60';
  }

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${cls}`}>
      {value.replace(/_/g, ' ')}
    </span>
  );
}
