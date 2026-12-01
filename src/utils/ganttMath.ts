import type {
  AiGanttChange,
  FitoutProject,
  GanttTask,
  ProgramTemplate,
  ProjectPhase,
  ProjectSummary,
  TaskStatus,
} from '../types/gantt';

const MS_PER_DAY = 86_400_000;

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

export function formatISODate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(iso: string, deltaDays: number): string {
  const dt = parseISODate(iso);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return formatISODate(dt);
}

export function diffDays(startIso: string, endIso: string): number {
  const start = parseISODate(startIso).getTime();
  const end = parseISODate(endIso).getTime();
  return Math.round((end - start) / MS_PER_DAY);
}

export function getTaskEndDate(task: Pick<GanttTask, 'startDate' | 'durationDays' | 'isMilestone'>): string {
  if (task.isMilestone) {
    return task.startDate;
  }
  const safeDur = Math.max(1, Math.round(task.durationDays));
  return addDays(task.startDate, safeDur - 1);
}

const MONTHS_ES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function formatShortDateEs(iso: string): string {
  const dt = parseISODate(iso);
  const day = dt.getUTCDate();
  const mon = MONTHS_ES[dt.getUTCMonth()] ?? '';
  return `${day} ${mon}`;
}

export function formatFullDateEs(iso: string): string {
  const dt = parseISODate(iso);
  const day = String(dt.getUTCDate()).padStart(2, '0');
  const mon = MONTHS_ES[dt.getUTCMonth()] ?? '';
  const year = dt.getUTCFullYear();
  return `${day} ${mon} ${year}`;
}

export function clampProgress(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

/**
 * Computes real-time schedule status based on task progress vs elapsed calendar time.
 */
export function computeTaskStatus(task: GanttTask, todayIso: string): TaskStatus {
  const progress = clampProgress(task.progress);
  if (progress >= 100) return 'completed';

  const endIso = getTaskEndDate(task);
  if (todayIso > endIso) {
    return 'delayed';
  }

  if (todayIso < task.startDate) {
    return progress > 0 ? 'on_track' : 'pending';
  }

  if (task.isMilestone) {
    // Milestone due today and not yet 100%
    return todayIso === task.startDate ? 'at_risk' : 'on_track';
  }

  const totalSpan = Math.max(1, diffDays(task.startDate, endIso) + 1);
  const elapsed = Math.max(1, diffDays(task.startDate, todayIso) + 1);
  const expectedProgress = (elapsed / totalSpan) * 100;

  if (expectedProgress - progress >= 25) {
    return 'delayed';
  }
  if (expectedProgress - progress >= 10) {
    return 'at_risk';
  }
  return 'on_track';
}

export const STATUS_LABELS_ES: Record<TaskStatus, string> = {
  completed: 'Completado',
  on_track: 'A tiempo',
  at_risk: 'En riesgo',
  delayed: 'Atrasado',
  pending: 'Programado',
};

export function computePhaseProgress(tasks: GanttTask[], phaseId: string): number {
  const phaseTasks = tasks.filter((t) => t.phaseId === phaseId);
  if (phaseTasks.length === 0) return 0;

  let weightedSum = 0;
  let totalWeight = 0;
  for (const t of phaseTasks) {
    const weight = t.isMilestone ? 1 : Math.max(1, t.durationDays);
    weightedSum += clampProgress(t.progress) * weight;
    totalWeight += weight;
  }
  return totalWeight === 0 ? 0 : Math.round(weightedSum / totalWeight);
}

export function computeProjectSummary(project: FitoutProject, todayIso: string): ProjectSummary {
  const tasks = project.tasks;
  if (tasks.length === 0) {
    return {
      overallProgress: 0,
      totalTasks: 0,
      completedTasks: 0,
      milestonesTotal: 0,
      milestonesCompleted: 0,
      atRiskOrDelayedCount: 0,
      projectedEndDate: project.startDate,
      nextMilestone: null,
    };
  }

  let weightedSum = 0;
  let totalWeight = 0;
  let completedTasks = 0;
  let milestonesTotal = 0;
  let milestonesCompleted = 0;
  let atRiskOrDelayedCount = 0;
  let maxEndDate = project.startDate;

  const upcomingMilestones: GanttTask[] = [];

  for (const t of tasks) {
    const progress = clampProgress(t.progress);
    const weight = t.isMilestone ? 1 : Math.max(1, t.durationDays);
    weightedSum += progress * weight;
    totalWeight += weight;

    if (progress >= 100) {
      completedTasks += 1;
    }

    if (t.isMilestone) {
      milestonesTotal += 1;
      if (progress >= 100) {
        milestonesCompleted += 1;
      } else {
        upcomingMilestones.push(t);
      }
    }

    const status = computeTaskStatus(t, todayIso);
    if (status === 'at_risk' || status === 'delayed') {
      atRiskOrDelayedCount += 1;
    }

    const end = getTaskEndDate(t);
    if (end > maxEndDate) {
      maxEndDate = end;
    }
  }

  upcomingMilestones.sort((a, b) => a.startDate.localeCompare(b.startDate));

  return {
    overallProgress: totalWeight === 0 ? 0 : Math.round(weightedSum / totalWeight),
    totalTasks: tasks.length,
    completedTasks,
    milestonesTotal,
    milestonesCompleted,
    atRiskOrDelayedCount,
    projectedEndDate: maxEndDate,
    nextMilestone: upcomingMilestones[0] ?? null,
  };
}

export function computeDraggedDates(
  originalStartDate: string,
  deltaDays: number
): string {
  return addDays(originalStartDate, Math.round(deltaDays));
}

export function computeResizedTask(
  originalStartDate: string,
  originalDurationDays: number,
  edge: 'left' | 'right',
  deltaDays: number
): { startDate: string; durationDays: number } {
  const roundedDelta = Math.round(deltaDays);
  const safeOriginalDuration = Math.max(1, originalDurationDays);

  if (edge === 'right') {
    const nextDuration = Math.max(1, safeOriginalDuration + roundedDelta);
    return {
      startDate: originalStartDate,
      durationDays: nextDuration,
    };
  }

  // Left edge: shifting start moves start date while keeping end date fixed, min duration 1
  const maxShift = safeOriginalDuration - 1;
  const clampedDelta = Math.min(maxShift, roundedDelta);
  return {
    startDate: addDays(originalStartDate, clampedDelta),
    durationDays: safeOriginalDuration - clampedDelta,
  };
}

export interface TimelineBounds {
  timelineStart: string;
  timelineEnd: string;
  totalDays: number;
}

export function getTimelineBounds(project: FitoutProject, todayIso: string): TimelineBounds {
  let minDate = project.startDate;
  let maxDate = addDays(project.startDate, 35);

  if (todayIso < minDate) {
    minDate = todayIso;
  }
  if (todayIso > maxDate) {
    maxDate = todayIso;
  }

  for (const t of project.tasks) {
    if (t.startDate < minDate) minDate = t.startDate;
    const end = getTaskEndDate(t);
    if (end > maxDate) maxDate = end;
  }

  // Add breathing margin: 3 days before, 21 days after so late tasks can scroll cleanly into view
  const timelineStart = addDays(minDate, -3);
  const timelineEnd = addDays(maxDate, 21);
  const totalDays = Math.max(21, diffDays(timelineStart, timelineEnd) + 1);

  return { timelineStart, timelineEnd, totalDays };
}

const MONTHS_FULL_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const MONTHS_CAP_SHORT_ES = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

export interface WeekSpan {
  label: string;
  shortLabel: string;
  startIso: string;
  endIso: string;
  startIndex: number;
  dayCount: number;
}

export function buildWeekSpans(timelineStart: string, totalDays: number): WeekSpan[] {
  const spans: WeekSpan[] = [];
  let idx = 0;
  let weekNum = 1;

  while (idx < totalDays) {
    const chunk = Math.min(7, totalDays - idx);
    const startIso = addDays(timelineStart, idx);
    const endIso = addDays(timelineStart, idx + chunk - 1);
    const startDt = parseISODate(startIso);
    const endDt = parseISODate(endIso);
    const sameMonth =
      startDt.getUTCMonth() === endDt.getUTCMonth() &&
      startDt.getUTCFullYear() === endDt.getUTCFullYear();
    const shortLabel = sameMonth
      ? `S${weekNum} · ${startDt.getUTCDate()}–${endDt.getUTCDate()} ${MONTHS_ES[endDt.getUTCMonth()] ?? ''}`
      : `S${weekNum} · ${formatShortDateEs(startIso)}–${formatShortDateEs(endIso)}`;

    spans.push({
      label: `S${weekNum} · ${formatShortDateEs(startIso)} – ${formatShortDateEs(endIso)}`,
      shortLabel,
      startIso,
      endIso,
      startIndex: idx,
      dayCount: chunk,
    });
    idx += chunk;
    weekNum += 1;
  }

  return spans;
}

export interface MonthSpan {
  key: string;
  label: string;
  shortLabel: string;
  monthLabel: string;
  shortMonthLabel: string;
  startIso: string;
  endIso: string;
  startIndex: number;
  dayCount: number;
}

export function buildMonthSpans(timelineStart: string, totalDays: number): MonthSpan[] {
  const spans: MonthSpan[] = [];
  if (totalDays <= 0) return spans;

  let idx = 0;
  while (idx < totalDays) {
    const startIso = addDays(timelineStart, idx);
    const startDt = parseISODate(startIso);
    const year = startDt.getUTCFullYear();
    const month = startDt.getUTCMonth();

    let count = 1;
    while (idx + count < totalDays) {
      const nextDt = parseISODate(addDays(timelineStart, idx + count));
      if (nextDt.getUTCFullYear() !== year || nextDt.getUTCMonth() !== month) {
        break;
      }
      count += 1;
    }

    const endIso = addDays(timelineStart, idx + count - 1);
    const monthFull = MONTHS_FULL_ES[month] ?? '';
    const monthShort = MONTHS_CAP_SHORT_ES[month] ?? '';

    spans.push({
      key: `${year}-${String(month + 1).padStart(2, '0')}`,
      label: `${monthFull} ${year}`,
      shortLabel: `${monthShort} ${year}`,
      monthLabel: monthFull,
      shortMonthLabel: monthShort,
      startIso,
      endIso,
      startIndex: idx,
      dayCount: count,
    });
    idx += count;
  }

  return spans;
}

export interface YearSpan {
  label: string;
  startIndex: number;
  dayCount: number;
}

export function buildYearSpans(timelineStart: string, totalDays: number): YearSpan[] {
  const spans: YearSpan[] = [];
  if (totalDays <= 0) return spans;

  let idx = 0;
  while (idx < totalDays) {
    const startDt = parseISODate(addDays(timelineStart, idx));
    const year = startDt.getUTCFullYear();

    let count = 1;
    while (idx + count < totalDays) {
      const nextDt = parseISODate(addDays(timelineStart, idx + count));
      if (nextDt.getUTCFullYear() !== year) break;
      count += 1;
    }

    spans.push({
      label: String(year),
      startIndex: idx,
      dayCount: count,
    });
    idx += count;
  }

  return spans;
}

export function instantiateTemplate(
  template: ProgramTemplate,
  options: {
    projectId: string;
    name: string;
    client: string;
    location: string;
    areaSqm: number;
    startDate: string;
    nowIso: string;
  }
): FitoutProject {
  const phases: ProjectPhase[] = template.phases.map((phaseName, index) => ({
    id: `${options.projectId}_ph_${index + 1}`,
    name: phaseName,
    order: index,
    collapsed: false,
  }));

  const tasks: GanttTask[] = template.tasks.map((tplTask, index) => {
    const targetPhase = phases[tplTask.phaseIndex] ?? phases[0];
    return {
      id: `${options.projectId}_tk_${index + 1}`,
      name: tplTask.name,
      phaseId: targetPhase.id,
      startDate: addDays(options.startDate, tplTask.startDayOffset),
      durationDays: tplTask.isMilestone ? 1 : Math.max(1, tplTask.durationDays),
      progress: 0,
      isMilestone: tplTask.isMilestone,
      assignee: tplTask.assignee,
      notes: tplTask.notes,
      order: index,
    };
  });

  return {
    id: options.projectId,
    name: options.name,
    client: options.client,
    location: options.location,
    areaSqm: options.areaSqm,
    startDate: options.startDate,
    createdAt: options.nowIso,
    updatedAt: options.nowIso,
    phases,
    tasks,
  };
}

export function extractTemplateFromProject(
  project: FitoutProject,
  meta: {
    id: string;
    name: string;
    category: string;
    description: string;
  }
): ProgramTemplate {
  const sortedPhases = [...project.phases].sort((a, b) => a.order - b.order);
  const phaseIndexMap = new Map<string, number>();
  sortedPhases.forEach((p, idx) => phaseIndexMap.set(p.id, idx));

  const sortedTasks = [...project.tasks].sort((a, b) => a.order - b.order);
  let maxEndOffset = 7;

  const templateTasks = sortedTasks.map((t) => {
    const offset = diffDays(project.startDate, t.startDate);
    const dur = t.isMilestone ? 1 : Math.max(1, t.durationDays);
    if (offset + dur > maxEndOffset) {
      maxEndOffset = offset + dur;
    }
    return {
      name: t.name,
      phaseIndex: phaseIndexMap.get(t.phaseId) ?? 0,
      startDayOffset: offset,
      durationDays: dur,
      isMilestone: t.isMilestone,
      assignee: t.assignee,
      notes: t.notes,
    };
  });

  return {
    id: meta.id,
    name: meta.name,
    category: meta.category,
    description: meta.description,
    estimatedWeeks: Math.max(1, Math.ceil(maxEndOffset / 7)),
    isPredefined: false,
    phases: sortedPhases.map((p) => p.name),
    tasks: templateTasks,
  };
}

export function generateMarkdownReport(project: FitoutProject, todayIso: string): string {
  const summary = computeProjectSummary(project, todayIso);
  const sortedPhases = [...project.phases].sort((a, b) => a.order - b.order);
  const milestones = project.tasks
    .filter((t) => t.isMilestone)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));

  const lines: string[] = [];
  lines.push(`# Reporte de Estado Fit-Out: ${project.name}`);
  lines.push('');
  lines.push(`- **Cliente:** ${project.client}`);
  lines.push(`- **Ubicación:** ${project.location}`);
  lines.push(`- **Superficie:** ${project.areaSqm.toLocaleString('es-CL')} m²`);
  lines.push(`- **Fecha de corte:** ${formatFullDateEs(todayIso)}`);
  lines.push(`- **Inicio del proyecto:** ${formatFullDateEs(project.startDate)}`);
  lines.push(`- **Término proyectado:** ${formatFullDateEs(summary.projectedEndDate)}`);
  lines.push('');
  lines.push('## Resumen Ejecutivo');
  lines.push('');
  lines.push(`| Indicador | Valor |`);
  lines.push(`| --- | --- |`);
  lines.push(`| Avance Global Ponderado | **${summary.overallProgress}%** |`);
  lines.push(`| Tareas e Hitos Completados | ${summary.completedTasks} / ${summary.totalTasks} |`);
  lines.push(`| Hitos Clave Cumplidos | ${summary.milestonesCompleted} / ${summary.milestonesTotal} |`);
  lines.push(`| Partidas En Riesgo o Atrasadas | ${summary.atRiskOrDelayedCount} |`);
  lines.push('');

  if (milestones.length > 0) {
    lines.push('## Hitos Clave del Programa');
    lines.push('');
    lines.push('| Hito | Fecha | Responsable | Avance | Estado |');
    lines.push('| --- | --- | --- | --- | --- |');
    for (const m of milestones) {
      const status = STATUS_LABELS_ES[computeTaskStatus(m, todayIso)];
      lines.push(
        `| ${m.name} | ${formatFullDateEs(m.startDate)} | ${m.assignee} | ${m.progress}% | ${status} |`
      );
    }
    lines.push('');
  }

  lines.push('## Desglose por Fase');
  lines.push('');

  for (const phase of sortedPhases) {
    const phaseProgress = computePhaseProgress(project.tasks, phase.id);
    const phaseTasks = project.tasks
      .filter((t) => t.phaseId === phase.id)
      .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.order - b.order);

    lines.push(`### ${phase.name} (${phaseProgress}%)`);
    lines.push('');
    if (phaseTasks.length === 0) {
      lines.push('_Sin partidas registradas en esta fase._');
      lines.push('');
      continue;
    }

    lines.push(
      '| Partida | Tipo | Inicio | Término | Duración | Responsable | Avance | Estado |'
    );
    lines.push('| --- | --- | --- | --- | --- | --- | --- | --- |');
    for (const t of phaseTasks) {
      const endIso = getTaskEndDate(t);
      const tipo = t.isMilestone ? 'Hito' : 'Tarea';
      const durText = t.isMilestone ? 'Hito' : `${t.durationDays} d`;
      const status = STATUS_LABELS_ES[computeTaskStatus(t, todayIso)];
      lines.push(
        `| ${t.name} | ${tipo} | ${formatShortDateEs(t.startDate)} | ${formatShortDateEs(endIso)} | ${durText} | ${t.assignee} | ${t.progress}% | ${status} |`
      );
    }
    lines.push('');
  }

  return lines.join('\n');
}

function sanitizeMdCell(value: string): string {
  return value.replace(/\|/g, '/').replace(/\r?\n/g, ' ').trim();
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = parseISODate(value);
  return !Number.isNaN(parsed.getTime()) && formatISODate(parsed) === value;
}

/**
 * Generates a simple, flat Markdown backup table suitable for both
 * copying into Excel/Sheets and lossless re-import into CronoFit.
 */
export function generateMarkdownBackup(project: FitoutProject): string {
  const sortedPhases = [...project.phases].sort((a, b) => a.order - b.order);
  const phaseNameById = new Map<string, string>();
  for (const ph of sortedPhases) {
    phaseNameById.set(ph.id, ph.name);
  }

  const orderedTasks: GanttTask[] = [];
  for (const ph of sortedPhases) {
    const phaseTasks = project.tasks
      .filter((t) => t.phaseId === ph.id)
      .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.order - b.order);
    orderedTasks.push(...phaseTasks);
  }

  const lines: string[] = [];
  lines.push(`# Respaldo CronoFit: ${sanitizeMdCell(project.name)}`);
  lines.push('');
  lines.push(`- Proyecto: ${sanitizeMdCell(project.name)}`);
  lines.push(`- Cliente: ${sanitizeMdCell(project.client)}`);
  lines.push(`- Ubicacion: ${sanitizeMdCell(project.location)}`);
  lines.push(`- Superficie_m2: ${Math.max(1, Math.round(project.areaSqm))}`);
  lines.push(`- Fecha_Inicio: ${project.startDate}`);
  lines.push('');
  lines.push(
    '| Fase | Partida | Tipo | Inicio | Termino | Duracion_Dias | Avance_% | Responsable | Notas |'
  );
  lines.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- |');

  for (const task of orderedTasks) {
    const phaseName = sanitizeMdCell(phaseNameById.get(task.phaseId) ?? 'General');
    const tipo = task.isMilestone ? 'Hito' : 'Tarea';
    const endIso = getTaskEndDate(task);
    const dur = task.isMilestone ? 1 : Math.max(1, Math.round(task.durationDays));
    const notes = task.notes ? sanitizeMdCell(task.notes) : '';
    lines.push(
      `| ${phaseName} | ${sanitizeMdCell(task.name)} | ${tipo} | ${task.startDate} | ${endIso} | ${dur} | ${clampProgress(task.progress)} | ${sanitizeMdCell(task.assignee)} | ${notes} |`
    );
  }

  return lines.join('\n');
}

export function parseMarkdownBackup(
  markdown: string,
  options: { projectId: string; nowIso: string }
): { project: FitoutProject | null; error?: string } {
  const rawLines = markdown.split(/\r?\n/);
  if (rawLines.every((l) => l.trim() === '')) {
    return { project: null, error: 'El archivo o texto Markdown está vacío.' };
  }

  let name = '';
  let client = 'Cliente Corporativo';
  let location = 'Por definir';
  let areaSqm = 500;
  let startDate = '';

  for (const rawLine of rawLines) {
    const line = rawLine.trim();
    const h1Match = line.match(/^#\s+(?:Respaldo CronoFit:\s*|Reporte de Estado Fit-Out:\s*)?(.+)$/i);
    if (h1Match && !name) {
      name = h1Match[1].trim();
      continue;
    }

    const metaMatch = line.match(/^-\s*\*?\*?([A-Za-zÁÉÍÓÚáéíóúÑñ0-9_ ]+?)\*?\*?:\s*(.+)$/);
    if (metaMatch) {
      const key = metaMatch[1].trim().toLowerCase().replace(/\s+/g, '_');
      const val = metaMatch[2].trim();
      if (key === 'proyecto') name = val;
      else if (key === 'cliente') client = val;
      else if (key === 'ubicacion' || key === 'ubicación') location = val;
      else if (key === 'superficie_m2' || key === 'superficie') {
        const num = Number(val.replace(/[^\d.]/g, ''));
        if (Number.isFinite(num) && num > 0) areaSqm = Math.round(num);
      } else if (key === 'fecha_inicio' || key === 'inicio_del_proyecto') {
        if (isValidIsoDate(val)) startDate = val;
      }
    }
  }

  // Parse Markdown table rows
  const tableLines = rawLines
    .map((l) => l.trim())
    .filter((l) => l.startsWith('|') && l.endsWith('|'));

  if (tableLines.length < 3) {
    return {
      project: null,
      error:
        'No se encontró una tabla Markdown válida con columnas (Fase | Partida | Tipo | Inicio | Termino | Duracion_Dias | Avance_% | Responsable | Notas).',
    };
  }

  const splitRow = (row: string): string[] =>
    row
      .slice(1, -1)
      .split('|')
      .map((cell) => cell.trim());

  const headers = splitRow(tableLines[0]).map((h) =>
    h
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
  );

  const findCol = (...candidates: string[]) =>
    headers.findIndex((h) => candidates.some((c) => h.includes(c)));

  const colPhase = findCol('fase');
  const colTask = findCol('partida', 'tarea', 'actividad');
  const colType = findCol('tipo');
  const colStart = findCol('inicio');
  const colEnd = findCol('termino', 'fin');
  const colDuration = findCol('duracion');
  const colProgress = findCol('avance', 'progreso');
  const colAssignee = findCol('responsable', 'asignado');
  const colNotes = findCol('nota', 'observacion');

  if (colTask === -1 || colStart === -1) {
    return {
      project: null,
      error: 'La tabla Markdown debe incluir al menos las columnas "Partida" e "Inicio" (YYYY-MM-DD).',
    };
  }

  const phaseMap = new Map<string, ProjectPhase>();
  const tasks: GanttTask[] = [];

  for (let i = 1; i < tableLines.length; i++) {
    const line = tableLines[i];
    // Skip separator row like | --- | --- |
    if (/^\|[\s:-]+(\|[\s:-]+)+\|$/.test(line)) continue;

    const cells = splitRow(line);
    const taskName = (cells[colTask] ?? '').trim();
    const rowStart = (cells[colStart] ?? '').trim();
    if (!taskName || !isValidIsoDate(rowStart)) continue;

    const phaseName =
      colPhase !== -1 && cells[colPhase] ? cells[colPhase].trim() : '01. General';
    let phase = phaseMap.get(phaseName);
    if (!phase) {
      phase = {
        id: `${options.projectId}_ph_${phaseMap.size + 1}`,
        name: phaseName,
        order: phaseMap.size,
        collapsed: false,
      };
      phaseMap.set(phaseName, phase);
    }

    const typeRaw = colType !== -1 ? (cells[colType] ?? '').toLowerCase() : '';
    const isMilestone = typeRaw.includes('hito');

    let durationDays = 1;
    if (!isMilestone) {
      const durNum =
        colDuration !== -1 ? Number((cells[colDuration] ?? '').replace(/[^\d]/g, '')) : NaN;
      const rowEnd = colEnd !== -1 ? (cells[colEnd] ?? '').trim() : '';
      if (Number.isFinite(durNum) && durNum >= 1) {
        durationDays = Math.round(durNum);
      } else if (isValidIsoDate(rowEnd) && rowEnd >= rowStart) {
        durationDays = Math.max(1, diffDays(rowStart, rowEnd) + 1);
      }
    }

    const progNum =
      colProgress !== -1 ? Number((cells[colProgress] ?? '').replace(/[^\d.-]/g, '')) : 0;
    const progress = clampProgress(progNum);
    const assignee =
      colAssignee !== -1 && cells[colAssignee] ? cells[colAssignee].trim() : 'Project Manager';
    const notes = colNotes !== -1 && cells[colNotes] ? cells[colNotes].trim() : '';

    tasks.push({
      id: `${options.projectId}_tk_${tasks.length + 1}`,
      name: taskName,
      phaseId: phase.id,
      startDate: rowStart,
      durationDays,
      progress,
      isMilestone,
      assignee,
      notes: notes || undefined,
      order: tasks.length,
    });
  }

  if (tasks.length === 0) {
    return {
      project: null,
      error:
        'No se pudieron leer partidas válidas. Verifica que la columna "Inicio" use formato YYYY-MM-DD.',
    };
  }

  const earliestStart = tasks.reduce(
    (min, t) => (t.startDate < min ? t.startDate : min),
    tasks[0].startDate
  );

  return {
    project: {
      id: options.projectId,
      name: name || 'Proyecto Importado',
      client,
      location,
      areaSqm,
      startDate: startDate || earliestStart,
      createdAt: options.nowIso,
      updatedAt: options.nowIso,
      phases: Array.from(phaseMap.values()),
      tasks,
    },
  };
}

export function removePhaseAndTasks(
  project: FitoutProject,
  phaseId: string
): FitoutProject {
  const remainingPhases = project.phases
    .filter((ph) => ph.id !== phaseId)
    .map((ph, idx) => ({ ...ph, order: idx }));
  const remainingTasks = project.tasks
    .filter((t) => t.phaseId !== phaseId)
    .map((t, idx) => ({ ...t, order: idx }));

  return {
    ...project,
    phases: remainingPhases,
    tasks: remainingTasks,
  };
}

/**
 * Shifts the entire project start date to `newStartDate` and automatically
 * moves all tasks and milestones by the exact day delta while preserving durations.
 */
export function shiftProjectStartDate(
  project: FitoutProject,
  newStartDate: string
): FitoutProject {
  if (!isValidIsoDate(newStartDate) || newStartDate === project.startDate) {
    return project;
  }

  const deltaDays = diffDays(project.startDate, newStartDate);
  if (deltaDays === 0) {
    return project;
  }

  return {
    ...project,
    startDate: newStartDate,
    tasks: project.tasks.map((task) => ({
      ...task,
      startDate: addDays(task.startDate, deltaDays),
    })),
  };
}

/**
 * Computes the horizontal scrollLeft offset inside the split Gantt container
 * so that `targetIso` appears near the left edge of the timeline pane (just
 * to the right of the sticky task table), clamped to >= 0.
 */
export function computeScrollLeftForDate(
  timelineStartIso: string,
  targetIso: string,
  dayWidth: number,
  leadingPaddingPx = 48
): number {
  const daysFromStart = diffDays(timelineStartIso, targetIso);
  return Math.max(0, daysFromStart * dayWidth - leadingPaddingPx);
}

/**
 * Safely applies AI-proposed schedule updates, additions, and deletions to a FitoutProject.
 */
export function applyAiGanttChanges(
  project: FitoutProject,
  changes: AiGanttChange[],
  idPrefix = 'tk-ai'
): {
  project: FitoutProject;
  appliedCount: number;
  firstAffectedTaskId?: string;
  firstAffectedStartDate?: string;
} {
  if (!Array.isArray(changes) || changes.length === 0) {
    return { project, appliedCount: 0 };
  }

  const validPhaseIds = new Set(project.phases.map((ph) => ph.id));
  const fallbackPhaseId = project.phases[0]?.id;
  let nextTasks = project.tasks.map((t) => ({ ...t }));
  let appliedCount = 0;
  let firstAffectedTaskId: string | undefined;
  let firstAffectedStartDate: string | undefined;

  changes.forEach((change, index) => {
    if (change.action === 'update' && change.taskId) {
      const targetIndex = nextTasks.findIndex((t) => t.id === change.taskId);
      if (targetIndex === -1) return;

      const existing = nextTasks[targetIndex];
      const nextIsMilestone =
        typeof change.isMilestone === 'boolean' ? change.isMilestone : existing.isMilestone;
      const nextStartDate =
        change.startDate && isValidIsoDate(change.startDate)
          ? change.startDate
          : existing.startDate;
      const nextDuration = nextIsMilestone
        ? 1
        : typeof change.durationDays === 'number' && Number.isFinite(change.durationDays)
        ? Math.max(1, Math.min(180, Math.round(change.durationDays)))
        : existing.durationDays;
      const nextPhaseId =
        change.phaseId && validPhaseIds.has(change.phaseId) ? change.phaseId : existing.phaseId;
      const nextProgress =
        typeof change.progress === 'number' ? clampProgress(change.progress) : existing.progress;

      nextTasks[targetIndex] = {
        ...existing,
        name: change.taskName?.trim() ? change.taskName.trim() : existing.name,
        phaseId: nextPhaseId,
        startDate: nextStartDate,
        durationDays: nextDuration,
        progress: nextProgress,
        isMilestone: nextIsMilestone,
        assignee: change.assignee?.trim() ? change.assignee.trim() : existing.assignee,
        notes: typeof change.notes === 'string' ? change.notes : existing.notes,
      };
      appliedCount += 1;
      if (!firstAffectedTaskId) {
        firstAffectedTaskId = existing.id;
        firstAffectedStartDate = nextStartDate;
      }
      return;
    }

    if (change.action === 'add' && fallbackPhaseId && change.taskName?.trim()) {
      const nextIsMilestone = Boolean(change.isMilestone);
      const nextStartDate =
        change.startDate && isValidIsoDate(change.startDate)
          ? change.startDate
          : project.startDate;
      const nextDuration = nextIsMilestone
        ? 1
        : typeof change.durationDays === 'number' && Number.isFinite(change.durationDays)
        ? Math.max(1, Math.min(180, Math.round(change.durationDays)))
        : 5;
      const nextPhaseId =
        change.phaseId && validPhaseIds.has(change.phaseId) ? change.phaseId : fallbackPhaseId;
      const newId = `${idPrefix}-${Date.now()}-${index}`;

      nextTasks.push({
        id: newId,
        name: change.taskName.trim(),
        phaseId: nextPhaseId,
        startDate: nextStartDate,
        durationDays: nextDuration,
        progress: typeof change.progress === 'number' ? clampProgress(change.progress) : 0,
        isMilestone: nextIsMilestone,
        assignee: change.assignee?.trim() || 'Project Manager',
        notes: change.notes?.trim() || undefined,
        order: nextTasks.length,
      });
      appliedCount += 1;
      if (!firstAffectedTaskId) {
        firstAffectedTaskId = newId;
        firstAffectedStartDate = nextStartDate;
      }
      return;
    }

    if (change.action === 'delete' && change.taskId) {
      const before = nextTasks.length;
      nextTasks = nextTasks.filter((t) => t.id !== change.taskId);
      if (nextTasks.length < before) {
        appliedCount += 1;
      }
    }
  });

  if (appliedCount === 0) {
    return { project, appliedCount: 0 };
  }

  return {
    project: {
      ...project,
      tasks: nextTasks.map((t, idx) => ({ ...t, order: idx })),
    },
    appliedCount,
    firstAffectedTaskId,
    firstAffectedStartDate,
  };
}


