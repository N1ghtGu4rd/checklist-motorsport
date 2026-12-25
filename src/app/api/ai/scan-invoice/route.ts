import { GoogleGenAI } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { TaskCategory } from "@/types/garage";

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
      vehicleLabel?: string;
    };

    const imageBase64 = body.imageBase64?.trim();
    const imageMimeType = body.imageMimeType?.trim() || "image/jpeg";
    if (!imageBase64) {
      return NextResponse.json(
        { error: "Adjunta una foto de la factura o ticket." },
        { status: 400 }
      );
    }

    const rawKey = process.env.GEMINI_API_KEY?.trim();
    const apiKey = rawKey?.replace(/^["']|["']$/g, "").trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: "Configura GEMINI_API_KEY en Vercel para usar el escáner de facturas IA." },
        { status: 400 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });
    const today = new Date().toISOString().slice(0, 10);

    const systemPrompt = `Eres un asistente contable y mecánico experto en extraer datos de facturas de taller, tickets de recambios (Autodoc, Oscaro, Motocard, concesionario oficial, etc.) para coches y motos.
Lee con precisión la imagen de la factura/ticket y devuelve ÚNICAMENTE un JSON válido con esta estructura:
{
  "workshop": "Nombre del taller o tienda",
  "service_date": "YYYY-MM-DD (si no se ve fecha, usa ${today})",
  "total_cost": 145.50,
  "log_title": "Título breve y claro para el libro de mantenimiento (ej. Cambio de aceite y pastillas delanteras)",
  "category": "motor | frenos | suspension | transmision | electrica | fluidos | neumaticos | carroceria | itv | otros",
  "notes": "Número de factura o resumen breve de mano de obra/garantía",
  "parts": [
    {
      "name": "Nombre de la pieza o consumible",
      "oem_ref": "Referencia si aparece en la factura o cadena vacía",
      "quantity": 1,
      "actual_cost": 45.00
    }
  ]
}
No inventes piezas ni precios que no aparezcan en la imagen.`;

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
                  text: `Extrae todos los datos de esta factura/ticket para el vehículo ${
                    body.vehicleLabel || ""
                  }.`,
                },
                { inlineData: { data: imageBase64, mimeType: imageMimeType } },
              ],
            },
          ],
          config: {
            systemInstruction: systemPrompt,
            temperature: 0.1,
          },
        });
        break;
      } catch (e) {
        lastErr = e;
      }
    }

    if (!response) {
      throw lastErr ?? new Error("No se pudo leer la factura.");
    }

    const parsed = extractJson(response.text ?? "");
    if (!parsed) {
      return NextResponse.json(
        { error: "No se pudieron leer datos claros de la imagen. Prueba con una foto más nítida." },
        { status: 422 }
      );
    }

    const rawCat = String(parsed.category ?? "otros").toLowerCase() as TaskCategory;
    const category: TaskCategory = VALID_CATEGORIES.has(rawCat) ? rawCat : "otros";
    const rawParts = Array.isArray(parsed.parts) ? parsed.parts : [];
    const parts = rawParts
      .map((p) => {
        if (!p || typeof p !== "object") return null;
        const o = p as Record<string, unknown>;
        const name = String(o.name ?? "").trim();
        if (!name) return null;
        return {
          name,
          oem_ref: String(o.oem_ref ?? "").trim(),
          quantity: Math.max(1, Number(o.quantity) || 1),
          actual_cost: Math.max(0, Number(o.actual_cost) || 0),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    return NextResponse.json({
      invoice: {
        workshop: String(parsed.workshop ?? "").trim(),
        service_date: String(parsed.service_date ?? today).slice(0, 10),
        total_cost: Math.max(0, Number(parsed.total_cost) || 0),
        log_title:
          String(parsed.log_title ?? "").trim() || "Factura escaneada",
        category,
        notes: String(parsed.notes ?? "").trim(),
        parts,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: `Error escaneando factura: ${msg.slice(0, 200)}` },
      { status: 500 }
    );
  }
}
