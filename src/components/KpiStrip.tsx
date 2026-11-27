import type { ProjectSummary } from '../types/gantt';
import { formatFullDateEs, formatShortDateEs } from '../utils/ganttMath';

interface KpiStripProps {
  summary: ProjectSummary;
}

export function KpiStrip({ summary }: KpiStripProps) {
  return (
    <section
      aria-label="Resumen de avance del proyecto"
      className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 lg:px-6 py-2 md:py-3 grid grid-cols-2 md:grid-cols-5 gap-2.5 md:gap-4 shrink-0"
    >
      <div className="min-w-0">
        <div className="text-xs text-slate-500 dark:text-slate-400">Avance global</div>
        <div className="mt-1 flex items-center gap-2.5">
          <span
            data-testid="kpi-overall-progress"
            className="font-mono tabular-nums text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            {summary.overallProgress}%
          </span>
          <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden max-w-[96px]">
            <div
              className="h-full bg-blue-600 dark:bg-blue-500 transition-all duration-200"
              style={{ width: `${summary.overallProgress}%` }}
            />
          </div>
        </div>
      </div>

      <div className="min-w-0">
        <div className="text-xs text-slate-500 dark:text-slate-400">Partidas completadas</div>
        <div
          data-testid="kpi-completed-tasks"
          className="mt-1 font-mono tabular-nums text-lg font-semibold text-slate-900 dark:text-slate-100"
        >
          {summary.completedTasks}
          <span className="text-sm font-normal text-slate-400 dark:text-slate-500"> / {summary.totalTasks}</span>
        </div>
      </div>

      <div className="min-w-0">
        <div className="text-xs text-slate-500 dark:text-slate-400">Hitos clave</div>
        <div
          data-testid="kpi-milestones"
          className="mt-1 font-mono tabular-nums text-lg font-semibold text-slate-900 dark:text-slate-100"
        >
          {summary.milestonesCompleted}
          <span className="text-sm font-normal text-slate-400 dark:text-slate-500"> / {summary.milestonesTotal}</span>
        </div>
      </div>

      <div className="min-w-0">
        <div className="text-xs text-slate-500 dark:text-slate-400">Próximo hito</div>
        <div className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
          {summary.nextMilestone ? (
            <span>
              <span className="font-mono tabular-nums text-xs text-amber-700 dark:text-amber-400">
                {formatShortDateEs(summary.nextMilestone.startDate)}
              </span>
              <span className="text-slate-300 dark:text-slate-600 mx-1" aria-hidden="true">·</span>
              {summary.nextMilestone.name.replace(/^Hito:\s*/i, '')}
            </span>
          ) : (
            <span className="text-emerald-700 dark:text-emerald-400">Todos cumplidos</span>
          )}
        </div>
      </div>

      <div className="min-w-0 col-span-2 md:col-span-1">
        <div className="text-xs text-slate-500 dark:text-slate-400">Término proyectado</div>
        <div className="mt-1 flex items-center gap-2">
          <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100">
            {formatFullDateEs(summary.projectedEndDate)}
          </span>
          {summary.atRiskOrDelayedCount > 0 && (
            <span className="text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
              · {summary.atRiskOrDelayedCount} en alerta
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
