import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { deleteVehicleForUser, updateVehicleForUser } from "@/lib/db";
import { VehicleType } from "@/types/garage";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  const { id } = await context.params;
  const body = (await request.json()) as {
    type?: VehicleType;
    make?: string;
    model?: string;
    year?: number;
    photo_url?: string;
    mileage?: number;
    notes?: string;
    nickname?: string;
    trim_engine?: string;
  };

  if (body.make !== undefined && !body.make.trim()) {
    return NextResponse.json({ error: "La marca no puede estar vacía." }, { status: 400 });
  }
  if (body.model !== undefined && !body.model.trim()) {
    return NextResponse.json({ error: "El modelo no puede estar vacío." }, { status: 400 });
  }

  await updateVehicleForUser(session.id, id, body);
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  const { id } = await context.params;
  await deleteVehicleForUser(session.id, id);
  return NextResponse.json({ ok: true });
}
