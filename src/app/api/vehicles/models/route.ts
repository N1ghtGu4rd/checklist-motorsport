import { NextRequest, NextResponse } from "next/server";
import { getCuratedModels } from "@/lib/vehicle-catalog";
import { VehicleType } from "@/types/garage";

interface NhtsaModelResult {
  Model_ID: number;
  Model_Name: string;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const typeParam = searchParams.get("type");
  const make = (searchParams.get("make") ?? "").trim();
  const year = (searchParams.get("year") ?? "").trim();
  const query = (searchParams.get("q") ?? "").trim().toLowerCase();
  const type: VehicleType = typeParam === "motorcycle" ? "motorcycle" : "car";

  if (!make) {
    return NextResponse.json({ models: [], total: 0, source: "curated" });
  }

  const curated = getCuratedModels(type, make);
  const map = new Map<string, string>();
  for (const model of curated) {
    map.set(model.toLowerCase(), model);
  }

  let source: "nhtsa+curated" | "curated" = "curated";

  try {
    // BMW Motorrad -> BMW for NHTSA query
    const apiMake =
      make.toLowerCase() === "bmw motorrad" ? "BMW" : make;
    const nhtsaType = type === "motorcycle" ? "motorcycle" : "car";
    const encodedMake = encodeURIComponent(apiMake);

    const urls = [
      `https://vpic.nhtsa.dot.gov/api/vehicles/GetModelsForMakeYear/make/${encodedMake}/vehicletype/${nhtsaType}?format=json`,
    ];
    if (year && /^\d{4}$/.test(year)) {
      urls.unshift(
        `https://vpic.nhtsa.dot.gov/api/vehicles/GetModelsForMakeYear/make/${encodedMake}/modelyear/${year}/vehicletype/${nhtsaType}?format=json`
      );
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);

    for (const url of urls) {
      const res = await fetch(url, {
        signal: controller.signal,
        next: { revalidate: 86400 },
      });
      if (res.ok) {
        const data = (await res.json()) as { Results?: NhtsaModelResult[] };
        if (Array.isArray(data.Results) && data.Results.length > 0) {
          source = "nhtsa+curated";
          for (const item of data.Results) {
            const name = (item.Model_Name || "").trim();
            if (name && !map.has(name.toLowerCase())) {
              map.set(name.toLowerCase(), name);
            }
          }
          if (map.size >= 10) break;
        }
      }
    }
    clearTimeout(timer);
  } catch {
    // Fallback silently to curated models
  }

  const allModels = Array.from(map.values()).sort((a, b) =>
    a.localeCompare(b, "es")
  );

  const filtered = query
    ? allModels.filter((m) => m.toLowerCase().includes(query))
    : allModels;

  return NextResponse.json({
    make,
    type,
    models: filtered.slice(0, 300),
    total: filtered.length,
    source,
  });
}
