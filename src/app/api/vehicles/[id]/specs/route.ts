import { GoogleGenAI } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  getVehicleSpecs,
  saveVehicleSpecs,
  userCanAccessVehicle,
} from "@/lib/db-modules";
import { GroundingSource, SpecEntry, Vehicle } from "@/types/garage";

function extractJson(text: string): { entries?: unknown[] } | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : text.trim();
  const a = candidate.indexOf("{");
  const b = candidate.lastIndexOf("}");
  if (a === -1 || b === -1 || b <= a) return null;
  try {
    return JSON.parse(candidate.slice(a, b + 1));
  } catch {
    return null;
  }
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }
  const { id } = await context.params;
  const access = await userCanAccessVehicle(session.id, id);
  if (!access.allowed) {
    return NextResponse.json({ error: "Sin acceso." }, { status: 403 });
  }

  const specs = await getVehicleSpecs(id);
  return NextResponse.json({ specs });
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }
  const { id } = await context.params;
  const access = await userCanAccessVehicle(session.id, id);
  if (!access.allowed) {
    return NextResponse.json({ error: "Sin acceso." }, { status: 403 });
  }

  const body = (await request.json()) as {
    entries?: SpecEntry[];
    sources?: GroundingSource[];
  };
  const entries = Array.isArray(body.entries) ? body.entries : [];
  const sources = Array.isArray(body.sources) ? body.sources : [];

  const saved = await saveVehicleSpecs(id, entries, sources);
  return NextResponse.json({ specs: saved });
}

// Generate 100%-grounded technical specs using Gemini + Google Search
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }
  const { id } = await context.params;
  const access = await userCanAccessVehicle(session.id, id);
  if (!access.allowed) {
    return NextResponse.json({ error: "Sin acceso." }, { status: 403 });
  }

  const body = (await request.json()) as { vehicle?: Vehicle };
  const vehicle = body.vehicle;
  if (!vehicle) {
    return NextResponse.json({ error: "Faltan datos del vehículo." }, { status: 400 });
  }

  const rawKey = process.env.GEMINI_API_KEY?.trim();
  const apiKey = rawKey?.replace(/^["']|["']$/g, "").trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "Configura GEMINI_API_KEY en Vercel para buscar la ficha técnica oficial en internet.",
      },
      { status: 400 }
    );
  }

  const ai = new GoogleGenAI({ apiKey });
  const isMoto = vehicle.type === "motorcycle";

  const systemPrompt = `Eres un ingeniero de homologación y documentación técnica oficial de automoción y motociclismo.
REGLA CRÍTICA DE PRECISIÓN (CERO ALUCINACIONES):
- DEBES usar Google Search para verificar CADA DATO contra manuales de taller oficiales, fichas técnicas OEM o bases de datos fiables (Castrol/Motul oil finder, NGK catalog, manual de propietario, Autodata).
- NUNCA inventes, estimes ni adivines un par de apriete, capacidad de aceite o referencia de bujía.
- Si NO encuentras confirmación exacta en internet para un campo concreto de este modelo/año/motor exacto, escribe literalmente en "value": "No verificado — comprobar manual oficial" y pon "confidence": "unverified".
- Solo pon "confidence": "verified" si has encontrado el dato exacto para este modelo y motor en los resultados de búsqueda.

Vehículo exacto:
- Tipo: ${isMoto ? "Motocicleta" : "Coche"}
- Marca: ${vehicle.make}
- Modelo: ${vehicle.model}
- Año: ${vehicle.year}
- Motor / Versión: ${vehicle.trim_engine || "No especificado"}

Devuelve ÚNICAMENTE un JSON válido con esta estructura:
{
  "entries": [
    { "key": "engine_oil", "label": "Aceite de motor (viscosidad y norma OEM)", "value": "...", "notes": "Especificación exacta", "confidence": "verified | unverified" },
    { "key": "oil_capacity", "label": "Capacidad de aceite (con filtro)", "value": "...", "notes": "Litros exactos", "confidence": "verified | unverified" },
    { "key": "spark_plugs", "label": "Bujías OEM y galga", "value": "...", "notes": "Referencia NGK/Bosch/Denso", "confidence": "verified | unverified" },
    { "key": "coolant", "label": "Anticongelante / Refrigerante", "value": "...", "notes": "Tipo y capacidad", "confidence": "verified | unverified" },
    { "key": "brake_fluid", "label": "Líquido de frenos", "value": "...", "notes": "DOT recomendado", "confidence": "verified | unverified" },
    { "key": "tire_pressure", "label": "Presiones de neumáticos (calle)", "value": "...", "notes": "Delantero / Trasero en bar", "confidence": "verified | unverified" },
    { "key": "torque_drain", "label": "Par de apriete tapón cárter", "value": "...", "notes": "Nm oficiales", "confidence": "verified | unverified" },
    { "key": "torque_wheel", "label": "${isMoto ? "Par de apriete eje delantero / trasero" : "Par de apriete tornillos de rueda"}", "value": "...", "notes": "Nm oficiales", "confidence": "verified | unverified" },
    { "key": "torque_plugs", "label": "Par de apriete bujías", "value": "...", "notes": "Nm oficiales", "confidence": "verified | unverified" },
    { "key": "battery", "label": "Batería recomendada", "value": "...", "notes": "Voltaje / Ah / Referencia", "confidence": "verified | unverified" },
    { "key": "drivetrain", "label": "${isMoto ? "Cadena / Kit de arrastre (paso y holgura)" : "Distribución y líquido transmisión"}", "value": "...", "notes": "Intervalo o especificación", "confidence": "verified | unverified" }
  ]
}`;

  try {
    const attempts = [
      { model: "gemini-2.5-flash", useSearch: true },
      { model: "gemini-2.5-flash", useSearch: false },
      { model: "gemini-2.5-flash-lite", useSearch: false },
    ];

    let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null = null;
    let lastErr: unknown = null;

    for (const att of attempts) {
      try {
        response = await ai.models.generateContent({
          model: att.model,
          contents: `Busca y verifica en fuentes oficiales la ficha técnica de taller completa para ${vehicle.make} ${vehicle.model} ${vehicle.year} ${vehicle.trim_engine || ""}.`,
          config: {
            systemInstruction: systemPrompt,
            ...(att.useSearch ? { tools: [{ googleSearch: {} }] } : {}),
            temperature: 0.1,
          },
        });
        break;
      } catch (e) {
        lastErr = e;
        const msg = e instanceof Error ? e.message : String(e);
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
      throw lastErr ?? new Error("No se pudo conectar con Google Search Grounding.");
    }

    const parsed = extractJson(response.text ?? "");
    const rawEntries = Array.isArray(parsed?.entries) ? parsed.entries : [];

    const sources: GroundingSource[] = [];
    const seen = new Set<string>();
    const chunks =
      response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    for (const chunk of chunks) {
      const uri = chunk.web?.uri;
      const title = chunk.web?.title;
      if (uri && !seen.has(uri)) {
        seen.add(uri);
        sources.push({ title: title || new URL(uri).hostname, url: uri });
      }
    }

    const entries: SpecEntry[] = rawEntries
      .map((item, idx) => {
        if (!item || typeof item !== "object") return null;
        const o = item as Record<string, unknown>;
        const value = String(o.value ?? "").trim();
        const isUnverified =
          o.confidence !== "verified" ||
          value.toLowerCase().includes("no verificado") ||
          !value;
        return {
          key: String(o.key ?? `spec_${idx}`),
          label: String(o.label ?? "Especificación").trim(),
          value: value || "No verificado — comprobar manual oficial",
          notes: String(o.notes ?? "").trim(),
          confidence: isUnverified ? "unverified" : "verified",
        } as SpecEntry;
      })
      .filter((x): x is SpecEntry => x !== null);

    if (entries.length === 0) {
      return NextResponse.json(
        { error: "La IA no devolvió datos estructurados verificables. Inténtalo de nuevo." },
        { status: 500 }
      );
    }

    const saved = await saveVehicleSpecs(id, entries, sources.slice(0, 10));
    return NextResponse.json({ specs: saved });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: `Error verificando ficha técnica: ${msg.slice(0, 200)}` },
      { status: 500 }
    );
  }
}
