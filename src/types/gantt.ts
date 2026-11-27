export type TaskStatus = 'completed' | 'on_track' | 'at_risk' | 'delayed' | 'pending';

export interface GanttTask {
  id: string;
  name: string;
  phaseId: string;
  startDate: string; // YYYY-MM-DD
  durationDays: number; // >= 1 for regular tasks, 1 for milestone display
  progress: number; // 0..100
  isMilestone: boolean;
  assignee: string;
  notes?: string;
  order: number;
}

export interface ProjectPhase {
  id: string;
  name: string;
  order: number;
  collapsed?: boolean;
}

export interface FitoutProject {
  id: string;
  name: string;
  client: string;
  location: string;
  areaSqm: number;
  startDate: string; // YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
  phases: ProjectPhase[];
  tasks: GanttTask[];
}

export interface TemplateTask {
  name: string;
  phaseIndex: number;
  startDayOffset: number;
  durationDays: number;
  isMilestone: boolean;
  assignee: string;
  notes?: string;
}

export interface ProgramTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  estimatedWeeks: number;
  isPredefined: boolean;
  phases: string[];
  tasks: TemplateTask[];
}

export interface ProjectSummary {
  overallProgress: number;
  totalTasks: number;
  completedTasks: number;
  milestonesTotal: number;
  milestonesCompleted: number;
  atRiskOrDelayedCount: number;
  projectedEndDate: string;
  nextMilestone: GanttTask | null;
}

export type TimelineScale = 'days' | 'weeks';
export type TaskFilterMode = 'all' | 'active' | 'risk' | 'milestones';
