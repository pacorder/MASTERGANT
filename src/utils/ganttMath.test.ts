import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  applyAiGanttChanges,
  buildMonthSpans,
  buildYearSpans,
  computeDraggedDates,
  computePhaseProgress,
  computeProjectSummary,
  computeResizedTask,
  computeScrollLeftForDate,
  computeTaskStatus,
  extractTemplateFromProject,
  generateMarkdownBackup,
  generateMarkdownReport,
  getTaskEndDate,
  instantiateTemplate,
  parseMarkdownBackup,
  removePhaseAndTasks,
  shiftProjectStartDate,
} from './ganttMath';
import { createInitialProjects, PREDEFINED_TEMPLATES } from '../data/predefinedTemplates';
import type { FitoutProject, ProgramTemplate } from '../types/gantt';

test('date arithmetic and end date calculations work accurately', () => {
  assert.equal(addDays('2026-11-01', 10), '2026-11-11');
  assert.equal(
    getTaskEndDate({ startDate: '2026-11-01', durationDays: 5, isMilestone: false }),
    '2026-11-05'
  );
  assert.equal(
    getTaskEndDate({ startDate: '2026-11-10', durationDays: 1, isMilestone: true }),
    '2026-11-10'
  );
});

test('computeTaskStatus detects completed, delayed, at_risk, on_track, and pending', () => {
  const base = {
    id: 't1',
    name: 'Tabiquería',
    phaseId: 'p1',
    startDate: '2026-11-01',
    durationDays: 10,
    isMilestone: false,
    assignee: 'J. Pérez',
    order: 0,
  };

  assert.equal(computeTaskStatus({ ...base, progress: 100 }, '2026-11-20'), 'completed');
  assert.equal(computeTaskStatus({ ...base, progress: 60 }, '2026-11-15'), 'delayed');
  assert.equal(computeTaskStatus({ ...base, progress: 0 }, '2026-10-25'), 'pending');
  assert.equal(computeTaskStatus({ ...base, progress: 50 }, '2026-11-05'), 'on_track');
  assert.equal(computeTaskStatus({ ...base, progress: 35 }, '2026-11-05'), 'at_risk');
});

test('drag and resize clamp duration >= 1 and shift dates accurately', () => {
  assert.equal(computeDraggedDates('2026-11-10', 4), '2026-11-14');
  assert.equal(computeDraggedDates('2026-11-10', -3), '2026-11-07');

  const resizedRight = computeResizedTask('2026-11-10', 5, 'right', -10);
  assert.deepEqual(resizedRight, { startDate: '2026-11-10', durationDays: 1 });

  const resizedLeft = computeResizedTask('2026-11-10', 5, 'left', 2);
  assert.deepEqual(resizedLeft, { startDate: '2026-11-12', durationDays: 3 });

  const resizedLeftClamped = computeResizedTask('2026-11-10', 5, 'left', 10);
  assert.deepEqual(resizedLeftClamped, { startDate: '2026-11-14', durationDays: 1 });
});

test('weighted phase progress and project summary calculate rollups accurately', () => {
  const project: FitoutProject = {
    id: 'p1',
    name: 'Oficina Demo',
    client: 'Acme',
    location: 'Santiago',
    areaSqm: 500,
    startDate: '2026-11-01',
    createdAt: '2026-11-01',
    updatedAt: '2026-11-01',
    phases: [
      { id: 'ph1', name: 'Obra Gruesa', order: 0 },
      { id: 'ph2', name: 'Entrega', order: 1 },
    ],
    tasks: [
      {
        id: 't1',
        name: 'Demolición',
        phaseId: 'ph1',
        startDate: '2026-11-01',
        durationDays: 10,
        progress: 100,
        isMilestone: false,
        assignee: 'Equipo A',
        order: 0,
      },
      {
        id: 't2',
        name: 'Clima',
        phaseId: 'ph1',
        startDate: '2026-11-11',
        durationDays: 10,
        progress: 50,
        isMilestone: false,
        assignee: 'Equipo B',
        order: 1,
      },
      {
        id: 'm1',
        name: 'Handover',
        phaseId: 'ph2',
        startDate: '2026-11-25',
        durationDays: 1,
        progress: 0,
        isMilestone: true,
        assignee: 'PM',
        order: 2,
      },
    ],
  };

  assert.equal(computePhaseProgress(project.tasks, 'ph1'), 75);
  const summary = computeProjectSummary(project, '2026-11-15');
  assert.equal(summary.totalTasks, 3);
  assert.equal(summary.completedTasks, 1);
  assert.equal(summary.milestonesTotal, 1);
  assert.equal(summary.milestonesCompleted, 0);
  assert.equal(summary.projectedEndDate, '2026-11-25');
  assert.equal(summary.nextMilestone?.id, 'm1');
});

test('template instantiation, extraction, and Markdown export work end-to-end', () => {
  const tpl: ProgramTemplate = {
    id: 'tpl-1',
    name: 'Fit-Out Express',
    category: 'Oficinas',
    description: 'Programa rápido',
    estimatedWeeks: 3,
    isPredefined: true,
    phases: ['Diseño', 'Ejecución'],
    tasks: [
      {
        name: 'Layout aprobado',
        phaseIndex: 0,
        startDayOffset: 2,
        durationDays: 1,
        isMilestone: true,
        assignee: 'Arquitecto',
      },
      {
        name: 'Instalaciones',
        phaseIndex: 1,
        startDayOffset: 3,
        durationDays: 7,
        isMilestone: false,
        assignee: 'MEP',
      },
    ],
  };

  const proj = instantiateTemplate(tpl, {
    projectId: 'proj-99',
    name: 'Piso 8 Sur',
    client: 'Inversiones Sur',
    location: 'Las Condes',
    areaSqm: 420,
    startDate: '2026-12-01',
    nowIso: '2026-11-27',
  });

  assert.equal(proj.phases.length, 2);
  assert.equal(proj.tasks[0].startDate, '2026-12-03');
  assert.equal(proj.tasks[0].isMilestone, true);
  assert.equal(proj.tasks[1].startDate, '2026-12-04');
  assert.equal(proj.tasks[1].durationDays, 7);

  const extracted = extractTemplateFromProject(proj, {
    id: 'tpl-custom',
    name: 'Mi Plantilla',
    category: 'Personalizada',
    description: 'Extraída',
  });
  assert.equal(extracted.isPredefined, false);
  assert.equal(extracted.tasks[1].startDayOffset, 3);
  assert.equal(extracted.tasks[1].durationDays, 7);

  const md = generateMarkdownReport(proj, '2026-12-02');
  assert.match(md, /# Reporte de Estado Fit-Out: Piso 8 Sur/);
  assert.match(md, /## Hitos Clave del Programa/);
  assert.match(md, /Layout aprobado/);
  assert.match(md, /Instalaciones/);
});

test('Markdown backup export and import perform lossless round-trip and reject invalid input', () => {
  const [officeProj] = createInitialProjects('2026-11-27');
  const backupMd = generateMarkdownBackup(officeProj);

  assert.match(backupMd, /\| Fase \| Partida \| Tipo \| Inicio \| Termino \| Duracion_Dias \| Avance_% \| Responsable \| Notas \|/);
  assert.match(backupMd, /Electrical: Instalaciones y conexiones eléctricas/);

  const parsed = parseMarkdownBackup(backupMd, {
    projectId: 'proj-restored',
    nowIso: '2026-11-27',
  });

  assert.equal(parsed.error, undefined);
  assert.ok(parsed.project);
  assert.equal(parsed.project.name, officeProj.name);
  assert.equal(parsed.project.client, officeProj.client);
  assert.equal(parsed.project.areaSqm, officeProj.areaSqm);
  assert.equal(parsed.project.phases.length, officeProj.phases.length);
  assert.equal(parsed.project.tasks.length, officeProj.tasks.length);

  const restoredElectrical = parsed.project.tasks.find((t) => t.name.includes('Electrical:'));
  assert.ok(restoredElectrical);
  assert.equal(restoredElectrical.progress, 80);

  const restoredMilestone = parsed.project.tasks.find((t) => t.name.includes('Tapado MEP'));
  assert.ok(restoredMilestone);
  assert.equal(restoredMilestone.isMilestone, true);

  const invalid = parseMarkdownBackup('texto sin tabla', {
    projectId: 'proj-bad',
    nowIso: '2026-11-27',
  });
  assert.equal(invalid.project, null);
  assert.ok(invalid.error);
});

test('predefined corporate template and initial project include all 15 required Fit-Out activities', () => {
  const requiredKeywords = [
    'Electrical',
    'HVAC',
    'Sanitary',
    'Fire Detection',
    'Fire Extinction',
    'Lighting',
    'BMS',
    'Audio-Video',
    'Security',
    'Signage & Way Finding',
    'Piso Técnico',
    'Loose Furniture',
    'Seating',
    'Ancillary Furnitures',
    'Phone Booths',
  ];

  const corpTemplate = PREDEFINED_TEMPLATES.find((t) => t.id === 'tpl-corporate-office');
  assert.ok(corpTemplate);
  const templateNames = corpTemplate.tasks.map((t) => t.name).join('\n');

  const [initialProj] = createInitialProjects('2026-11-27');
  const projectNames = initialProj.tasks.map((t) => t.name).join('\n');

  for (const kw of requiredKeywords) {
    assert.ok(templateNames.includes(kw), `Corporate template missing: ${kw}`);
    assert.ok(projectNames.includes(kw), `Initial project missing: ${kw}`);
  }
});

test('removePhaseAndTasks removes the entire phase and all its tasks', () => {
  const [officeProj] = createInitialProjects('2026-11-27');
  const furniturePhase = officeProj.phases.find((p) => p.name.includes('Mobiliario'));
  assert.ok(furniturePhase);
  const tasksInPhase = officeProj.tasks.filter((t) => t.phaseId === furniturePhase.id).length;
  assert.ok(tasksInPhase > 0);

  const updated = removePhaseAndTasks(officeProj, furniturePhase.id);
  assert.equal(updated.phases.length, officeProj.phases.length - 1);
  assert.equal(updated.tasks.length, officeProj.tasks.length - tasksInPhase);
  assert.equal(
    updated.tasks.some((t) => t.phaseId === furniturePhase.id),
    false
  );
});

test('shiftProjectStartDate shifts project startDate and all tasks & milestones uniformly', () => {
  const [officeProj] = createInitialProjects('2026-11-27');
  const origStart = officeProj.startDate; // 2026-11-05
  const targetForward = addDays(origStart, 14); // +14 days

  const shiftedForward = shiftProjectStartDate(officeProj, targetForward);
  assert.equal(shiftedForward.startDate, targetForward);
  assert.equal(shiftedForward.tasks.length, officeProj.tasks.length);
  for (let i = 0; i < officeProj.tasks.length; i++) {
    assert.equal(
      shiftedForward.tasks[i].startDate,
      addDays(officeProj.tasks[i].startDate, 14)
    );
    assert.equal(shiftedForward.tasks[i].durationDays, officeProj.tasks[i].durationDays);
    assert.equal(shiftedForward.tasks[i].progress, officeProj.tasks[i].progress);
    assert.equal(shiftedForward.tasks[i].isMilestone, officeProj.tasks[i].isMilestone);
  }

  // Shift backward
  const targetBackward = addDays(targetForward, -7);
  const shiftedBack = shiftProjectStartDate(shiftedForward, targetBackward);
  assert.equal(shiftedBack.startDate, targetBackward);
  assert.equal(shiftedBack.tasks[0].startDate, addDays(officeProj.tasks[0].startDate, 7));

  // Same date or invalid date returns original project unchanged
  assert.equal(shiftProjectStartDate(officeProj, origStart), officeProj);
  assert.equal(shiftProjectStartDate(officeProj, 'not-a-date'), officeProj);
});

test('computeScrollLeftForDate positions target date accurately and clamps to zero', () => {
  // 20 days after timelineStart at 34px/day = 680px, minus 48px leading padding = 632px
  assert.equal(computeScrollLeftForDate('2026-11-02', '2026-11-22', 34, 48), 632);
  // Same date at 18px/day = 360px - 48px = 312px
  assert.equal(computeScrollLeftForDate('2026-11-02', '2026-11-22', 18, 48), 312);
  // Target at or near timelineStart clamps cleanly to 0
  assert.equal(computeScrollLeftForDate('2026-11-02', '2026-11-02', 34, 48), 0);
  assert.equal(computeScrollLeftForDate('2026-11-02', '2026-10-30', 34, 48), 0);
});

test('buildMonthSpans and buildYearSpans group timeline days across months and years accurately', () => {
  // 2026-11-25 through 2027-01-05 = 6 days in Nov + 31 in Dec + 5 in Jan = 42 days
  const months = buildMonthSpans('2026-11-25', 42);
  assert.equal(months.length, 3);
  assert.deepEqual(
    months.map((m) => ({ key: m.key, label: m.label, dayCount: m.dayCount })),
    [
      { key: '2026-11', label: 'Noviembre 2026', dayCount: 6 },
      { key: '2026-12', label: 'Diciembre 2026', dayCount: 31 },
      { key: '2027-01', label: 'Enero 2027', dayCount: 5 },
    ]
  );

  const years = buildYearSpans('2026-11-25', 42);
  assert.deepEqual(years, [
    { label: '2026', startIndex: 0, dayCount: 37 },
    { label: '2027', startIndex: 37, dayCount: 5 },
  ]);
});


test('applyAiGanttChanges applies updates, additions, deletions and ignores invalid entries', () => {
  const [officeProj] = createInitialProjects('2026-11-27');
  const lightingTask = officeProj.tasks.find((t) => t.name.includes('Lighting'));
  const ancillaryTask = officeProj.tasks.find((t) => t.name.includes('Ancillary'));
  assert.ok(lightingTask);
  assert.ok(ancillaryTask);

  const result = applyAiGanttChanges(
    officeProj,
    [
      {
        action: 'update',
        taskId: lightingTask.id,
        taskName: lightingTask.name,
        startDate: '2026-12-01',
        durationDays: 6,
        reason: 'Solapamiento seguro con cierre MEP',
      },
      {
        action: 'add',
        taskName: 'Hito: Pre-entrega técnica MEP',
        phaseId: lightingTask.phaseId,
        startDate: '2026-12-06',
        durationDays: 1,
        isMilestone: true,
        assignee: 'ITO',
        reason: 'Control intermedio de calidad',
      },
      {
        action: 'delete',
        taskId: ancillaryTask.id,
        taskName: ancillaryTask.name,
        reason: 'Consolidar en mobiliario suelto',
      },
      {
        action: 'update',
        taskId: 'non-existent-id',
        taskName: 'Inexistente',
        startDate: 'invalid-date',
        reason: 'Debe ignorarse sin fallar',
      },
    ],
    'tk-test-ai'
  );

  assert.equal(result.appliedCount, 3);
  assert.equal(result.firstAffectedTaskId, lightingTask.id);
  assert.equal(result.firstAffectedStartDate, '2026-12-01');

  const updatedLighting = result.project.tasks.find((t) => t.id === lightingTask.id);
  assert.ok(updatedLighting);
  assert.equal(updatedLighting.startDate, '2026-12-01');
  assert.equal(updatedLighting.durationDays, 6);

  const addedMilestone = result.project.tasks.find((t) =>
    t.name.includes('Pre-entrega técnica MEP')
  );
  assert.ok(addedMilestone);
  assert.equal(addedMilestone.isMilestone, true);
  assert.equal(addedMilestone.durationDays, 1);

  assert.equal(
    result.project.tasks.some((t) => t.id === ancillaryTask.id),
    false
  );
});


