import { AlertTriangle, CheckCircle2, Clock, CircleDashed, AlertCircle } from 'lucide-react';
import type { TaskStatus } from '../types/gantt';
import { STATUS_LABELS_ES } from '../utils/ganttMath';

interface StatusIndicatorProps {
  status: TaskStatus;
  compact?: boolean;
}

export function StatusIndicator({ status, compact = false }: StatusIndicatorProps) {
  const label = STATUS_LABELS_ES[status];

  const config: Record<
    TaskStatus,
    { textClass: string; Icon: typeof CheckCircle2 }
  > = {
    completed: { textClass: 'text-emerald-700 dark:text-emerald-400', Icon: CheckCircle2 },
    on_track: { textClass: 'text-blue-700 dark:text-blue-400', Icon: Clock },
    at_risk: { textClass: 'text-amber-700 dark:text-amber-400', Icon: AlertTriangle },
    delayed: { textClass: 'text-red-700 dark:text-red-400', Icon: AlertCircle },
    pending: { textClass: 'text-slate-500 dark:text-slate-400', Icon: CircleDashed },
  };

  const { textClass, Icon } = config[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${textClass}`}
      title={label}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      {!compact && <span>{label}</span>}
    </span>
  );
}
