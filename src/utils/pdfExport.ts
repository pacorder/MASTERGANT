import { jsPDF } from 'jspdf';
import type { FitoutProject } from '../types/gantt';
import {
  computePhaseProgress,
  computeProjectSummary,
  computeTaskStatus,
  diffDays,
  formatFullDateEs,
  formatShortDateEs,
  getTaskEndDate,
  getTimelineBounds,
  STATUS_LABELS_ES,
} from './ganttMath';

function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'cronograma-fitout';
}

export function exportProjectToPdf(project: FitoutProject, todayIso: string): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth(); // 297mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 210mm
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;

  const summary = computeProjectSummary(project, todayIso);
  const bounds = getTimelineBounds(project, todayIso);
  const sortedPhases = [...project.phases].sort((a, b) => a.order - b.order);

  // Header band
  doc.setFillColor(15, 23, 42); // Slate 900
  doc.rect(0, 0, pageWidth, 24, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(project.name, marginX, 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  const subtitle = `${project.client}  |  ${project.location}  |  ${project.areaSqm.toLocaleString('es-CL')} m²  |  Corte: ${formatFullDateEs(todayIso)}`;
  doc.text(subtitle, marginX, 18);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text(`Avance Global: ${summary.overallProgress}%`, pageWidth - marginX, 14, {
    align: 'right',
  });

  // KPI summary row
  let y = 31;
  const kpiBoxW = (contentWidth - 9) / 4;
  const kpis = [
    { label: 'Avance Ponderado', value: `${summary.overallProgress}%` },
    { label: 'Partidas Completadas', value: `${summary.completedTasks} / ${summary.totalTasks}` },
    { label: 'Hitos Cumplidos', value: `${summary.milestonesCompleted} / ${summary.milestonesTotal}` },
    { label: 'Término Proyectado', value: formatFullDateEs(summary.projectedEndDate) },
  ];

  kpis.forEach((kpi, idx) => {
    const x = marginX + idx * (kpiBoxW + 3);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, y, kpiBoxW, 14, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label, x + 3, y + 5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(kpi.value, x + 3, y + 11.2);
  });

  y += 20;

  // Table & Mini-Gantt column layout
  const colTask = marginX;
  const colAssignee = marginX + 66;
  const colDates = marginX + 94;
  const colProgress = marginX + 122;
  const colStatus = marginX + 138;
  const colGantt = marginX + 162;
  const ganttWidth = contentWidth - 162;

  const drawTableHeader = (currY: number) => {
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.rect(marginX, currY, contentWidth, 7, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(51, 65, 85);
    doc.text('Partida / Hito', colTask + 2, currY + 4.7);
    doc.text('Responsable', colAssignee + 1, currY + 4.7);
    doc.text('Fechas', colDates + 1, currY + 4.7);
    doc.text('Avance', colProgress + 1, currY + 4.7);
    doc.text('Estado', colStatus + 1, currY + 4.7);
    doc.text(
      `Cronograma (${formatShortDateEs(bounds.timelineStart)} - ${formatShortDateEs(bounds.timelineEnd)})`,
      colGantt + 2,
      currY + 4.7
    );
    return currY + 7;
  };

  y = drawTableHeader(y);

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 14) {
      doc.addPage();
      y = 14;
      y = drawTableHeader(y);
    }
  };

  for (const phase of sortedPhases) {
    ensureSpace(8);
    const phaseProg = computePhaseProgress(project.tasks, phase.id);

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.rect(marginX, y, contentWidth, 6.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text(`${phase.name}  (${phaseProg}%)`, colTask + 2, y + 4.5);
    y += 6.5;

    const phaseTasks = project.tasks
      .filter((t) => t.phaseId === phase.id)
      .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.order - b.order);

    for (const task of phaseTasks) {
      ensureSpace(6.5);
      const endIso = getTaskEndDate(task);
      const status = computeTaskStatus(task, todayIso);
      const statusText = STATUS_LABELS_ES[status];

      doc.setDrawColor(226, 232, 240);
      doc.line(marginX, y + 6.5, marginX + contentWidth, y + 6.5);

      doc.setFont('helvetica', task.isMilestone ? 'bold' : 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(15, 23, 42);
      const truncatedName = task.name.length > 39 ? `${task.name.slice(0, 38)}…` : task.name;
      doc.text(task.isMilestone ? `◆ ${truncatedName}` : truncatedName, colTask + 2, y + 4.4);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      const truncatedAssignee =
        task.assignee.length > 16 ? `${task.assignee.slice(0, 15)}…` : task.assignee;
      doc.text(truncatedAssignee, colAssignee + 1, y + 4.4);

      const dateText = task.isMilestone
        ? formatShortDateEs(task.startDate)
        : `${formatShortDateEs(task.startDate)} - ${formatShortDateEs(endIso)}`;
      doc.text(dateText, colDates + 1, y + 4.4);
      doc.text(`${task.progress}%`, colProgress + 1, y + 4.4);

      if (status === 'completed') doc.setTextColor(21, 128, 61);
      else if (status === 'at_risk') doc.setTextColor(180, 83, 9);
      else if (status === 'delayed') doc.setTextColor(185, 28, 28);
      else doc.setTextColor(37, 99, 235);
      doc.text(statusText, colStatus + 1, y + 4.4);

      // Draw mini Gantt bar or diamond
      const startOffset = Math.max(0, diffDays(bounds.timelineStart, task.startDate));
      const barX = colGantt + 2 + (startOffset / bounds.totalDays) * (ganttWidth - 4);

      if (task.isMilestone) {
        doc.setFillColor(task.progress >= 100 ? 21 : 180, task.progress >= 100 ? 128 : 83, task.progress >= 100 ? 61 : 9);
        const cx = barX;
        const cy = y + 3.2;
        const r = 1.6;
        doc.triangle(cx, cy - r, cx + r, cy, cx, cy + r, 'F');
        doc.triangle(cx, cy - r, cx - r, cy, cx, cy + r, 'F');
      } else {
        const barW = Math.max(2, (task.durationDays / bounds.totalDays) * (ganttWidth - 4));
        doc.setFillColor(226, 232, 240);
        doc.roundedRect(barX, y + 1.7, barW, 3.1, 0.7, 0.7, 'F');

        const progW = (barW * task.progress) / 100;
        if (progW > 0) {
          if (status === 'completed') doc.setFillColor(21, 128, 61);
          else if (status === 'delayed') doc.setFillColor(185, 28, 28);
          else if (status === 'at_risk') doc.setFillColor(180, 83, 9);
          else doc.setFillColor(37, 99, 235);
          doc.roundedRect(barX, y + 1.7, Math.max(1, progW), 3.1, 0.7, 0.7, 'F');
        }
      }

      // Today vertical reference line
      const todayOffset = diffDays(bounds.timelineStart, todayIso);
      if (todayOffset >= 0 && todayOffset <= bounds.totalDays) {
        const todayX = colGantt + 2 + (todayOffset / bounds.totalDays) * (ganttWidth - 4);
        doc.setDrawColor(220, 38, 38);
        doc.setLineWidth(0.25);
        doc.line(todayX, y, todayX, y + 6.5);
        doc.setLineWidth(0.2);
      }

      y += 6.5;
    }
  }

  // Footer page count
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `CronoFit · Reporte Fit-Out — Página ${i} de ${totalPages}`,
      marginX,
      pageHeight - 6
    );
  }

  doc.save(`${slugify(project.name)}_reporte_gantt.pdf`);
}
