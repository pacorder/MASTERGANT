import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import type { AiChatMessage, AiGanttChange, FitoutProject } from '../types/gantt';
import { formatShortDateEs } from '../utils/ganttMath';

interface AiAssistantDrawerProps {
  project: FitoutProject;
  todayIso: string;
  messages: AiChatMessage[];
  onAddMessage: (msg: AiChatMessage) => void;
  onApplyChanges: (messageId: string, changes: AiGanttChange[]) => void;
  onClearChat: () => void;
  onClose: () => void;
}

const QUICK_PROMPTS = [
  {
    label: 'Detectar riesgos y atrasos',
    shortLabel: 'Detectar riesgos',
    prompt:
      'Analiza el estado actual del proyecto, detecta partidas atrasadas o en riesgo y señala posibles cuellos de botella.',
  },
  {
    label: 'Optimizar ruta crítica',
    shortLabel: 'Optimizar plazo',
    prompt:
      'Optimiza la propuesta de Gantt aplicando solapamientos seguros entre partidas para comprimir el plazo total sin romper la secuencia constructiva.',
  },
  {
    label: 'Revisar secuencia MEP y Mobiliario',
    shortLabel: 'Revisar secuencia',
    prompt:
      'Revisa las dependencias entre MEP, Tapado, Terminaciones y Mobiliario y propón ajustes de fechas si hay inconsistencias.',
  },
  {
    label: 'Resumen ejecutivo',
    shortLabel: 'Resumen ejecutivo',
    prompt:
      'Redacta un resumen ejecutivo breve para el cliente con el avance real, hitos próximos y principales focos de atención.',
  },
];

export function AiAssistantDrawer({
  project,
  todayIso,
  messages,
  onAddMessage,
  onApplyChanges,
  onClearChat,
  onClose,
}: AiAssistantDrawerProps) {
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const sendMessage = async (rawPrompt: string) => {
    const trimmed = rawPrompt.trim();
    if (!trimmed || isLoading) return;

    const userMsg: AiChatMessage = {
      id: `ai-u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      createdAt: new Date().toISOString(),
    };
    onAddMessage(userMsg);
    setInput('');
    setIsLoading(true);

    try {
      const historyPayload = messages.slice(-8).map((m) => ({
        role: m.role,
        text: m.text,
      }));

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          todayIso,
          project,
          history: historyPayload,
        }),
      });

      const data = (await res.json()) as {
        reply?: string;
        optimizationSummary?: string;
        changes?: AiGanttChange[];
        error?: string;
      };

      if (!res.ok || data.error) {
        onAddMessage({
          id: `ai-e-${Date.now()}`,
          role: 'assistant',
          text:
            data.error ||
            'Ocurrió un error al consultar el asistente IA. Intenta nuevamente.',
          error: true,
          createdAt: new Date().toISOString(),
        });
        return;
      }

      onAddMessage({
        id: `ai-a-${Date.now()}`,
        role: 'assistant',
        text: data.reply || 'Análisis completado.',
        optimizationSummary: data.optimizationSummary,
        changes: Array.isArray(data.changes) ? data.changes : [],
        applied: false,
        createdAt: new Date().toISOString(),
      });
    } catch {
      onAddMessage({
        id: `ai-e-${Date.now()}`,
        role: 'assistant',
        text: 'No se pudo conectar con el servidor del asistente IA.',
        error: true,
        createdAt: new Date().toISOString(),
      });
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(input);
    }
  };

  const actionLabel = (action: AiGanttChange['action']) => {
    if (action === 'add') return 'Agregar';
    if (action === 'delete') return 'Eliminar';
    return 'Ajustar';
  };

  const actionBadgeStyle = (action: AiGanttChange['action']) => {
    if (action === 'add') {
      return 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
    }
    if (action === 'delete') {
      return 'bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800';
    }
    return 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/30 dark:bg-black/55"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-assistant-title"
      data-testid="ai-assistant-drawer"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative z-10 w-full max-w-md bg-white dark:bg-slate-900 h-full border-l border-slate-200 dark:border-slate-800 flex flex-col shadow-2xl">
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-600/10 dark:bg-blue-500/20 border border-blue-200 dark:border-blue-800 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="ai-assistant-title"
                className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 truncate"
              >
                Asistente IA · Gantt Fit-Out
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {project.name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={onClearChat}
                title="Limpiar conversación"
                aria-label="Limpiar conversación"
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar asistente IA"
              className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Message List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 gantt-scroll">
          {messages.length === 0 ? (
            <div className="space-y-4 py-2">
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 space-y-1.5">
                <p className="text-xs font-medium text-slate-900 dark:text-slate-100">
                  Consulta y optimiza tu cronograma en tiempo real
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Puedo revisar atrasos, analizar la ruta crítica MEP/Terminaciones/Mobiliario o proponerte ajustes concretos listos para aplicar en un clic.
                </p>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Sugerencias rápidas
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {QUICK_PROMPTS.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      disabled={isLoading}
                      onClick={() => void sendMessage(item.prompt)}
                      className="text-left px-3 py-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:bg-blue-50/60 dark:hover:bg-blue-950/40 hover:border-blue-300 dark:hover:border-blue-700 transition-colors"
                    >
                      <div className="text-xs font-medium text-slate-800 dark:text-slate-100">
                        {item.label}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                        {item.prompt}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[92%] rounded-lg px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-slate-900 dark:bg-blue-700 text-white'
                        : msg.error
                        ? 'bg-red-50 dark:bg-red-950/60 text-red-800 dark:text-red-200 border border-red-200 dark:border-red-800'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200/70 dark:border-slate-700'
                    }`}
                  >
                    {msg.error && (
                      <div className="flex items-center gap-1.5 font-semibold mb-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Error del asistente</span>
                      </div>
                    )}
                    {msg.text}
                  </div>

                  {/* Actionable Optimization Card */}
                  {msg.role === 'assistant' && msg.changes && msg.changes.length > 0 && (
                    <div
                      data-testid="ai-optimization-card"
                      className="mt-2 w-full rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/30 p-3 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-900 dark:text-blue-200">
                          <Wand2 className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" aria-hidden="true" />
                          <span>
                            {msg.optimizationSummary ||
                              `Propuesta de ajuste (${msg.changes.length} cambios)`}
                          </span>
                        </div>
                      </div>

                      <ul className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                        {msg.changes.map((chg, idx) => (
                          <li
                            key={`${msg.id}-chg-${idx}`}
                            className="p-2 rounded bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700 text-[11px] space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                                {chg.taskName}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 text-[10px] font-medium border rounded shrink-0 ${actionBadgeStyle(
                                  chg.action
                                )}`}
                              >
                                {actionLabel(chg.action)}
                              </span>
                            </div>

                            {(chg.startDate || chg.durationDays) && chg.action !== 'delete' && (
                              <div className="font-mono tabular-nums text-[10px] text-slate-500 dark:text-slate-400">
                                {chg.startDate ? `Inicio: ${formatShortDateEs(chg.startDate)}` : ''}
                                {chg.startDate && chg.durationDays ? ' · ' : ''}
                                {chg.durationDays
                                  ? chg.isMilestone
                                    ? 'Hito'
                                    : `${chg.durationDays} días`
                                  : ''}
                              </div>
                            )}

                            <p className="text-slate-600 dark:text-slate-300 leading-snug">
                              {chg.reason}
                            </p>
                          </li>
                        ))}
                      </ul>

                      {msg.applied ? (
                        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Optimización aplicada al cronograma</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          data-testid="apply-ai-optimization"
                          onClick={() => onApplyChanges(msg.id, msg.changes ?? [])}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors"
                        >
                          <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Aplicar optimización al Gantt ({msg.changes.length})</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}

              {isLoading && (
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 py-1">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 dark:text-blue-400" aria-hidden="true" />
                  <span>Analizando cronograma y ruta crítica...</span>
                </div>
              )}
              <div ref={messagesEndRef} />
            </>
          )}
        </div>

        {/* Quick Chips Strip when conversation is active */}
        {messages.length > 0 && (
          <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-1.5 shrink-0">
            {QUICK_PROMPTS.slice(0, 3).map((item) => (
              <button
                key={item.label}
                type="button"
                disabled={isLoading}
                onClick={() => void sendMessage(item.prompt)}
                className="px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
              >
                {item.shortLabel}
              </button>
            ))}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 shrink-0"
        >
          <div className="flex items-end gap-2">
            <textarea
              ref={inputRef}
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              data-testid="ai-chat-input"
              placeholder="Ej. ¿Cómo puedo adelantar el handover 5 días sin afectar MEP?"
              disabled={isLoading}
              className="flex-1 resize-none px-3 py-2 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 disabled:opacity-60"
            />
            <button
              type="submit"
              data-testid="ai-chat-send"
              disabled={isLoading || !input.trim()}
              aria-label="Enviar consulta"
              className="p-2.5 bg-blue-700 hover:bg-blue-800 disabled:opacity-45 disabled:cursor-not-allowed text-white rounded-md transition-colors shrink-0"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
