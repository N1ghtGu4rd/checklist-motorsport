import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  createPart,
  deletePart,
  getVehicleParts,
  updatePart,
  userCanAccessVehicle,
} from "@/lib/db-modules";
import { PartItem, PartStatus } from "@/types/garage";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  const { id } = await context.params;
  const access = await userCanAccessVehicle(session.id, id);
  if (!access.allowed) return NextResponse.json({ error: "Sin acceso." }, { status: 403 });

  const parts = await getVehicleParts(id);
  return NextResponse.json({ parts });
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

  const body = (await request.json()) as Partial<PartItem>;
  if (!body.name?.trim()) {
    return NextResponse.json({ error: "Nombre de pieza obligatorio." }, { status: 400 });
  }

  const part = await createPart({
    vehicle_id: id,
    name: body.name.trim(),
    oem_ref: (body.oem_ref ?? "").trim(),
    supplier: (body.supplier ?? "").trim(),
    buy_url: (body.buy_url ?? "").trim(),
    status: (body.status as PartStatus) || "to_find",
    quantity: Math.max(1, Number(body.quantity) || 1),
    estimated_cost: Math.max(0, Number(body.estimated_cost) || 0),
    actual_cost: Math.max(0, Number(body.actual_cost) || 0),
    notes: (body.notes ?? "").trim(),
  });
  return NextResponse.json({ part }, { status: 201 });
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

  const body = (await request.json()) as Partial<PartItem> & { partId?: string };
  if (!body.partId) {
    return NextResponse.json({ error: "Falta partId." }, { status: 400 });
  }
  await updatePart(body.partId, body);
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
  const partId = searchParams.get("partId");
  if (!partId) return NextResponse.json({ error: "Falta partId." }, { status: 400 });

  await deletePart(partId);
  return NextResponse.json({ ok: true });
}
