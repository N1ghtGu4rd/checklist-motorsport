import { GoogleGenAI } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import {
  AiMechanicResponse,
  AiSuggestedTask,
  GroundingSource,
  TaskCategory,
  TaskPriority,
  Vehicle,
} from "@/types/garage";

const VALID_CATEGORIES = new Set<TaskCategory>([
  "motor",
  "frenos",
  "suspension",
  "transmision",
  "electrica",
  "fluidos",
  "neumaticos",
  "carroceria",
  "itv",
  "otros",
]);

const VALID_PRIORITIES = new Set<TaskPriority>([
  "critical",
  "high",
  "medium",
  "low",
]);

function normalizeTasks(rawTasks: unknown): AiSuggestedTask[] {
  if (!Array.isArray(rawTasks)) return [];
  return rawTasks
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const obj = item as Record<string, unknown>;
      const title = String(obj.title ?? "").trim();
      if (!title) return null;

      const rawCat = String(obj.category ?? "otros").toLowerCase() as TaskCategory;
      const category: TaskCategory = VALID_CATEGORIES.has(rawCat)
        ? rawCat
        : "otros";

      const rawPrio = String(obj.priority ?? "medium").toLowerCase() as TaskPriority;
      const priority: TaskPriority = VALID_PRIORITIES.has(rawPrio)
        ? rawPrio
        : "medium";

      const costNum = Number(obj.estimated_cost ?? 0);

      return {
        title,
        description: String(obj.description ?? "").trim(),
        category,
        priority,
        estimated_cost: Number.isFinite(costNum) && costNum >= 0 ? Math.round(costNum) : 0,
        parts_needed: String(obj.parts_needed ?? "").trim(),
      };
    })
    .filter((t): t is AiSuggestedTask => t !== null);
}

function extractJsonPayload(text: string): { summary?: string; tasks?: unknown } | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : text.trim();
  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return null;
  }
  try {
    return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
  } catch {
    return null;
  }
}

function buildDemoResponse(vehicle: Vehicle, prompt: string): AiMechanicResponse {
  const isMoto = vehicle.type === "motorcycle";
  const label = `${vehicle.make} ${vehicle.model} (${vehicle.year})`;

  const tasks: AiSuggestedTask[] = isMoto
    ? [
        {
          title: `Comprobar kit de arrastre y tensión de cadena en ${vehicle.model}`,
          description:
            "Medir holgura de la cadena, desgaste de dientes en piñón/corona y buscar eslabones gripados.",
          category: "transmision",
          priority: "high",
          estimated_cost: 160,
          parts_needed: "Kit de arrastre reforzado + limpiador y grasa de cadena",
        },
        {
          title: "Revisar retenes de horquilla y holgura de dirección",
          description:
            "Buscar restos de aceite en las barras delanteras y comprobar rodamientos de tija con la rueda en el aire.",
          category: "suspension",
          priority: "high",
          estimated_cost: 120,
          parts_needed: "Retenes + guardapolvos + aceite SAE 10W",
        },
        {
          title: "Purgar circuito de frenos y medir grosor de discos/pastillas",
          description:
            "Renovar líquido DOT 4 (recomendado cada 2 años) y verificar desgaste uniforme de pastillas.",
          category: "frenos",
          priority: "critical",
          estimated_cost: 75,
          parts_needed: "Líquido frenos DOT 4, juego de pastillas sinterizadas",
        },
        {
          title: `Reglaje de válvulas y bujías según kilometraje (${vehicle.mileage.toLocaleString("es-ES")} km)`,
          description:
            "Verificar tolerancias de admisión y escape según manual de taller oficial del fabricante.",
          category: "motor",
          priority: "medium",
          estimated_cost: 220,
          parts_needed: "Bujías NGK/Denso, junta tapa balancines, pastillas calibradas",
        },
        {
          title: "Comprobar estado de batería, regulador y carga del alternador",
          description:
            "Medir voltaje en reposo (>12.6V) y arrancada a 4.000 rpm (13.8V–14.5V).",
          category: "electrica",
          priority: "medium",
          estimated_cost: 65,
          parts_needed: "Multímetro, batería AGM/Litio si procede",
        },
      ]
    : [
        {
          title: `Inspección de distribución, correa auxiliar y bomba de agua (${vehicle.model})`,
          description:
            "Verificar historial de cambio por años o kilometraje. Comprobar ruidos en tensores y fugas en bomba.",
          category: "motor",
          priority: "critical",
          estimated_cost: 380,
          parts_needed: "Kit distribución / cadena, bomba de agua, anticongelante OEM",
        },
        {
          title: "Revisión completa de frenos (discos, pastillas, latiguillos y DOT 4)",
          description:
            "Medir alabeo y espesor mínimo de discos, estado de latiguillos flexibles y purgado completo.",
          category: "frenos",
          priority: "high",
          estimated_cost: 210,
          parts_needed: "Discos + pastillas delanteras/traseras, líquido DOT 4",
        },
        {
          title: "Servicio completo de fluidos y filtros (motor, caja y diferencial)",
          description:
            "Cambiar aceite con especificación oficial del fabricante, filtro de aceite, aire, habitáculo y combustible.",
          category: "fluidos",
          priority: "high",
          estimated_cost: 165,
          parts_needed: "Aceite sintético OEM, pack filtros Mann/Bosch, valvulina",
        },
        {
          title: "Inspección de silentblocks, rótulas y amortiguadores",
          description:
            "Comprobar holguras en trapecios, bieletas de estabilizadora y pérdidas de aceite en amortiguadores.",
          category: "suspension",
          priority: "medium",
          estimated_cost: 180,
          parts_needed: "Silentblocks / bieletas según holgura detectada",
        },
        {
          title: "Diagnosis OBD-II completa y prueba de batería/alternador",
          description:
            "Leer códigos de fallo históricos/activos, valores de sondas lambda y estado de carga del alternador.",
          category: "electrica",
          priority: "medium",
          estimated_cost: 40,
          parts_needed: "Escáner OBD-II",
        },
      ];

  return {
    summary: `Modo Demo activo para tu **${label}** (consulta: "${prompt}"). He generado una checklist base profesional de taller. Añade tu \`GEMINI_API_KEY\` en \`.env.local\` para activar la IA en vivo con búsqueda en Google específica para tu modelo exacto.`,
    tasks,
    sources: [],
    mode: "demo",
    warning:
      "Configura GEMINI_API_KEY en .env.local para habilitar búsqueda en tiempo real con Google Gemini.",
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      vehicle?: Vehicle;
      prompt?: string;
      existingTitles?: string[];
      imageBase64?: string;
      imageMimeType?: string;
    };

    const vehicle = body.vehicle;
    const prompt = (body.prompt ?? "").trim();
    const existingTitles = Array.isArray(body.existingTitles)
      ? body.existingTitles
      : [];
    const imageBase64 = body.imageBase64?.trim();
    const imageMimeType = body.imageMimeType?.trim() || "image/jpeg";

    if (!vehicle || (!prompt && !imageBase64)) {
      return NextResponse.json(
        { error: "Faltan datos del vehículo, consulta o foto." },
        { status: 400 }
      );
    }

    const rawKey = process.env.GEMINI_API_KEY?.trim();
    const apiKey = rawKey?.replace(/^["']|["']$/g, "").trim();
    if (!apiKey) {
      return NextResponse.json(buildDemoResponse(vehicle, prompt));
    }

    const ai = new GoogleGenAI({ apiKey });

    const vehicleSummary = [
      `Tipo: ${vehicle.type === "motorcycle" ? "Motocicleta" : "Coche"}`,
      `Marca: ${vehicle.make}`,
      `Modelo: ${vehicle.model}`,
      `Año: ${vehicle.year}`,
      vehicle.trim_engine ? `Motor/Versión: ${vehicle.trim_engine}` : null,
      `Kilometraje: ${vehicle.mileage.toLocaleString("es-ES")} km`,
      vehicle.notes ? `Notas del propietario: ${vehicle.notes}` : null,
    ]
      .filter(Boolean)
      .join(" | ");

    const existingContext =
      existingTitles.length > 0
        ? `\nTareas que el usuario YA tiene en su checklist (evita duplicarlas exactamente):\n- ${existingTitles
            .slice(0, 25)
            .join("\n- ")}`
        : "";

    const systemPrompt = `Eres un jefe de taller e ingeniero mecánico especialista en coches y motos (restauración, mantenimiento preventivo, diagnosis de averías y motorsport).
Responde SIEMPRE en español profesional y claro.
Si tienes búsqueda web disponible, úsala para investigar fallos comunes reales, boletines técnicos, especificaciones de aceites/piezas y puntos críticos del vehículo exacto que indica el usuario.

Vehículo del usuario:
${vehicleSummary}${existingContext}

Devuelve ÚNICAMENTE un bloque JSON válido (sin texto fuera del JSON) con esta estructura exacta:
{
  "summary": "Resumen técnico conciso (2-4 frases) del diagnóstico o plan recomendado para este modelo concreto, citando puntos clave reales.",
  "tasks": [
    {
      "title": "Título corto y accionable de la tarea",
      "description": "Explicación técnica concreta: qué revisar, par/especificación si aplica, o por qué es importante en este modelo.",
      "category": "motor | frenos | suspension | transmision | electrica | fluidos | neumaticos | carroceria | itv | otros",
      "priority": "critical | high | medium | low",
      "estimated_cost": 120,
      "parts_needed": "Repuestos o consumibles recomendados (opcional)"
    }
  ]
}

Genera entre 4 y 8 tareas muy específicas y útiles para este modelo concreto.`;

    const attempts: { model: string; useSearch: boolean }[] = [
      { model: "gemini-2.5-flash", useSearch: true },
      { model: "gemini-2.5-flash", useSearch: false },
      { model: "gemini-2.5-flash-lite", useSearch: false },
    ];

    let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null = null;
    let lastError: unknown = null;

    const userContentParts: Array<
      | { text: string }
      | { inlineData: { data: string; mimeType: string } }
    > = [
      {
        text: `Consulta del propietario: ${
          prompt ||
          "Analiza esta foto del vehículo o pieza, diagnostica qué ves y genera tareas concretas para la checklist."
        }`,
      },
    ];

    if (imageBase64) {
      userContentParts.push({
        inlineData: { data: imageBase64, mimeType: imageMimeType },
      });
    }

    for (const attempt of attempts) {
      try {
        response = await ai.models.generateContent({
          model: attempt.model,
          contents: [{ role: "user", parts: userContentParts }],
          config: {
            systemInstruction: systemPrompt,
            ...(attempt.useSearch ? { tools: [{ googleSearch: {} }] } : {}),
            temperature: 0.3,
          },
        });
        break;
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        // Stop immediately if the API key itself is invalid or unauthorized
        if (
          msg.includes("API_KEY_INVALID") ||
          msg.includes("API key not valid") ||
          msg.includes("PERMISSION_DENIED")
        ) {
          break;
        }
      }
    }

    if (!response) {
      throw lastError ?? new Error("Sin respuesta de Gemini");
    }

    const text = response.text ?? "";
    const parsed = extractJsonPayload(text);

    // Extract Google Search grounding sources if present
    const sources: GroundingSource[] = [];
    const seenUrls = new Set<string>();
    const chunks =
      response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    for (const chunk of chunks) {
      const uri = chunk.web?.uri;
      const title = chunk.web?.title;
      if (uri && !seenUrls.has(uri)) {
        seenUrls.add(uri);
        sources.push({
          title: title || new URL(uri).hostname,
          url: uri,
        });
      }
    }

    const tasks = normalizeTasks(parsed?.tasks);
    const summary =
      typeof parsed?.summary === "string" && parsed.summary.trim()
        ? parsed.summary.trim()
        : text.slice(0, 600) ||
          "He analizado tu vehículo y preparado las recomendaciones.";

    const payload: AiMechanicResponse = {
      summary,
      tasks,
      sources: sources.slice(0, 8),
      mode: "gemini-live",
    };

    return NextResponse.json(payload);
  } catch (err) {
    console.error("AI checklist error:", err);
    const rawMsg = err instanceof Error ? err.message : String(err);
    let friendly =
      "No se pudo consultar al asistente de IA. Verifica tu GEMINI_API_KEY o inténtalo de nuevo.";

    if (
      rawMsg.includes("API_KEY_INVALID") ||
      rawMsg.includes("API key not valid")
    ) {
      friendly =
        "La clave GEMINI_API_KEY no es válida. Genera una nueva en aistudio.google.com/apikey y actualiza la variable en Vercel.";
    } else if (
      rawMsg.includes("429") ||
      rawMsg.includes("RESOURCE_EXHAUSTED") ||
      rawMsg.includes("quota")
    ) {
      friendly =
        "Cuota gratuita de Google Gemini agotada temporalmente (429). Espera 1 minuto o revisa tu cuota en Google AI Studio.";
    } else if (rawMsg.includes("PERMISSION_DENIED") || rawMsg.includes("403")) {
      friendly =
        "Permiso denegado (403) en Google Gemini. Asegúrate de que la API 'Generative Language API' está habilitada en tu clave.";
    } else if (rawMsg) {
      friendly = `Error de Google Gemini: ${rawMsg.slice(0, 220)}`;
    }

    return NextResponse.json({ error: friendly }, { status: 500 });
  }
}
