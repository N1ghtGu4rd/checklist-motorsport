import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, UserRole } from "@/lib/auth";
import { deleteUserById, updateUserByAdmin } from "@/lib/db";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Acceso denegado." }, { status: 403 });
  }

  const { id } = await context.params;
  const body = (await request.json()) as {
    role?: UserRole;
    password?: string;
    displayName?: string;
  };

  if (id === session.id && body.role && body.role !== "admin") {
    return NextResponse.json(
      { error: "No puedes quitarte el rol de administrador a ti mismo." },
      { status: 400 }
    );
  }

  if (body.password && body.password.length < 6) {
    return NextResponse.json(
      { error: "La nueva contraseña debe tener al menos 6 caracteres." },
      { status: 400 }
    );
  }

  const updated = await updateUserByAdmin(id, body);
  if (!updated) {
    return NextResponse.json({ error: "Usuario no encontrado." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Acceso denegado." }, { status: 403 });
  }

  const { id } = await context.params;
  if (id === session.id) {
    return NextResponse.json(
      { error: "No puedes eliminar tu propia cuenta de administrador." },
      { status: 400 }
    );
  }

  const deleted = await deleteUserById(id);
  if (!deleted) {
    return NextResponse.json({ error: "Usuario no encontrado." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
