import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  createInventoryItem,
  deleteInventoryItem,
  getUserInventory,
  getUserVehiclePartsForInventory,
  updateInventoryItem,
} from "@/lib/db-fuel-inventory";
import { InventoryCategory, InventoryItem } from "@/types/garage";

export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "No autenticado." }, { status: 401 });

  const [items, vehicleParts] = await Promise.all([
    getUserInventory(session.id),
    getUserVehiclePartsForInventory(session.id),
  ]);
  return NextResponse.json({ items, vehicleParts });
}

export async function POST(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "No autenticado." }, { status: 401 });

  const body = (await request.json()) as Partial<InventoryItem>;
  if (!body.name?.trim()) {
    return NextResponse.json({ error: "Nombre obligatorio." }, { status: 400 });
  }

  const item = await createInventoryItem(session.id, {
    name: body.name.trim(),
    category: (body.category as InventoryCategory) || "fluidos",
    quantity: Math.max(0, Number(body.quantity) || 0),
    unit: (body.unit ?? "uds").trim() || "uds",
    min_quantity: Math.max(0, Number(body.min_quantity) || 0),
    location: (body.location ?? "").trim(),
    notes: (body.notes ?? "").trim(),
  });
  return NextResponse.json({ item }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "No autenticado." }, { status: 401 });

  const body = (await request.json()) as Partial<InventoryItem> & { itemId?: string };
  if (!body.itemId) {
    return NextResponse.json({ error: "Falta itemId." }, { status: 400 });
  }

  await updateInventoryItem(session.id, body.itemId, body);
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "No autenticado." }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const itemId = searchParams.get("itemId");
  if (!itemId) return NextResponse.json({ error: "Falta itemId." }, { status: 400 });

  await deleteInventoryItem(session.id, itemId);
  return NextResponse.json({ ok: true });
}
