import type { FitoutProject, ProgramTemplate } from '../types/gantt';
import { createInitialProjects, PREDEFINED_TEMPLATES } from '../data/predefinedTemplates';

const PROJECTS_KEY = 'cronofit_projects_v2';
const CUSTOM_TEMPLATES_KEY = 'cronofit_custom_templates_v1';
const ACTIVE_PROJECT_KEY = 'cronofit_active_project_v2';

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function loadProjects(todayIso: string): FitoutProject[] {
  try {
    const raw = localStorage.getItem(PROJECTS_KEY);
    if (!raw) {
      const seed = createInitialProjects(todayIso);
      localStorage.setItem(PROJECTS_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {
    // Fallback to initial seed
  }
  const seed = createInitialProjects(todayIso);
  return seed;
}

export function saveProjects(projects: FitoutProject[]): void {
  try {
    localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
  } catch {
    // Ignore quota errors cleanly
  }
}

export function loadCustomTemplates(): ProgramTemplate[] {
  try {
    const raw = localStorage.getItem(CUSTOM_TEMPLATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomTemplates(templates: ProgramTemplate[]): void {
  try {
    localStorage.setItem(CUSTOM_TEMPLATES_KEY, JSON.stringify(templates));
  } catch {
    // Ignore quota errors
  }
}

export function getAllTemplates(customTemplates: ProgramTemplate[]): ProgramTemplate[] {
  return [...PREDEFINED_TEMPLATES, ...customTemplates];
}

export function loadActiveProjectId(projects: FitoutProject[]): string {
  try {
    const saved = localStorage.getItem(ACTIVE_PROJECT_KEY);
    if (saved && projects.some((p) => p.id === saved)) {
      return saved;
    }
  } catch {
    // Ignore
  }
  return projects[0]?.id ?? '';
}

export function saveActiveProjectId(id: string): void {
  try {
    localStorage.setItem(ACTIVE_PROJECT_KEY, id);
  } catch {
    // Ignore
  }
}
