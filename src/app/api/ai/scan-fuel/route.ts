import { GoogleGenAI } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";

function extractJson(text: string): Record<string, unknown> | null {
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

export async function POST(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      imageBase64?: string;
      imageMimeType?: string;
    };
    const imageBase64 = body.imageBase64?.trim();
    const imageMimeType = body.imageMimeType?.trim() || "image/jpeg";
    if (!imageBase64) {
      return NextResponse.json(
        { error: "Adjunta una foto del marcador parcial o del ticket de gasolinera." },
        { status: 400 }
      );
    }

    const rawKey = process.env.GEMINI_API_KEY?.trim();
    const apiKey = rawKey?.replace(/^["']|["']$/g, "").trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: "Configura GEMINI_API_KEY para leer fotos con IA." },
        { status: 400 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });
    const systemPrompt = `Eres un lector óptico experto en cuadros de instrumentos de coches/motos (kilómetros parciales "trip" y odómetro total) y tickets/surtidores de gasolinera.
Extrae los números visibles en la imagen y devuelve ÚNICAMENTE un JSON válido con los campos que aparezcan (pon null en los que NO se vean en la foto):
{
  "trip_km": 842.5,
  "odometer_km": 215430,
  "liters": 52.4,
  "price_per_liter": 1.489,
  "total_cost": 78.02,
  "fuel_type": "Diésel | Diésel+ | Gasolina 95 | Gasolina 98 | null",
  "station": "Nombre gasolinera si se ve o null"
}
Reglas:
- Si la foto es del cuadro de mandos, el número más pequeño con decimal o etiqueta "trip" es "trip_km" y el grande (ej. 180000+) es "odometer_km".
- Si es un ticket o surtidor, extrae litros, €/L y total en €.
- Nunca inventes datos que no estén en la imagen.`;

    const models = ["gemini-2.5-flash", "gemini-2.5-flash-lite"];
    let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null = null;
    let lastErr: unknown = null;

    for (const model of models) {
      try {
        response = await ai.models.generateContent({
          model,
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: "Lee los kilómetros parciales, odómetro o datos de repostaje de esta imagen.",
                },
                { inlineData: { data: imageBase64, mimeType: imageMimeType } },
              ],
            },
          ],
          config: { systemInstruction: systemPrompt, temperature: 0.1 },
        });
        break;
      } catch (e) {
        lastErr = e;
      }
    }

    if (!response) throw lastErr ?? new Error("Sin respuesta de Gemini");
    const parsed = extractJson(response.text ?? "");
    if (!parsed) {
      return NextResponse.json(
        { error: "No se pudieron leer números claros en la foto." },
        { status: 422 }
      );
    }

    return NextResponse.json({
      detected: {
        trip_km: parsed.trip_km ? Number(parsed.trip_km) : null,
        odometer_km: parsed.odometer_km ? Math.round(Number(parsed.odometer_km)) : null,
        liters: parsed.liters ? Number(parsed.liters) : null,
        price_per_liter: parsed.price_per_liter ? Number(parsed.price_per_liter) : null,
        total_cost: parsed.total_cost ? Number(parsed.total_cost) : null,
        fuel_type:
          typeof parsed.fuel_type === "string" && parsed.fuel_type !== "null"
            ? parsed.fuel_type
            : null,
        station:
          typeof parsed.station === "string" && parsed.station !== "null"
            ? parsed.station
            : null,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: `Error leyendo foto: ${msg.slice(0, 180)}` },
      { status: 500 }
    );
  }
}
