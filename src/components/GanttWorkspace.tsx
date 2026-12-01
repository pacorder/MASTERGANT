import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  ChevronDown,
  ChevronRight,
  Diamond,
  GripVertical,
  LocateFixed,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import type {
  FitoutProject,
  GanttTask,
  TaskFilterMode,
  TimelineScale,
} from '../types/gantt';
import {
  addDays,
  buildMonthSpans,
  buildWeekSpans,
  buildYearSpans,
  clampProgress,
  computeDraggedDates,
  computePhaseProgress,
  computeResizedTask,
  computeScrollLeftForDate,
  computeTaskStatus,
  diffDays,
  formatFullDateEs,
  formatShortDateEs,
  getTaskEndDate,
  getTimelineBounds,
  parseISODate,
} from '../utils/ganttMath';
import { StatusIndicator } from './StatusBadge';

export interface FocusScrollRequest {
  isoDate: string;
  taskId?: string;
  nonce: number;
}

interface GanttWorkspaceProps {
  project: FitoutProject;
  todayIso: string;
  selectedTaskId?: string | null;
  focusScrollRequest?: FocusScrollRequest | null;
  onUpdateTask: (taskId: string, patch: Partial<GanttTask>) => void;
  onDeleteTask: (taskId: string) => void;
  onDeletePhase: (phaseId: string) => void;
  onSelectTask: (taskId: string) => void;
  onOpenNewTask: (defaultPhaseId?: string, defaultIsMilestone?: boolean, defaultStartDate?: string) => void;
  onDropNewMilestone: (phaseId: string, startDate: string) => void;
  onTogglePhaseCollapse: (phaseId: string) => void;
  onMoveTaskToPhase: (taskId: string, targetPhaseId: string) => void;
  onShiftProjectStartDate: (newStartDate: string) => void;
}

interface DragState {
  taskId: string;
  mode: 'move' | 'resize-left' | 'resize-right';
  startX: number;
  originalStartDate: string;
  originalDurationDays: number;
  isMilestone: boolean;
  deltaDays: number;
  hasMoved: boolean;
}

const ROW_HEIGHT = 40;
const PHASE_HEIGHT = 36;

export function GanttWorkspace({
  project,
  todayIso,
  selectedTaskId,
  focusScrollRequest,
  onUpdateTask,
  onDeleteTask,
  onDeletePhase,
  onSelectTask,
  onOpenNewTask,
  onDropNewMilestone,
  onTogglePhaseCollapse,
  onMoveTaskToPhase,
  onShiftProjectStartDate,
}: GanttWorkspaceProps) {
  const [scale, setScale] = useState<TimelineScale>('weeks');
  const [filterMode, setFilterMode] = useState<TaskFilterMode>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [milestoneDropPreview, setMilestoneDropPreview] = useState<{
    phaseId: string;
    date: string;
    dayIndex: number;
  } | null>(null);
  const [draggingRowTaskId, setDraggingRowTaskId] = useState<string | null>(null);
  const [dragOverPhaseId, setDragOverPhaseId] = useState<string | null>(null);
  const [startPopoverOpen, setStartPopoverOpen] = useState(false);
  const [draftProjectStart, setDraftProjectStart] = useState(project.startDate);
  const [highlightedTaskId, setHighlightedTaskId] = useState<string | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const startPopoverRef = useRef<HTMLDivElement>(null);
  const lastHandledScrollNonceRef = useRef<number | null>(null);

  useEffect(() => {
    setDraftProjectStart(project.startDate);
    setStartPopoverOpen(false);
  }, [project.id, project.startDate]);

  useEffect(() => {
    if (!startPopoverOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (startPopoverRef.current && !startPopoverRef.current.contains(e.target as Node)) {
        setStartPopoverOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setStartPopoverOpen(false);
      }
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [startPopoverOpen]);

  const draftStartDeltaDays =
    /^\d{4}-\d{2}-\d{2}$/.test(draftProjectStart)
      ? diffDays(project.startDate, draftProjectStart)
      : 0;

  const dayWidth = scale === 'days' ? 34 : scale === 'weeks' ? 18 : 10;
  const bounds = useMemo(() => getTimelineBounds(project, todayIso), [project, todayIso]);
  const weekSpans = useMemo(
    () => buildWeekSpans(bounds.timelineStart, bounds.totalDays),
    [bounds.timelineStart, bounds.totalDays]
  );
  const monthSpans = useMemo(
    () => buildMonthSpans(bounds.timelineStart, bounds.totalDays),
    [bounds.timelineStart, bounds.totalDays]
  );
  const yearSpans = useMemo(
    () => buildYearSpans(bounds.timelineStart, bounds.totalDays),
    [bounds.timelineStart, bounds.totalDays]
  );

  const dayColumns = useMemo(() => {
    const cols: { iso: string; dayNum: number; isWeekend: boolean; isToday: boolean }[] = [];
    for (let i = 0; i < bounds.totalDays; i++) {
      const iso = addDays(bounds.timelineStart, i);
      const dt = parseISODate(iso);
      const dow = dt.getUTCDay();
      cols.push({
        iso,
        dayNum: dt.getUTCDate(),
        isWeekend: dow === 0 || dow === 6,
        isToday: iso === todayIso,
      });
    }
    return cols;
  }, [bounds.timelineStart, bounds.totalDays, todayIso]);

  const todayOffsetDays = diffDays(bounds.timelineStart, todayIso);
  const timelinePixelWidth = bounds.totalDays * dayWidth;

  useEffect(() => {
    if (!focusScrollRequest) return;
    if (lastHandledScrollNonceRef.current === focusScrollRequest.nonce) return;
    lastHandledScrollNonceRef.current = focusScrollRequest.nonce;

    const container = scrollContainerRef.current;
    if (!container) return;

    const targetLeft = computeScrollLeftForDate(
      bounds.timelineStart,
      focusScrollRequest.isoDate,
      dayWidth,
      48
    );

    let targetTop: number | undefined;
    if (focusScrollRequest.taskId) {
      setHighlightedTaskId(focusScrollRequest.taskId);
      const targetEl =
        container.querySelector(`[data-testid="gantt-bar-${focusScrollRequest.taskId}"]`) ??
        container.querySelector(`[data-testid="gantt-milestone-${focusScrollRequest.taskId}"]`);
      if (targetEl instanceof HTMLElement) {
        const containerRect = container.getBoundingClientRect();
        const elRect = targetEl.getBoundingClientRect();
        const stickyHeaderBottom = containerRect.top + 52;
        if (elRect.top < stickyHeaderBottom || elRect.bottom > containerRect.bottom - 8) {
          const offsetInsideScroll = elRect.top - containerRect.top + container.scrollTop;
          targetTop = Math.max(0, offsetInsideScroll - container.clientHeight / 2);
        }
      }
    }

    container.scrollTo({
      left: targetLeft,
      ...(targetTop !== undefined ? { top: targetTop } : {}),
      behavior: 'smooth',
    });

    if (!focusScrollRequest.taskId) return;
    const timer = window.setTimeout(() => {
      setHighlightedTaskId((prev) => (prev === focusScrollRequest.taskId ? null : prev));
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [focusScrollRequest, bounds.timelineStart, dayWidth]);

  const handleScrollToToday = () => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const targetLeft = computeScrollLeftForDate(bounds.timelineStart, todayIso, dayWidth, 120);
    container.scrollTo({ left: targetLeft, behavior: 'smooth' });
  };

  const sortedPhases = useMemo(
    () => [...project.phases].sort((a, b) => a.order - b.order),
    [project.phases]
  );

  const filteredTasksByPhase = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const map = new Map<string, GanttTask[]>();
    for (const p of sortedPhases) {
      map.set(p.id, []);
    }

    const sortedTasks = [...project.tasks].sort(
      (a, b) => a.startDate.localeCompare(b.startDate) || a.order - b.order
    );

    for (const task of sortedTasks) {
      if (query) {
        const matchName = task.name.toLowerCase().includes(query);
        const matchAssignee = task.assignee.toLowerCase().includes(query);
        if (!matchName && !matchAssignee) continue;
      }

      if (filterMode === 'milestones' && !task.isMilestone) continue;
      if (filterMode === 'active') {
        const st = computeTaskStatus(task, todayIso);
        if (st === 'completed') continue;
      }
      if (filterMode === 'risk') {
        const st = computeTaskStatus(task, todayIso);
        if (st !== 'at_risk' && st !== 'delayed') continue;
      }

      const list = map.get(task.phaseId);
      if (list) list.push(task);
    }

    return map;
  }, [project.tasks, sortedPhases, searchQuery, filterMode, todayIso]);

  const startBarDrag = (
    e: React.PointerEvent<HTMLElement>,
    task: GanttTask,
    mode: DragState['mode']
  ) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();

    const initial: DragState = {
      taskId: task.id,
      mode,
      startX: e.clientX,
      originalStartDate: task.startDate,
      originalDurationDays: task.durationDays,
      isMilestone: task.isMilestone,
      deltaDays: 0,
      hasMoved: false,
    };

    setDragState(initial);

    const handleMove = (moveEvent: PointerEvent) => {
      const dx = moveEvent.clientX - initial.startX;
      const deltaDays = Math.round(dx / dayWidth);
      const hasMoved = initial.hasMoved || Math.abs(dx) >= 4;
      setDragState((prev) => (prev ? { ...prev, deltaDays, hasMoved } : null));
    };

    const handleUp = (upEvent: PointerEvent) => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);

      const dx = upEvent.clientX - initial.startX;
      const deltaDays = Math.round(dx / dayWidth);
      const moved = Math.abs(dx) >= 4;

      setDragState(null);

      if (!moved) {
        onSelectTask(task.id);
        return;
      }

      if (deltaDays === 0) return;

      if (mode === 'move' || task.isMilestone) {
        const nextStart = computeDraggedDates(task.startDate, deltaDays);
        onUpdateTask(task.id, { startDate: nextStart });
      } else {
        const resized = computeResizedTask(
          task.startDate,
          task.durationDays,
          mode === 'resize-left' ? 'left' : 'right',
          deltaDays
        );
        onUpdateTask(task.id, resized);
      }
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const getEffectiveTaskGeometry = (task: GanttTask) => {
    if (!dragState || dragState.taskId !== task.id) {
      return {
        startDate: task.startDate,
        durationDays: task.durationDays,
        isDragging: false,
      };
    }

    if (dragState.mode === 'move' || task.isMilestone) {
      return {
        startDate: computeDraggedDates(dragState.originalStartDate, dragState.deltaDays),
        durationDays: dragState.originalDurationDays,
        isDragging: true,
      };
    }

    const resized = computeResizedTask(
      dragState.originalStartDate,
      dragState.originalDurationDays,
      dragState.mode === 'resize-left' ? 'left' : 'right',
      dragState.deltaDays
    );
    return {
      ...resized,
      isDragging: true,
    };
  };

  const handleMilestoneChipDragStart = (e: React.DragEvent<HTMLButtonElement>) => {
    e.dataTransfer.setData('application/x-cronofit-milestone', 'new-milestone');
    e.dataTransfer.effectAllowed = 'copy';
  };

  const handleTimelineRowDragOver = (
    e: React.DragEvent<HTMLDivElement>,
    phaseId: string
  ) => {
    if (!e.dataTransfer.types.includes('application/x-cronofit-milestone')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = Math.max(0, e.clientX - rect.left);
    const dayIndex = Math.min(bounds.totalDays - 1, Math.floor(relX / dayWidth));
    const date = addDays(bounds.timelineStart, dayIndex);
    setMilestoneDropPreview({ phaseId, date, dayIndex });
  };

  const handleTimelineRowDrop = (
    e: React.DragEvent<HTMLDivElement>,
    phaseId: string
  ) => {
    if (!e.dataTransfer.types.includes('application/x-cronofit-milestone')) return;
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = Math.max(0, e.clientX - rect.left);
    const dayIndex = Math.min(bounds.totalDays - 1, Math.floor(relX / dayWidth));
    const date = addDays(bounds.timelineStart, dayIndex);
    setMilestoneDropPreview(null);
    onDropNewMilestone(phaseId, date);
  };

  const barColors = (status: ReturnType<typeof computeTaskStatus>) => {
    switch (status) {
      case 'completed':
        return {
          track: 'bg-emerald-100 dark:bg-emerald-950/70 border-emerald-300 dark:border-emerald-700',
          fill: 'bg-emerald-600 dark:bg-emerald-500',
          text: 'text-emerald-950 dark:text-emerald-100',
        };
      case 'at_risk':
        return {
          track: 'bg-amber-100 dark:bg-amber-950/70 border-amber-300 dark:border-amber-700',
          fill: 'bg-amber-500',
          text: 'text-amber-950 dark:text-amber-100',
        };
      case 'delayed':
        return {
          track: 'bg-red-100 dark:bg-red-950/70 border-red-300 dark:border-red-700',
          fill: 'bg-red-600 dark:bg-red-500',
          text: 'text-red-950 dark:text-red-100',
        };
      case 'pending':
        return {
          track: 'bg-slate-200/80 dark:bg-slate-800 border-slate-300 dark:border-slate-600',
          fill: 'bg-slate-500 dark:bg-slate-400',
          text: 'text-slate-800 dark:text-slate-200',
        };
      case 'on_track':
      default:
        return {
          track: 'bg-blue-100 dark:bg-blue-950/70 border-blue-300 dark:border-blue-700',
          fill: 'bg-blue-600 dark:bg-blue-500',
          text: 'text-slate-900 dark:text-blue-100',
        };
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50 dark:bg-slate-950 transition-colors">
      {/* Workspace Toolbar */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 lg:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0 transition-colors">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search */}
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar partida o responsable..."
              aria-label="Buscar partida o responsable"
              className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-md w-56 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          {/* Filter Segmented Control */}
          <div
            role="group"
            aria-label="Filtrar partidas"
            className="flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md border border-slate-200/60 dark:border-slate-700"
          >
            {(
              [
                ['all', 'Todas'],
                ['active', 'En curso'],
                ['risk', 'En alerta'],
                ['milestones', 'Hitos'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilterMode(key)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  filterMode === key
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Scale Switch */}
          <div
            role="group"
            aria-label="Escala temporal"
            className="flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md border border-slate-200/60 dark:border-slate-700"
          >
            {(
              [
                ['days', 'Días'],
                ['weeks', 'Semanas'],
                ['months', 'Meses'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setScale(key)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  scale === key
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Project Start Date Rescheduler */}
          <div className="relative" ref={startPopoverRef}>
            <button
              type="button"
              data-testid="project-start-button"
              onClick={() => {
                setDraftProjectStart(project.startDate);
                setStartPopoverOpen((prev) => !prev);
              }}
              aria-expanded={startPopoverOpen}
              title="Cambiar la fecha de inicio del proyecto y desplazar automáticamente todas las partidas"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Calendar className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" aria-hidden="true" />
              <span className="text-slate-500 dark:text-slate-400">Inicio:</span>
              <span className="font-mono tabular-nums font-semibold">
                {formatFullDateEs(project.startDate)}
              </span>
            </button>

            {startPopoverOpen && (
              <div
                role="dialog"
                aria-label="Ajustar inicio del proyecto"
                className="absolute left-0 top-full mt-2 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl p-4 z-40 space-y-3"
              >
                <div>
                  <h3 className="font-display text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Ajustar inicio del proyecto
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Desplaza automáticamente todas las partidas e hitos manteniendo duraciones y secuencia.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="project-start-date-input"
                    className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Nueva fecha de inicio
                  </label>
                  <input
                    id="project-start-date-input"
                    data-testid="project-start-input"
                    type="date"
                    value={draftProjectStart}
                    onChange={(e) => setDraftProjectStart(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 dark:[color-scheme:dark] border border-slate-200 dark:border-slate-700 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>

                <div
                  data-testid="project-start-delta-preview"
                  className="px-2.5 py-2 rounded bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-300"
                >
                  {draftStartDeltaDays === 0 ? (
                    <span>Sin desplazamiento respecto al inicio actual.</span>
                  ) : (
                    <span>
                      Se moverán{' '}
                      <strong className="font-mono tabular-nums">{project.tasks.length}</strong>{' '}
                      partidas e hitos (
                      <strong className="font-mono tabular-nums text-blue-700 dark:text-blue-400">
                        {draftStartDeltaDays > 0
                          ? `+${draftStartDeltaDays}`
                          : draftStartDeltaDays}{' '}
                        días
                      </strong>
                      ).
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setStartPopoverOpen(false)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    data-testid="apply-project-start"
                    disabled={draftStartDeltaDays === 0 || !/^\d{4}-\d{2}-\d{2}$/.test(draftProjectStart)}
                    onClick={() => {
                      onShiftProjectStartDate(draftProjectStart);
                      setStartPopoverOpen(false);
                    }}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-45 disabled:cursor-not-allowed rounded-md transition-colors"
                  >
                    Ajustar cronograma
                  </button>
                </div>
              </div>
            )}
          </div>
          <button
            type="button"
            data-testid="scroll-to-today"
            onClick={handleScrollToToday}
            title="Centrar el cronograma en la fecha de hoy"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <LocateFixed className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0" aria-hidden="true" />
            <span>Hoy</span>
          </button>
        </div>

        {/* Drag-and-drop Milestone Token & Add Task */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            draggable
            onDragStart={handleMilestoneChipDragStart}
            onClick={() => onOpenNewTask(sortedPhases[0]?.id, true, todayIso)}
            title="Arrastra este hito sobre el cronograma o haz clic para crear un hito clave"
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-dashed border-amber-400 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-950 rounded-md cursor-grab active:cursor-grabbing transition-colors whitespace-nowrap shrink-0"
          >
            <Diamond className="w-3.5 h-3.5 fill-amber-500 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>Arrastrar hito clave</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenNewTask(sortedPhases[0]?.id, false, todayIso)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Nueva partida</span>
          </button>
        </div>
      </div>

      {/* Main Split Gantt Canvas */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden flex flex-col lg:flex-row min-h-0">
        {/* Unified Horizontal Wrapper for Table + Timeline */}
        <div
          ref={scrollContainerRef}
          data-testid="gantt-scroll-container"
          className="flex-1 overflow-auto gantt-scroll flex bg-white dark:bg-slate-900"
        >
          {/* LEFT PANE: Task & Real-time Progress Table */}
          <div className="w-[240px] sm:w-[340px] md:w-[450px] shrink-0 self-start min-h-full border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 md:sticky md:left-0 z-30 flex flex-col">
            {/* Table Header */}
            <div className="h-12 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/95 px-3 flex items-center text-xs font-semibold text-slate-600 dark:text-slate-300 sticky top-0 z-40">
              <span className="flex-1 min-w-0">Partida / Fase</span>
              <span className="w-16 text-right hidden md:block pr-2">Fechas</span>
              <span className="w-24 text-center">Avance real</span>
              <span className="w-12 text-right" aria-hidden="true" />
            </div>

            {/* Table Rows */}
            <div>
              {sortedPhases.map((phase) => {
                const phaseTasks = filteredTasksByPhase.get(phase.id) ?? [];
                const phaseProgress = computePhaseProgress(project.tasks, phase.id);
                const isDropPhaseTarget = dragOverPhaseId === phase.id;

                return (
                  <div key={phase.id}>
                    {/* Phase Header Row */}
                    <div
                      style={{ height: PHASE_HEIGHT }}
                      onDragOver={(e) => {
                        if (draggingRowTaskId) {
                          e.preventDefault();
                          setDragOverPhaseId(phase.id);
                        }
                      }}
                      onDragLeave={() => {
                        if (dragOverPhaseId === phase.id) setDragOverPhaseId(null);
                      }}
                      onDrop={(e) => {
                        if (draggingRowTaskId) {
                          e.preventDefault();
                          onMoveTaskToPhase(draggingRowTaskId, phase.id);
                          setDraggingRowTaskId(null);
                          setDragOverPhaseId(null);
                        }
                      }}
                      className={`px-3 flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 transition-colors ${
                        isDropPhaseTarget
                          ? 'bg-blue-50 dark:bg-blue-950/60'
                          : 'bg-slate-50/90 dark:bg-slate-800/70'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onTogglePhaseCollapse(phase.id)}
                        aria-expanded={!phase.collapsed}
                        className="flex items-center gap-1.5 text-left min-w-0 flex-1 py-1 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:text-slate-950 dark:hover:text-white"
                      >
                        {phase.collapsed ? (
                          <ChevronRight className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
                        )}
                        <span className="truncate">{phase.name}</span>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <span className="font-mono tabular-nums text-xs font-semibold text-slate-700 dark:text-slate-200 mr-1">
                          {phaseProgress}%
                        </span>
                        <button
                          type="button"
                          onClick={() => onOpenNewTask(phase.id, false, todayIso)}
                          aria-label={`Agregar partida en ${phase.name}`}
                          title="Agregar partida en esta fase"
                          className="p-1 text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 rounded hover:bg-white dark:hover:bg-slate-700 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        {sortedPhases.length > 1 && (
                          <button
                            type="button"
                            onClick={() => onDeletePhase(phase.id)}
                            aria-label={`Eliminar toda la fase ${phase.name}`}
                            title="Eliminar toda la fase si no aplica"
                            className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded hover:bg-white dark:hover:bg-slate-700 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Phase Task Rows */}
                    {!phase.collapsed &&
                      phaseTasks.map((task) => {
                        const status = computeTaskStatus(task, todayIso);
                        const endIso = getTaskEndDate(task);

                        return (
                          <div
                            key={task.id}
                            style={{ height: ROW_HEIGHT }}
                            draggable
                            onDragStart={(e) => {
                              setDraggingRowTaskId(task.id);
                              e.dataTransfer.effectAllowed = 'move';
                            }}
                            onDragEnd={() => {
                              setDraggingRowTaskId(null);
                              setDragOverPhaseId(null);
                            }}
                            className="px-2.5 flex items-center gap-1.5 hover:bg-slate-50/90 dark:hover:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800/70 group"
                          >
                            <span
                              className="text-slate-300 dark:text-slate-600 group-hover:text-slate-400 dark:group-hover:text-slate-400 cursor-grab shrink-0"
                              title="Arrastrar para cambiar de fase"
                              aria-hidden="true"
                            >
                              <GripVertical className="w-3.5 h-3.5" />
                            </span>

                            <button
                              type="button"
                              onClick={() =>
                                onUpdateTask(task.id, {
                                  isMilestone: !task.isMilestone,
                                  durationDays: !task.isMilestone ? 1 : Math.max(3, task.durationDays),
                                })
                              }
                              aria-label={
                                task.isMilestone
                                  ? `Convertir hito ${task.name} en tarea`
                                  : `Marcar ${task.name} como hito clave`
                              }
                              title={task.isMilestone ? 'Hito clave' : 'Marcar como hito'}
                              className="p-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                            >
                              <Diamond
                                className={`w-3.5 h-3.5 ${
                                  task.isMilestone
                                    ? 'fill-amber-500 text-amber-600 dark:text-amber-400'
                                    : 'text-slate-300 dark:text-slate-600 hover:text-amber-500'
                                }`}
                                aria-hidden="true"
                              />
                            </button>

                            <button
                              type="button"
                              onClick={() => onSelectTask(task.id)}
                              className="flex-1 min-w-0 text-left text-xs text-slate-800 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-400 font-medium truncate py-1"
                              title={`${task.name} (${task.assignee})`}
                            >
                              {task.name}
                            </button>

                            <span className="w-16 text-right hidden md:block pr-2 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0 whitespace-nowrap">
                              {task.isMilestone
                                ? formatShortDateEs(task.startDate)
                                : `${formatShortDateEs(task.startDate)}`}
                              {!task.isMilestone && `·${task.durationDays}d`}
                            </span>

                            {/* Live Real-time Progress Slider + % */}
                            <div className="w-24 flex items-center gap-1 shrink-0">
                              <input
                                type="range"
                                min={0}
                                max={100}
                                step={5}
                                value={task.progress}
                                onChange={(e) =>
                                  onUpdateTask(task.id, {
                                    progress: clampProgress(Number(e.target.value)),
                                  })
                                }
                                aria-label={`Avance de ${task.name}`}
                                className="w-14 accent-blue-600 dark:accent-blue-500 cursor-pointer h-1.5"
                              />
                              <span
                                data-testid={`task-progress-${task.id}`}
                                className="w-8 text-right font-mono tabular-nums text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                              >
                                {task.progress}%
                              </span>
                            </div>

                            <div className="w-12 flex items-center justify-end gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => onSelectTask(task.id)}
                                aria-label={`Configurar ${task.name} (${endIso})`}
                                title="Editar detalle"
                                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteTask(task.id)}
                                aria-label={`Eliminar partida ${task.name}`}
                                title="Eliminar partida"
                                className="p-1 text-slate-300 dark:text-slate-600 group-hover:text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT PANE: Interactive Drag-and-Drop Timeline */}
          <div
            className="flex-1 min-w-0 relative select-none"
            style={{ minWidth: timelinePixelWidth }}
          >
            {/* Timeline Sticky Calendar Header */}
            <div
              className="h-12 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 sticky top-0 z-10 flex flex-col"
              style={{ width: timelinePixelWidth }}
            >
              {scale === 'days' && (
                <>
                  {/* Top Row: Weeks */}
                  <div className="h-6 flex border-b border-slate-200/70 dark:border-slate-800">
                    {weekSpans.map((span) => (
                      <div
                        key={span.label}
                        style={{ width: span.dayCount * dayWidth }}
                        className="border-r border-slate-200 dark:border-slate-800 px-2 flex items-center text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate"
                      >
                        {span.label}
                      </div>
                    ))}
                  </div>

                  {/* Bottom Row: Days */}
                  <div className="h-6 flex">
                    {dayColumns.map((col) => (
                      <div
                        key={col.iso}
                        style={{ width: dayWidth }}
                        className={`border-r border-slate-100 dark:border-slate-800/80 flex items-center justify-center font-mono tabular-nums text-[10px] ${
                          col.isToday
                            ? 'bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-400 font-bold'
                            : col.isWeekend
                            ? 'bg-slate-100/70 dark:bg-slate-800/60 text-slate-400 dark:text-slate-500'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {col.dayNum}
                      </div>
                    ))}
                  </div>
                </>
              )}

              {scale === 'weeks' && (
                <>
                  {/* Top Row: Months */}
                  <div className="h-6 flex border-b border-slate-200/70 dark:border-slate-800">
                    {monthSpans.map((span) => (
                      <div
                        key={span.key}
                        style={{ width: span.dayCount * dayWidth }}
                        className="border-r border-slate-200 dark:border-slate-800 px-2 flex items-center text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate"
                      >
                        {span.dayCount < 10 ? span.shortLabel : span.label}
                      </div>
                    ))}
                  </div>

                  {/* Bottom Row: Weeks (no days) */}
                  <div className="h-6 flex">
                    {weekSpans.map((span) => {
                      const isCurrentWeek = todayIso >= span.startIso && todayIso <= span.endIso;
                      return (
                        <div
                          key={span.label}
                          style={{ width: span.dayCount * dayWidth }}
                          className={`border-r border-slate-200 dark:border-slate-800 px-2 flex items-center font-mono tabular-nums text-[10px] truncate ${
                            isCurrentWeek
                              ? 'bg-red-50/80 dark:bg-red-950/50 text-red-700 dark:text-red-400 font-semibold'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {span.shortLabel}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {scale === 'months' && (
                <>
                  {/* Top Row: Years */}
                  <div className="h-6 flex border-b border-slate-200/70 dark:border-slate-800">
                    {yearSpans.map((span) => (
                      <div
                        key={span.label}
                        style={{ width: span.dayCount * dayWidth }}
                        className="border-r border-slate-200 dark:border-slate-800 px-2.5 flex items-center text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate"
                      >
                        {span.label}
                      </div>
                    ))}
                  </div>

                  {/* Bottom Row: Months */}
                  <div className="h-6 flex">
                    {monthSpans.map((span) => {
                      const isCurrentMonth = todayIso >= span.startIso && todayIso <= span.endIso;
                      return (
                        <div
                          key={span.key}
                          style={{ width: span.dayCount * dayWidth }}
                          className={`border-r border-slate-200 dark:border-slate-800 px-2.5 flex items-center text-[11px] font-medium truncate ${
                            isCurrentMonth
                              ? 'bg-red-50/80 dark:bg-red-950/50 text-red-700 dark:text-red-400 font-semibold'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {span.dayCount < 10 ? span.shortMonthLabel : span.monthLabel}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {/* Timeline Grid & Bars */}
            <div className="relative" style={{ width: timelinePixelWidth }}>
              {/* Vertical Background Grid Columns */}
              <div
                data-testid="gantt-grid-columns"
                data-scale={scale}
                className="absolute inset-0 flex pointer-events-none"
              >
                {scale === 'days' &&
                  dayColumns.map((col) => (
                    <div
                      key={col.iso}
                      style={{ width: dayWidth }}
                      className={`h-full border-r ${
                        col.isWeekend
                          ? 'bg-slate-50/70 dark:bg-slate-800/25 border-slate-100 dark:border-slate-800/60'
                          : 'border-slate-100/80 dark:border-slate-800/50'
                      }`}
                    />
                  ))}

                {scale === 'weeks' &&
                  weekSpans.map((span, idx) => (
                    <div
                      key={span.label}
                      style={{ width: span.dayCount * dayWidth }}
                      className={`h-full border-r border-slate-200/75 dark:border-slate-800/75 ${
                        idx % 2 === 1 ? 'bg-slate-50/60 dark:bg-slate-800/20' : ''
                      }`}
                    />
                  ))}

                {scale === 'months' &&
                  monthSpans.map((span, idx) => (
                    <div
                      key={span.key}
                      style={{ width: span.dayCount * dayWidth }}
                      className={`h-full border-r border-slate-200/80 dark:border-slate-800/80 ${
                        idx % 2 === 1 ? 'bg-slate-50/60 dark:bg-slate-800/20' : ''
                      }`}
                    />
                  ))}
              </div>

              {/* Today Reference Vertical Line */}
              {todayOffsetDays >= 0 && todayOffsetDays < bounds.totalDays && (
                <div
                  aria-hidden="true"
                  style={{ left: todayOffsetDays * dayWidth + dayWidth / 2 }}
                  className="absolute top-0 bottom-0 w-px bg-red-500 z-10 pointer-events-none"
                >
                  <span className="absolute -top-0.5 -translate-x-1/2 bg-red-600 text-white text-[9px] font-mono px-1 rounded-b">
                    Hoy
                  </span>
                </div>
              )}

              {/* Phase & Task Timeline Rows */}
              {sortedPhases.map((phase) => {
                const phaseTasks = filteredTasksByPhase.get(phase.id) ?? [];

                return (
                  <div key={phase.id}>
                    {/* Phase Band Row (Also accepts dropping a new milestone!) */}
                    <div
                      style={{ height: PHASE_HEIGHT }}
                      onDragOver={(e) => handleTimelineRowDragOver(e, phase.id)}
                      onDragLeave={() => {
                        if (milestoneDropPreview?.phaseId === phase.id) {
                          setMilestoneDropPreview(null);
                        }
                      }}
                      onDrop={(e) => handleTimelineRowDrop(e, phase.id)}
                      className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/35 relative"
                    >
                      {milestoneDropPreview?.phaseId === phase.id && (
                        <div
                          style={{ left: milestoneDropPreview.dayIndex * dayWidth }}
                          className="absolute top-1 bottom-1 w-8 bg-amber-100/90 dark:bg-amber-950/90 border border-dashed border-amber-500 rounded flex items-center justify-center pointer-events-none z-20"
                        >
                          <Diamond className="w-3.5 h-3.5 fill-amber-500 text-amber-600 dark:text-amber-400" />
                        </div>
                      )}
                    </div>

                    {/* Task Rows */}
                    {!phase.collapsed &&
                      phaseTasks.map((task) => {
                        const geom = getEffectiveTaskGeometry(task);
                        const startOffset = diffDays(bounds.timelineStart, geom.startDate);
                        const barLeft = startOffset * dayWidth;
                        const barWidth = Math.max(dayWidth, geom.durationDays * dayWidth);
                        const status = computeTaskStatus(task, todayIso);
                        const colors = barColors(status);
                        const effEnd = getTaskEndDate({
                          startDate: geom.startDate,
                          durationDays: geom.durationDays,
                          isMilestone: task.isMilestone,
                        });

                        return (
                          <div
                            key={task.id}
                            style={{ height: ROW_HEIGHT }}
                            onDragOver={(e) => handleTimelineRowDragOver(e, phase.id)}
                            onDragLeave={() => {
                              if (milestoneDropPreview?.phaseId === phase.id) {
                                setMilestoneDropPreview(null);
                              }
                            }}
                            onDrop={(e) => handleTimelineRowDrop(e, phase.id)}
                            className="border-b border-slate-100 dark:border-slate-800/70 relative flex items-center"
                          >
                            {milestoneDropPreview?.phaseId === phase.id && (
                              <div
                                style={{
                                  left: milestoneDropPreview.dayIndex * dayWidth + dayWidth / 2 - 12,
                                }}
                                className="absolute top-1 bottom-1 w-6 border border-dashed border-amber-500 bg-amber-50/90 dark:bg-amber-950/90 rounded flex items-center justify-center pointer-events-none z-20"
                              >
                                <span className="text-[9px] font-mono text-amber-800 dark:text-amber-200 whitespace-nowrap bg-white dark:bg-slate-900 px-1 rounded shadow-xs -translate-y-5">
                                  {formatShortDateEs(milestoneDropPreview.date)}
                                </span>
                              </div>
                            )}

                            {task.isMilestone ? (
                              /* Draggable Milestone Diamond */
                              <div
                                data-testid={`gantt-milestone-${task.id}`}
                                role="button"
                                tabIndex={0}
                                aria-label={`Hito ${task.name} el ${formatShortDateEs(geom.startDate)}. Arrastra para mover fecha o pulsa para editar.`}
                                onPointerDown={(e) => startBarDrag(e, task, 'move')}
                                onKeyDown={(e) => {
                                  if (e.key === 'ArrowRight') {
                                    e.preventDefault();
                                    onUpdateTask(task.id, { startDate: addDays(task.startDate, 1) });
                                  } else if (e.key === 'ArrowLeft') {
                                    e.preventDefault();
                                    onUpdateTask(task.id, { startDate: addDays(task.startDate, -1) });
                                  } else if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    onSelectTask(task.id);
                                  }
                                }}
                                style={{ left: barLeft + dayWidth / 2 - 9 }}
                                className={`absolute flex items-center gap-2 cursor-grab active:cursor-grabbing group z-10 focus:outline-none ${
                                  geom.isDragging ? 'scale-110' : ''
                                }`}
                              >
                                <div
                                  className={`w-[18px] h-[18px] rotate-45 border-2 shadow-xs transition-all ${
                                    task.progress >= 100
                                      ? 'bg-emerald-600 border-emerald-800 dark:bg-emerald-500 dark:border-emerald-300'
                                      : 'bg-amber-500 border-amber-700 dark:border-amber-300 group-hover:bg-amber-400'
                                  } ${
                                    highlightedTaskId === task.id || selectedTaskId === task.id
                                      ? 'ring-2 ring-blue-600 dark:ring-blue-400 ring-offset-2 dark:ring-offset-slate-900 scale-110'
                                      : ''
                                  }`}
                                />
                                <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap bg-white/90 dark:bg-slate-900/90 px-1.5 py-0.5 rounded border border-slate-200/80 dark:border-slate-700 shadow-2xs">
                                  {geom.isDragging
                                    ? formatShortDateEs(geom.startDate)
                                    : task.name.replace(/^Hito:\s*/i, '')}
                                </span>
                              </div>
                            ) : (
                              /* Draggable & Resizable Gantt Bar */
                              <div
                                data-testid={`gantt-bar-${task.id}`}
                                role="button"
                                tabIndex={0}
                                aria-label={`Barra ${task.name}, inicio ${formatShortDateEs(geom.startDate)}, duración ${geom.durationDays} días, avance ${task.progress}%`}
                                onPointerDown={(e) => startBarDrag(e, task, 'move')}
                                onKeyDown={(e) => {
                                  if (e.key === 'ArrowRight') {
                                    e.preventDefault();
                                    onUpdateTask(task.id, { startDate: addDays(task.startDate, 1) });
                                  } else if (e.key === 'ArrowLeft') {
                                    e.preventDefault();
                                    onUpdateTask(task.id, { startDate: addDays(task.startDate, -1) });
                                  } else if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    onSelectTask(task.id);
                                  }
                                }}
                                style={{ left: barLeft, width: barWidth }}
                                className={`absolute h-6 rounded border ${colors.track} cursor-grab active:cursor-grabbing group flex items-center overflow-visible transition-shadow ${
                                  geom.isDragging
                                    ? 'shadow-md ring-2 ring-blue-600/30 z-20'
                                    : highlightedTaskId === task.id || selectedTaskId === task.id
                                    ? 'ring-2 ring-blue-600 dark:ring-blue-400 ring-offset-1 dark:ring-offset-slate-900 shadow-md z-20'
                                    : 'hover:shadow-xs z-10'
                                }`}
                              >
                                {/* Progress Fill */}
                                <div
                                  className={`h-full ${colors.fill} rounded-l transition-all duration-150 ${
                                    task.progress >= 100 ? 'rounded-r' : ''
                                  }`}
                                  style={{ width: `${task.progress}%` }}
                                />

                                {/* Left Resize Handle */}
                                <div
                                  data-testid={`gantt-resize-left-${task.id}`}
                                  onPointerDown={(e) => startBarDrag(e, task, 'resize-left')}
                                  title="Arrastrar para cambiar inicio"
                                  className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-slate-900/20 dark:hover:bg-white/20 rounded-l"
                                />

                                {/* Right Resize Handle */}
                                <div
                                  data-testid={`gantt-resize-right-${task.id}`}
                                  onPointerDown={(e) => startBarDrag(e, task, 'resize-right')}
                                  title="Arrastrar para ajustar duración"
                                  className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-slate-900/20 dark:hover:bg-white/20 rounded-r"
                                />

                                {/* Bar Inline Label or Drag Date Feedback */}
                                <div className="absolute left-full ml-2 flex items-center gap-1.5 whitespace-nowrap pointer-events-none">
                                  {geom.isDragging ? (
                                    <span className="font-mono tabular-nums text-[11px] font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 px-1.5 py-0.5 rounded shadow-xs">
                                      {formatShortDateEs(geom.startDate)} – {formatShortDateEs(effEnd)} ({geom.durationDays}d)
                                    </span>
                                  ) : (
                                    <>
                                      <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                                        {task.assignee}
                                      </span>
                                      <StatusIndicator status={status} compact />
                                    </>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                );
              })}

              {project.tasks.length === 0 && (
                <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  No hay partidas en este proyecto. Haz clic en <strong>Nueva partida</strong> para comenzar.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
