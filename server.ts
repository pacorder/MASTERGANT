import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { AiGanttChange, FitoutProject } from './src/types/gantt.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

interface ChatHistoryEntry {
  role: 'user' | 'assistant';
  text: string;
}

interface ChatRequestBody {
  message?: string;
  todayIso?: string;
  project?: FitoutProject;
  history?: ChatHistoryEntry[];
}

interface GeminiGanttPayload {
  reply: string;
  optimizationSummary?: string;
  changes?: AiGanttChange[];
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildCompactScheduleSnapshot(project: FitoutProject, todayIso: string): string {
  const phases = [...project.phases]
    .sort((a, b) => a.order - b.order)
    .map((ph) => ({ id: ph.id, name: ph.name }));

  const tasks = [...project.tasks]
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.order - b.order)
    .map((t) => ({
      id: t.id,
      name: t.name,
      phaseId: t.phaseId,
      startDate: t.startDate,
      durationDays: t.durationDays,
      progress: t.progress,
      isMilestone: t.isMilestone,
      assignee: t.assignee,
      notes: t.notes ?? '',
    }));

  return JSON.stringify(
    {
      todayIso,
      project: {
        name: project.name,
        client: project.client,
        location: project.location,
        areaSqm: project.areaSqm,
        startDate: project.startDate,
      },
      phases,
      tasks,
    },
    null,
    2
  );
}

function extractHttpStatusAndMessage(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message:
        'La clave de Gemini API no es válida o no tiene permisos. Verifica GEMINI_API_KEY en Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message:
        'Se alcanzó el límite de cuota de Gemini API. Intenta nuevamente en unos segundos o revisa tu plan en Settings > Secrets.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      message: 'El modelo de IA solicitado no se encuentra disponible en este momento.',
    };
  }
  return {
    status: 500,
    message: `No se pudo procesar la consulta con el asistente IA: ${rawMessage}`,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/ai/chat', async (req, res) => {
    const body = (req.body ?? {}) as ChatRequestBody;
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    const todayIso =
      typeof body.todayIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.todayIso)
        ? body.todayIso
        : new Date().toISOString().slice(0, 10);
    const project = body.project;

    if (!message || message.length > 4000) {
      res.status(400).json({
        error: 'Escribe una consulta válida (entre 1 y 4000 caracteres).',
      });
      return;
    }

    if (!project || !Array.isArray(project.phases) || !Array.isArray(project.tasks)) {
      res.status(400).json({
        error: 'Falta el contexto válido del proyecto Gantt para analizar.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'No se detectó GEMINI_API_KEY configurada en el servidor. Configura la clave en Settings > Secrets para activar el asistente IA.',
      });
      return;
    }

    const history = Array.isArray(body.history)
      ? body.history
          .slice(-8)
          .filter(
            (m): m is ChatHistoryEntry =>
              (m?.role === 'user' || m?.role === 'assistant') &&
              typeof m.text === 'string' &&
              m.text.trim().length > 0
          )
      : [];

    const historyText =
      history.length > 0
        ? history
            .map((h) => `${h.role === 'user' ? 'PM' : 'Asistente'}: ${h.text.slice(0, 1000)}`)
            .join('\n')
        : 'Sin mensajes previos.';

    const scheduleSnapshot = buildCompactScheduleSnapshot(project, todayIso);

    const systemInstruction = [
      'Eres un Director Senior de Proyectos Real Estate & Fit-Out Corporativo experto en cartas Gantt, ruta crítica (CPM), fast-tracking, secuencia constructiva (Diseño/Permisos -> Obra Civil/Piso Técnico -> MEP/HVAC/PCI -> Tapado MEP -> Iluminación/BMS/AV/Seguridad -> Terminaciones/Señalética -> Mobiliario/Phone Booths -> Handover) y control de avance en obra.',
      'Responde siempre en español profesional, claro, directo y accionable para un Project Manager.',
      'Usa exclusivamente los IDs reales (`taskId` y `phaseId`) y fechas reales (`YYYY-MM-DD`) del proyecto entregado.',
      'Reglas para el campo `changes`:',
      '- Si el usuario solo hace una pregunta informativa, diagnóstico o pide un resumen ejecutivo SIN pedir cambios ni optimización del cronograma, devuelve `changes: []`.',
      '- Si el usuario pide optimizar, comprimir plazo, adelantar entrega, balancear cargas, corregir atrasos o ajustar la propuesta de Gantt, propón cambios concretos y seguros en `changes` (respetando dependencias constructivas reales, por ejemplo no iniciar luminarias o tabiquería antes del tapado MEP si depende de ello, y usando solapamientos viables).',
      '- En `action: "update"` o `action: "delete"`, `taskId` DEBE coincidir exactamente con un `id` existente en `tasks`.',
      '- En `action: "add"`, usa un `phaseId` existente en `phases` y una fecha `startDate` en formato YYYY-MM-DD.',
      '- Mantén tu respuesta `reply` concisa (máximo 180 palabras, usando viñetas breves si ayuda) para facilitar su lectura en el panel lateral.',
    ].join('\n');

    const promptContents = [
      `## Contexto actual del proyecto Fit-Out\n${scheduleSnapshot}`,
      `## Historial reciente\n${historyText}`,
      `## Consulta del PM\n${message}`,
    ].join('\n\n');

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: promptContents,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description: 'Respuesta clara y profesional en español para el Project Manager.',
              },
              optimizationSummary: {
                type: Type.STRING,
                description:
                  'Título breve de la propuesta de optimización si se sugieren cambios (ej. "Compresión de ruta crítica (-4 días)").',
              },
              changes: {
                type: Type.ARRAY,
                description:
                  'Lista de cambios accionables al Gantt. Vacía ([]) si es solo consulta informativa.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    action: {
                      type: Type.STRING,
                      description: 'Valores permitidos: "update", "add" o "delete".',
                    },
                    taskId: {
                      type: Type.STRING,
                      description: 'ID exacto de la partida existente (obligatorio para update/delete).',
                    },
                    taskName: {
                      type: Type.STRING,
                      description: 'Nombre de la partida o hito.',
                    },
                    phaseId: {
                      type: Type.STRING,
                      description: 'ID exacto de la fase destino.',
                    },
                    startDate: {
                      type: Type.STRING,
                      description: 'Fecha de inicio propuesta en formato YYYY-MM-DD.',
                    },
                    durationDays: {
                      type: Type.INTEGER,
                      description: 'Duración propuesta en días (>= 1; usar 1 si es hito).',
                    },
                    progress: {
                      type: Type.INTEGER,
                      description: 'Porcentaje de avance 0-100 si aplica.',
                    },
                    isMilestone: {
                      type: Type.BOOLEAN,
                      description: 'true si es hito clave, false si es tarea con duración.',
                    },
                    assignee: {
                      type: Type.STRING,
                      description: 'Responsable o contratista.',
                    },
                    notes: {
                      type: Type.STRING,
                      description: 'Nota técnica breve opcional.',
                    },
                    reason: {
                      type: Type.STRING,
                      description: 'Justificación breve del cambio en el cronograma.',
                    },
                  },
                  required: ['action', 'taskName', 'reason'],
                },
              },
            },
            required: ['reply', 'changes'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({
          error: 'El modelo no devolvió contenido. Intenta reformular tu consulta.',
        });
        return;
      }

      let parsed: GeminiGanttPayload;
      try {
        parsed = JSON.parse(rawText) as GeminiGanttPayload;
      } catch {
        parsed = { reply: rawText, changes: [] };
      }

      const validChanges = Array.isArray(parsed.changes)
        ? parsed.changes.filter(
            (c) =>
              c &&
              (c.action === 'update' || c.action === 'add' || c.action === 'delete') &&
              typeof c.taskName === 'string' &&
              c.taskName.trim().length > 0 &&
              typeof c.reason === 'string'
          )
        : [];

      res.json({
        reply: typeof parsed.reply === 'string' && parsed.reply.trim() ? parsed.reply.trim() : rawText,
        optimizationSummary:
          typeof parsed.optimizationSummary === 'string'
            ? parsed.optimizationSummary.trim()
            : undefined,
        changes: validChanges,
      });
    } catch (err) {
      const { status, message: errMsg } = extractHttpStatusAndMessage(err);
      res.status(status).json({ error: errMsg });
    }
  });

  const isDev = process.env.NODE_ENV === 'development';
  if (isDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CronoFit server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CronoFit server:', err);
  process.exit(1);
});
