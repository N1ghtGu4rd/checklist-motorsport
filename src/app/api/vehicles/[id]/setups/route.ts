import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  createSetup,
  deleteSetup,
  getVehicleSetups,
  userCanAccessVehicle,
} from "@/lib/db-modules";
import { VehicleSetup } from "@/types/garage";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  const { id } = await context.params;
  const access = await userCanAccessVehicle(session.id, id);
  if (!access.allowed) return NextResponse.json({ error: "Sin acceso." }, { status: 403 });

  const setups = await getVehicleSetups(id);
  return NextResponse.json({ setups });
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

  const body = (await request.json()) as Partial<VehicleSetup>;
  if (!body.name?.trim()) {
    return NextResponse.json({ error: "Nombre del setup obligatorio." }, { status: 400 });
  }

  const setup = await createSetup({
    vehicle_id: id,
    name: body.name.trim(),
    conditions: (body.conditions ?? "Seco").trim(),
    tire_compound: (body.tire_compound ?? "").trim(),
    front_pressure_cold: (body.front_pressure_cold ?? "").trim(),
    rear_pressure_cold: (body.rear_pressure_cold ?? "").trim(),
    front_pressure_hot: (body.front_pressure_hot ?? "").trim(),
    rear_pressure_hot: (body.rear_pressure_hot ?? "").trim(),
    front_suspension: (body.front_suspension ?? "").trim(),
    rear_suspension: (body.rear_suspension ?? "").trim(),
    lap_time: (body.lap_time ?? "").trim(),
    notes: (body.notes ?? "").trim(),
  });
  return NextResponse.json({ setup }, { status: 201 });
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
  const setupId = searchParams.get("setupId");
  if (!setupId) return NextResponse.json({ error: "Falta setupId." }, { status: 400 });

  await deleteSetup(setupId);
  return NextResponse.json({ ok: true });
}
