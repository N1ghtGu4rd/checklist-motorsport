import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createVehicleForUser } from "@/lib/db";
import { Vehicle } from "@/types/garage";

export async function POST(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as Omit<Vehicle, "id" | "created_at">;
    if (!body.make?.trim() || !body.model?.trim()) {
      return NextResponse.json(
        { error: "Marca y modelo son obligatorios." },
        { status: 400 }
      );
    }

    const vehicle = await createVehicleForUser(session.id, {
      type: body.type === "motorcycle" ? "motorcycle" : "car",
      make: body.make.trim(),
      model: body.model.trim(),
      year: Number(body.year) || new Date().getFullYear(),
      trim_engine: (body.trim_engine ?? "").trim(),
      mileage: Math.max(0, Number(body.mileage) || 0),
      nickname: (body.nickname ?? "").trim(),
      notes: (body.notes ?? "").trim(),
      photo_url: typeof body.photo_url === "string" ? body.photo_url : "",
    });

    return NextResponse.json({ vehicle }, { status: 201 });
  } catch (err) {
    console.error("Create vehicle error:", err);
    return NextResponse.json(
      { error: "No se pudo guardar el vehículo." },
      { status: 500 }
    );
  }
}
