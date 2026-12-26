import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { userCanAccessVehicle } from "@/lib/db-modules";
import {
  createFuelLog,
  deleteFuelLog,
  getVehicleFuelLogs,
} from "@/lib/db-fuel-inventory";
import { FuelLog } from "@/types/garage";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  const { id } = await context.params;
  const access = await userCanAccessVehicle(session.id, id);
  if (!access.allowed) return NextResponse.json({ error: "Sin acceso." }, { status: 403 });

  const fuelLogs = await getVehicleFuelLogs(id);
  return NextResponse.json({ fuelLogs });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  const { id } = await context.params;
  const access = await userCanAccessVehicle(session.id, id);
  if (!access.allowed) return NextResponse.json({ error: "Sin acceso." }, { status: 403 });

  const body = (await request.json()) as Partial<FuelLog>;
  const tripKm = Math.max(0, Number(body.trip_km) || 0);
  const liters = Math.max(0, Number(body.liters) || 0);
  if (tripKm <= 0 || liters <= 0) {
    return NextResponse.json(
      { error: "Introduce kilómetros parciales y litros mayores que 0." },
      { status: 400 }
    );
  }

  let pricePerLiter = Math.max(0, Number(body.price_per_liter) || 0);
  let totalCost = Math.max(0, Number(body.total_cost) || 0);
  if (totalCost === 0 && pricePerLiter > 0) {
    totalCost = Math.round(liters * pricePerLiter * 100) / 100;
  } else if (pricePerLiter === 0 && totalCost > 0) {
    pricePerLiter = Math.round((totalCost / liters) * 1000) / 1000;
  }

  const log = await createFuelLog({
    vehicle_id: id,
    fill_date: (body.fill_date || new Date().toISOString().slice(0, 10)).slice(0, 10),
    trip_km: tripKm,
    odometer_km: Math.max(0, Math.round(Number(body.odometer_km) || 0)),
    liters,
    price_per_liter: pricePerLiter,
    total_cost: totalCost,
    fuel_type: (body.fuel_type ?? "Diésel").trim(),
    station: (body.station ?? "").trim(),
    full_tank: body.full_tank !== false,
    notes: (body.notes ?? "").trim(),
  });

  return NextResponse.json({ log }, { status: 201 });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  const { id } = await context.params;
  const access = await userCanAccessVehicle(session.id, id);
  if (!access.allowed) return NextResponse.json({ error: "Sin acceso." }, { status: 403 });

  const { searchParams } = new URL(request.url);
  const logId = searchParams.get("logId");
  if (!logId) return NextResponse.json({ error: "Falta logId." }, { status: 400 });

  await deleteFuelLog(logId);
  return NextResponse.json({ ok: true });
}
