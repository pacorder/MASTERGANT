import { BookmarkPlus, Download, Maximize2, Menu, Minimize2, Moon, Sun, Upload } from 'lucide-react';
import type { FitoutProject } from '../types/gantt';
import { BrandIcon } from './BrandIcon';
import type { AppSection } from './Sidebar';

interface TopHeaderProps {
  activeSection: AppSection;
  project: FitoutProject | null;
  onOpenExport: () => void;
  onSaveAsTemplate: () => void;
  onOpenMobileMenu: () => void;
  onOpenImportProject: () => void;
  onOpenAiAssistant?: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  isDark: boolean;
  onToggleDark: () => void;
}

export function TopHeader({
  activeSection,
  project,
  onOpenExport,
  onSaveAsTemplate,
  onOpenMobileMenu,
  onOpenImportProject,
  isFullscreen,
  onToggleFullscreen,
  isDark,
  onToggleDark,
}: TopHeaderProps) {
  return (
    <header className="h-14 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 lg:px-6 flex items-center justify-between gap-4 shrink-0 transition-colors">
      <div className="flex items-center gap-3 min-w-0">
        {!isFullscreen && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Abrir menú de navegación"
            className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </button>
        )}

        {isFullscreen && (
          <div className="hidden sm:inline-flex items-center gap-2 pr-2.5 border-r border-slate-200 dark:border-slate-700 shrink-0">
            <BrandIcon className="w-6 h-6 shrink-0" />
            <span className="font-display text-sm font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              CronoFit
            </span>
          </div>
        )}

        {activeSection === 'gantt' && project ? (
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm">
              <span className="text-slate-400 dark:text-slate-500 hidden sm:inline whitespace-nowrap">
                Proyectos
              </span>
              <span className="text-slate-300 dark:text-slate-600 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-slate-900 dark:text-slate-100 truncate">
                {project.name}
              </h1>
            </div>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 truncate">
              <span>{project.client}</span>
              <span aria-hidden="true">·</span>
              <span>{project.location}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {project.areaSqm.toLocaleString('es-CL')} m²
              </span>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="text-slate-400 dark:text-slate-500 hidden sm:inline whitespace-nowrap">
              Biblioteca
            </span>
            <span className="text-slate-300 dark:text-slate-600 hidden sm:inline" aria-hidden="true">
              /
            </span>
            <h1 className="font-display font-semibold text-slate-900 dark:text-slate-100 truncate">
              Programas Predefinidos y Plantillas Personalizables
            </h1>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenImportProject}
          data-testid="header-import-button"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <Upload className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
          <span className="hidden sm:inline">Importar proyecto</span>
          <span className="sm:hidden">Importar</span>
        </button>

        {activeSection === 'gantt' && project && (
          <>
            <button
              type="button"
              onClick={onSaveAsTemplate}
              className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <BookmarkPlus className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
              <span>Guardar como plantilla</span>
            </button>

            <button
              type="button"
              onClick={onOpenExport}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white dark:text-slate-950 bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Exportar reporte</span>
            </button>
          </>
        )}

        <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 hidden sm:block" aria-hidden="true" />

        <button
          type="button"
          onClick={onToggleFullscreen}
          data-testid="fullscreen-toggle"
          aria-pressed={isFullscreen}
          aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
          title={isFullscreen ? 'Mostrar barra lateral' : 'Maximizar carta Gantt'}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border rounded-md transition-colors whitespace-nowrap shrink-0 ${
            isFullscreen
              ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/60'
              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
          }`}
        >
          {isFullscreen ? (
            <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span className="hidden md:inline">
            {isFullscreen ? 'Salir pantalla completa' : 'Pantalla completa'}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleDark}
          data-testid="dark-mode-toggle"
          aria-pressed={isDark}
          aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          title={isDark ? 'Modo claro' : 'Modo oscuro'}
          className="p-1.5 text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md transition-colors shrink-0"
        >
          {isDark ? (
            <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
          ) : (
            <Moon className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </header>
  );
}
