/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { AiAssistantDrawer } from './components/AiAssistantDrawer';
import { ExportModal } from './components/ExportModal';
import { GanttWorkspace, type FocusScrollRequest } from './components/GanttWorkspace';
import { ImportBackupModal } from './components/ImportBackupModal';
import { KpiStrip } from './components/KpiStrip';
import { NewProjectModal } from './components/NewProjectModal';
import { NewTaskModal } from './components/NewTaskModal';
import { Sidebar, type AppSection } from './components/Sidebar';
import { TaskInspectorModal } from './components/TaskInspectorModal';
import { TemplateEditorModal } from './components/TemplateEditorModal';
import { TemplatesView } from './components/TemplatesView';
import { TopHeader } from './components/TopHeader';
import { PREDEFINED_TEMPLATES } from './data/predefinedTemplates';
import type {
  AiChatMessage,
  AiGanttChange,
  FitoutProject,
  GanttTask,
  ProgramTemplate,
} from './types/gantt';
import { RotateCcw } from 'lucide-react';
import {
  applyAiGanttChanges,
  computeProjectSummary,
  diffDays,
  extractTemplateFromProject,
  formatFullDateEs,
  instantiateTemplate,
  removePhaseAndTasks,
  shiftProjectStartDate,
} from './utils/ganttMath';
import {
  getAllTemplates,
  getTodayIso,
  loadActiveProjectId,
  loadCustomTemplates,
  loadProjects,
  saveActiveProjectId,
  saveCustomTemplates,
  saveProjects,
} from './utils/storage';

export default function App() {
  const todayIso = useMemo(() => getTodayIso(), []);
  const [projects, setProjects] = useState<FitoutProject[]>(() => loadProjects(todayIso));
  const [customTemplates, setCustomTemplates] = useState<ProgramTemplate[]>(() =>
    loadCustomTemplates()
  );
  const [activeProjectId, setActiveProjectId] = useState<string>(() =>
    loadActiveProjectId(loadProjects(todayIso))
  );
  const [activeSection, setActiveSection] = useState<AppSection>('gantt');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('cronofit_theme_v1') === 'dark';
    } catch {
      return false;
    }
  });

  // Modals & Drawers
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [focusScrollRequest, setFocusScrollRequest] = useState<FocusScrollRequest | null>(null);
  const [newTaskState, setNewTaskState] = useState<{
    phaseId?: string;
    isMilestone?: boolean;
    startDate?: string;
  } | null>(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [newProjectModal, setNewProjectModal] = useState<{
    defaultTemplateId?: string;
  } | null>(null);
  const [templateEditor, setTemplateEditor] = useState<{
    template?: ProgramTemplate | null;
  } | null>(null);
  const [aiChatOpen, setAiChatOpen] = useState(false);
  const [aiMessagesByProject, setAiMessagesByProject] = useState<
    Record<string, AiChatMessage[]>
  >({});
  const [undoToast, setUndoToast] = useState<{
    label: string;
    projectSnapshot: FitoutProject;
  } | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('cronofit_theme_v1', isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage quota errors
    }
  }, [isDark]);

  useEffect(() => {
    if (!isFullscreen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'Escape' &&
        !selectedTaskId &&
        !newTaskState &&
        !showExportModal &&
        !showImportModal &&
        !newProjectModal &&
        !templateEditor &&
        !aiChatOpen
      ) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isFullscreen,
    selectedTaskId,
    newTaskState,
    showExportModal,
    showImportModal,
    newProjectModal,
    templateEditor,
    aiChatOpen,
  ]);

  useEffect(() => {
    saveProjects(projects);
  }, [projects]);

  useEffect(() => {
    saveCustomTemplates(customTemplates);
  }, [customTemplates]);

  useEffect(() => {
    if (activeProjectId) {
      saveActiveProjectId(activeProjectId);
    }
  }, [activeProjectId]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? null,
    [projects, activeProjectId]
  );

  const allTemplates = useMemo(
    () => getAllTemplates(customTemplates),
    [customTemplates]
  );

  const summary = useMemo(
    () => (activeProject ? computeProjectSummary(activeProject, todayIso) : null),
    [activeProject, todayIso]
  );

  const selectedTask = useMemo(
    () => activeProject?.tasks.find((t) => t.id === selectedTaskId) ?? null,
    [activeProject, selectedTaskId]
  );

  const updateActiveProject = (updater: (proj: FitoutProject) => FitoutProject) => {
    if (!activeProject) return;
    setProjects((prev) =>
      prev.map((p) =>
        p.id === activeProject.id
          ? { ...updater(p), updatedAt: todayIso }
          : p
      )
    );
  };

  const triggerScrollToDate = (isoDate: string, taskId?: string) => {
    setFocusScrollRequest({
      isoDate,
      taskId,
      nonce: Date.now() + Math.random(),
    });
  };

  const handleSelectTask = (taskId: string) => {
    setSelectedTaskId(taskId);
    const task = activeProject?.tasks.find((t) => t.id === taskId);
    if (task) {
      triggerScrollToDate(task.startDate, task.id);
    }
  };

  const handleUpdateTask = (taskId: string, patch: Partial<GanttTask>) => {
    updateActiveProject((proj) => ({
      ...proj,
      tasks: proj.tasks.map((t) => (t.id === taskId ? { ...t, ...patch } : t)),
    }));
    if (patch.startDate && selectedTaskId === taskId) {
      triggerScrollToDate(patch.startDate, taskId);
    }
  };

  const handleDeleteTask = (taskId: string) => {
    if (!activeProject) return;
    const task = activeProject.tasks.find((t) => t.id === taskId);
    if (task) {
      setUndoToast({
        label: `Partida "${task.name}" eliminada`,
        projectSnapshot: activeProject,
      });
    }
    updateActiveProject((proj) => ({
      ...proj,
      tasks: proj.tasks.filter((t) => t.id !== taskId),
    }));
    if (selectedTaskId === taskId) {
      setSelectedTaskId(null);
    }
  };

  const handleDeletePhase = (phaseId: string) => {
    if (!activeProject || activeProject.phases.length <= 1) return;
    const phase = activeProject.phases.find((ph) => ph.id === phaseId);
    if (phase) {
      setUndoToast({
        label: `Fase "${phase.name}" eliminada`,
        projectSnapshot: activeProject,
      });
    }
    updateActiveProject((proj) => removePhaseAndTasks(proj, phaseId));
    if (selectedTaskId) {
      const selected = activeProject.tasks.find((t) => t.id === selectedTaskId);
      if (selected?.phaseId === phaseId) {
        setSelectedTaskId(null);
      }
    }
  };

  const handleUndoDelete = () => {
    if (!undoToast) return;
    const snap = undoToast.projectSnapshot;
    setProjects((prev) => prev.map((p) => (p.id === snap.id ? snap : p)));
    setUndoToast(null);
  };

  const handleCreateTask = (data: {
    name: string;
    phaseId: string;
    startDate: string;
    durationDays: number;
    isMilestone: boolean;
    assignee: string;
    notes: string;
  }) => {
    if (!activeProject) return;
    const newTask: GanttTask = {
      id: `tk-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: data.name,
      phaseId: data.phaseId,
      startDate: data.startDate,
      durationDays: data.isMilestone ? 1 : data.durationDays,
      progress: 0,
      isMilestone: data.isMilestone,
      assignee: data.assignee,
      notes: data.notes || undefined,
      order: activeProject.tasks.length,
    };

    updateActiveProject((proj) => ({
      ...proj,
      tasks: [...proj.tasks, newTask],
    }));
  };

  const handleDropNewMilestone = (phaseId: string, startDate: string) => {
    if (!activeProject) return;
    const id = `tk-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const newMilestone: GanttTask = {
      id,
      name: 'Hito: Nuevo hito clave',
      phaseId,
      startDate,
      durationDays: 1,
      progress: 0,
      isMilestone: true,
      assignee: 'Project Manager',
      order: activeProject.tasks.length,
    };

    updateActiveProject((proj) => ({
      ...proj,
      tasks: [...proj.tasks, newMilestone],
    }));
    setSelectedTaskId(id);
  };

  const handleTogglePhaseCollapse = (phaseId: string) => {
    updateActiveProject((proj) => ({
      ...proj,
      phases: proj.phases.map((ph) =>
        ph.id === phaseId ? { ...ph, collapsed: !ph.collapsed } : ph
      ),
    }));
  };

  const handleMoveTaskToPhase = (taskId: string, targetPhaseId: string) => {
    handleUpdateTask(taskId, { phaseId: targetPhaseId });
  };

  const handleShiftProjectStartDate = (newStartDate: string) => {
    if (!activeProject || newStartDate === activeProject.startDate) return;
    const deltaDays = diffDays(activeProject.startDate, newStartDate);
    if (deltaDays === 0) return;
    const signed = deltaDays > 0 ? `+${deltaDays}` : `${deltaDays}`;
    setUndoToast({
      label: `Inicio ajustado a ${formatFullDateEs(newStartDate)} (${signed} días)`,
      projectSnapshot: activeProject,
    });
    updateActiveProject((proj) => shiftProjectStartDate(proj, newStartDate));
    triggerScrollToDate(newStartDate);
  };

  const handleApplyAiChanges = (messageId: string, changes: AiGanttChange[]) => {
    if (!activeProject) return;
    const { project: optimizedProject, appliedCount, firstAffectedTaskId, firstAffectedStartDate } =
      applyAiGanttChanges(activeProject, changes);

    if (appliedCount === 0) return;

    setUndoToast({
      label: `Optimización IA aplicada (${appliedCount} ${appliedCount === 1 ? 'cambio' : 'cambios'})`,
      projectSnapshot: activeProject,
    });
    updateActiveProject(() => optimizedProject);
    setAiMessagesByProject((prev) => ({
      ...prev,
      [activeProject.id]: (prev[activeProject.id] ?? []).map((m) =>
        m.id === messageId ? { ...m, applied: true } : m
      ),
    }));

    if (firstAffectedStartDate) {
      triggerScrollToDate(firstAffectedStartDate, firstAffectedTaskId);
    }
  };

  const handleCreateProject = (data: {
    template: ProgramTemplate;
    name: string;
    client: string;
    location: string;
    areaSqm: number;
    startDate: string;
  }) => {
    const newProj = instantiateTemplate(data.template, {
      projectId: `proj-${Date.now()}`,
      name: data.name,
      client: data.client,
      location: data.location,
      areaSqm: data.areaSqm,
      startDate: data.startDate,
      nowIso: todayIso,
    });
    setProjects((prev) => [newProj, ...prev]);
    setActiveProjectId(newProj.id);
    setActiveSection('gantt');
  };

  const handleDeleteProject = (projectId: string) => {
    setProjects((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((p) => p.id !== projectId);
      if (activeProjectId === projectId && next[0]) {
        setActiveProjectId(next[0].id);
      }
      return next;
    });
  };

  const handleSaveTemplate = (tpl: ProgramTemplate) => {
    setCustomTemplates((prev) => {
      const exists = prev.some((t) => t.id === tpl.id);
      if (exists) {
        return prev.map((t) => (t.id === tpl.id ? tpl : t));
      }
      return [tpl, ...prev];
    });
    setTemplateEditor(null);
  };

  const handleDeleteTemplate = (templateId: string) => {
    setCustomTemplates((prev) => prev.filter((t) => t.id !== templateId));
  };

  const handleSaveCurrentProjectAsTemplate = () => {
    if (!activeProject) return;
    const extracted = extractTemplateFromProject(activeProject, {
      id: `tpl-custom-${Date.now()}`,
      name: `${activeProject.name} (Plantilla)`,
      category: 'Personalizada',
      description: `Plantilla generada desde ${activeProject.name} (${activeProject.areaSqm} m²).`,
    });
    setTemplateEditor({ template: extracted });
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {!isFullscreen && (
        <Sidebar
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          projects={projects}
          activeProjectId={activeProject?.id ?? ''}
          onSelectProject={setActiveProjectId}
          onOpenNewProject={() => setNewProjectModal({})}
          onOpenImportBackup={() => setShowImportModal(true)}
          onDeleteProject={handleDeleteProject}
          todayIso={todayIso}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />
      )}

      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <TopHeader
          activeSection={activeSection}
          project={activeProject}
          onOpenExport={() => setShowExportModal(true)}
          onSaveAsTemplate={handleSaveCurrentProjectAsTemplate}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenImportProject={() => setShowImportModal(true)}
          onOpenAiAssistant={() => setAiChatOpen(true)}
          isFullscreen={isFullscreen}
          onToggleFullscreen={() => setIsFullscreen((prev) => !prev)}
          isDark={isDark}
          onToggleDark={() => setIsDark((prev) => !prev)}
        />

        {activeSection === 'gantt' && activeProject && summary ? (
          <>
            <KpiStrip summary={summary} />
            <GanttWorkspace
              project={activeProject}
              todayIso={todayIso}
              selectedTaskId={selectedTaskId}
              focusScrollRequest={focusScrollRequest}
              onUpdateTask={handleUpdateTask}
              onDeleteTask={handleDeleteTask}
              onDeletePhase={handleDeletePhase}
              onSelectTask={handleSelectTask}
              onOpenNewTask={(phaseId, isMilestone, startDate) =>
                setNewTaskState({ phaseId, isMilestone, startDate })
              }
              onDropNewMilestone={handleDropNewMilestone}
              onTogglePhaseCollapse={handleTogglePhaseCollapse}
              onMoveTaskToPhase={handleMoveTaskToPhase}
              onShiftProjectStartDate={handleShiftProjectStartDate}
            />
          </>
        ) : (
          <TemplatesView
            predefinedTemplates={PREDEFINED_TEMPLATES}
            customTemplates={customTemplates}
            activeProjectName={activeProject?.name ?? null}
            onUseTemplate={(tpl) => setNewProjectModal({ defaultTemplateId: tpl.id })}
            onDuplicateTemplate={(tpl) =>
              setTemplateEditor({
                template: {
                  ...tpl,
                  id: `tpl-custom-${Date.now()}`,
                  name: `${tpl.name} (Copia)`,
                  isPredefined: false,
                },
              })
            }
            onEditTemplate={(tpl) => setTemplateEditor({ template: tpl })}
            onDeleteTemplate={handleDeleteTemplate}
            onCreateBlankTemplate={() => setTemplateEditor({ template: null })}
            onSaveCurrentProjectAsTemplate={handleSaveCurrentProjectAsTemplate}
            onOpenImportProject={() => setShowImportModal(true)}
          />
        )}
      </div>

      {/* Task / Milestone Inspector Drawer */}
      {selectedTask && activeProject && (
        <TaskInspectorModal
          task={selectedTask}
          phases={activeProject.phases}
          todayIso={todayIso}
          onUpdate={handleUpdateTask}
          onDelete={handleDeleteTask}
          onJumpToDate={(isoDate) => {
            triggerScrollToDate(isoDate, selectedTask.id);
            setSelectedTaskId(null);
          }}
          onClose={() => setSelectedTaskId(null)}
        />
      )}

      {/* New Task Modal */}
      {newTaskState && activeProject && (
        <NewTaskModal
          phases={activeProject.phases}
          defaultPhaseId={newTaskState.phaseId}
          defaultIsMilestone={newTaskState.isMilestone}
          defaultStartDate={newTaskState.startDate || activeProject.startDate}
          onCreate={handleCreateTask}
          onClose={() => setNewTaskState(null)}
        />
      )}

      {/* Export Markdown / PDF Modal */}
      {showExportModal && activeProject && (
        <ExportModal
          project={activeProject}
          todayIso={todayIso}
          onClose={() => setShowExportModal(false)}
        />
      )}

      {/* New Project Modal */}
      {newProjectModal && (
        <NewProjectModal
          templates={allTemplates}
          defaultTemplateId={newProjectModal.defaultTemplateId}
          todayIso={todayIso}
          onCreate={handleCreateProject}
          onClose={() => setNewProjectModal(null)}
        />
      )}

      {/* Import Markdown Backup Modal */}
      {showImportModal && (
        <ImportBackupModal
          todayIso={todayIso}
          onImport={(importedProject) => {
            setProjects((prev) => [importedProject, ...prev]);
            setActiveProjectId(importedProject.id);
            setActiveSection('gantt');
          }}
          onClose={() => setShowImportModal(false)}
        />
      )}

      {/* Custom Template Editor Modal */}
      {templateEditor && (
        <TemplateEditorModal
          initialTemplate={templateEditor.template}
          onSave={handleSaveTemplate}
          onClose={() => setTemplateEditor(null)}
        />
      )}

      {/* AI Gantt Assistant Drawer */}
      {aiChatOpen && activeProject && (
        <AiAssistantDrawer
          project={activeProject}
          todayIso={todayIso}
          messages={aiMessagesByProject[activeProject.id] ?? []}
          onAddMessage={(msg) =>
            setAiMessagesByProject((prev) => ({
              ...prev,
              [activeProject.id]: [...(prev[activeProject.id] ?? []), msg],
            }))
          }
          onApplyChanges={handleApplyAiChanges}
          onClearChat={() =>
            setAiMessagesByProject((prev) => ({
              ...prev,
              [activeProject.id]: [],
            }))
          }
          onClose={() => setAiChatOpen(false)}
        />
      )}

      {/* Undo Deletion Toast */}
      {undoToast && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-40 bg-slate-900 dark:bg-slate-800 border border-transparent dark:border-slate-700 text-white px-4 py-2.5 rounded-md shadow-lg flex items-center gap-3 text-xs"
        >
          <span className="max-w-xs truncate">{undoToast.label}</span>
          <button
            type="button"
            onClick={handleUndoDelete}
            className="inline-flex items-center gap-1 font-semibold text-blue-300 hover:text-blue-200 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Deshacer</span>
          </button>
          <button
            type="button"
            onClick={() => setUndoToast(null)}
            aria-label="Descartar aviso"
            className="text-slate-400 hover:text-white ml-1"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}
