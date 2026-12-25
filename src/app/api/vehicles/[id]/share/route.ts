import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  addCollaboratorByUsername,
  getShareInfo,
  removeCollaborator,
  setVehicleShareToken,
  userCanAccessVehicle,
} from "@/lib/db-modules";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  const { id } = await context.params;
  const access = await userCanAccessVehicle(session.id, id);
  if (!access.allowed) return NextResponse.json({ error: "Sin acceso." }, { status: 403 });

  const info = await getShareInfo(id);
  return NextResponse.json({ ...info, isOwner: access.isOwner });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  const { id } = await context.params;
  const access = await userCanAccessVehicle(session.id, id);
  if (!access.isOwner) {
    return NextResponse.json(
      { error: "Solo el propietario del vehículo puede gestionar compartidos." },
      { status: 403 }
    );
  }

  const body = (await request.json()) as {
    action?: "enable_link" | "disable_link" | "add_collaborator";
    username?: string;
  };

  if (body.action === "enable_link") {
    const shareToken = await setVehicleShareToken(id, true);
    return NextResponse.json({ shareToken });
  }
  if (body.action === "disable_link") {
    await setVehicleShareToken(id, false);
    return NextResponse.json({ shareToken: null });
  }
  if (body.action === "add_collaborator") {
    const uname = (body.username ?? "").trim().toLowerCase();
    if (!uname) {
      return NextResponse.json({ error: "Introduce un usuario." }, { status: 400 });
    }
    if (uname === session.username.toLowerCase()) {
      return NextResponse.json(
        { error: "Ya eres el propietario de este vehículo." },
        { status: 400 }
      );
    }
    try {
      const collaborator = await addCollaboratorByUsername(id, uname);
      return NextResponse.json({ collaborator }, { status: 201 });
    } catch (e) {
      if (e instanceof Error && e.message === "USER_NOT_FOUND") {
        return NextResponse.json(
          { error: `No existe ningún usuario llamado @${uname}.` },
          { status: 404 }
        );
      }
      throw e;
    }
  }

  return NextResponse.json({ error: "Acción no válida." }, { status: 400 });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  const { id } = await context.params;
  const access = await userCanAccessVehicle(session.id, id);
  if (!access.isOwner) {
    return NextResponse.json({ error: "Solo el propietario." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId");
  if (!userId) return NextResponse.json({ error: "Falta userId." }, { status: 400 });

  await removeCollaborator(id, userId);
  return NextResponse.json({ ok: true });
}
