import { NextRequest, NextResponse } from "next/server";
import { getCuratedMakes, normalizeBrandName } from "@/lib/vehicle-catalog";
import { VehicleType } from "@/types/garage";

interface NhtsaMakeResult {
  MakeId: number;
  MakeName: string;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const typeParam = searchParams.get("type");
  const query = (searchParams.get("q") ?? "").trim().toLowerCase();
  const type: VehicleType = typeParam === "motorcycle" ? "motorcycle" : "car";

  const curated = getCuratedMakes(type);
  const map = new Map<string, string>();
  for (const make of curated) {
    map.set(make.toLowerCase(), make);
  }

  let source: "nhtsa+curated" | "curated" = "curated";

  try {
    const nhtsaType = type === "motorcycle" ? "motorcycle" : "car";
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(
      `https://vpic.nhtsa.dot.gov/api/vehicles/GetMakesForVehicleType/${nhtsaType}?format=json`,
      {
        signal: controller.signal,
        next: { revalidate: 86400 },
      }
    );
    clearTimeout(timer);

    if (res.ok) {
      const data = (await res.json()) as { Results?: NhtsaMakeResult[] };
      if (Array.isArray(data.Results)) {
        source = "nhtsa+curated";
        for (const item of data.Results) {
          const clean = normalizeBrandName(item.MakeName || "");
          if (clean && clean.length <= 40 && !map.has(clean.toLowerCase())) {
            map.set(clean.toLowerCase(), clean);
          }
        }
      }
    }
  } catch {
    // Fallback silently to curated list
  }

  // Keep curated brands easily discoverable at top when no query, or sorted alphabetically
  const allMakes = Array.from(map.values()).sort((a, b) =>
    a.localeCompare(b, "es")
  );

  const filtered = query
    ? allMakes.filter((m) => m.toLowerCase().includes(query))
    : allMakes;

  return NextResponse.json({
    type,
    makes: filtered.slice(0, 300),
    popular: curated,
    total: filtered.length,
    source,
  });
}
