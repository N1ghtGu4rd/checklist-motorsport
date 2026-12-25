import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  createMaintenanceLog,
  createReminder,
  deleteMaintenanceLog,
  deleteReminder,
  getVehicleMaintenance,
  toggleReminder,
  userCanAccessVehicle,
} from "@/lib/db-modules";
import { TaskCategory } from "@/types/garage";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  const { id } = await context.params;
  const access = await userCanAccessVehicle(session.id, id);
  if (!access.allowed) return NextResponse.json({ error: "Sin acceso." }, { status: 403 });

  const data = await getVehicleMaintenance(id);
  return NextResponse.json(data);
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

  const body = (await request.json()) as Record<string, unknown>;
  const kind = body.kind === "reminder" ? "reminder" : "log";

  if (kind === "reminder") {
    const title = String(body.title ?? "").trim();
    if (!title) return NextResponse.json({ error: "Título obligatorio." }, { status: 400 });
    const reminder = await createReminder({
      vehicle_id: id,
      title,
      due_date: body.due_date ? String(body.due_date) : null,
      due_mileage: body.due_mileage ? Number(body.due_mileage) : null,
      notes: String(body.notes ?? "").trim(),
      completed: false,
    });
    return NextResponse.json({ reminder }, { status: 201 });
  }

  const title = String(body.title ?? "").trim();
  if (!title) return NextResponse.json({ error: "Título obligatorio." }, { status: 400 });
  const log = await createMaintenanceLog({
    vehicle_id: id,
    title,
    category: (String(body.category ?? "motor") as TaskCategory),
    service_date: String(body.service_date ?? new Date().toISOString().slice(0, 10)),
    mileage: Math.max(0, Number(body.mileage) || 0),
    cost: Math.max(0, Number(body.cost) || 0),
    workshop: String(body.workshop ?? "").trim(),
    notes: String(body.notes ?? "").trim(),
  });
  return NextResponse.json({ log }, { status: 201 });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  const { id } = await context.params;
  const access = await userCanAccessVehicle(session.id, id);
  if (!access.allowed) return NextResponse.json({ error: "Sin acceso." }, { status: 403 });

  const body = (await request.json()) as { reminderId?: string; completed?: boolean };
  if (!body.reminderId) {
    return NextResponse.json({ error: "Falta reminderId." }, { status: 400 });
  }
  await toggleReminder(body.reminderId, Boolean(body.completed));
  return NextResponse.json({ ok: true });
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
  const kind = searchParams.get("kind");
  const itemId = searchParams.get("itemId");
  if (!itemId) return NextResponse.json({ error: "Falta itemId." }, { status: 400 });

  if (kind === "reminder") await deleteReminder(itemId);
  else await deleteMaintenanceLog(itemId);
  return NextResponse.json({ ok: true });
}
