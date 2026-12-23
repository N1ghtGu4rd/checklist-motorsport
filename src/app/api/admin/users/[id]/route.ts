import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, setSessionCookie, UserRole } from "@/lib/auth";
import { deleteUserById, updateUserRecord } from "@/lib/db";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Acceso denegado." }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      username?: string;
      displayName?: string;
      email?: string;
      phone?: string;
      location?: string;
      bio?: string;
      role?: UserRole;
      password?: string;
    };

    if (id === session.id && body.role && body.role !== "admin") {
      return NextResponse.json(
        { error: "No puedes quitarte el rol de administrador a ti mismo." },
        { status: 400 }
      );
    }

    const cleanUsername =
      body.username !== undefined ? body.username.trim().toLowerCase() : undefined;
    if (cleanUsername !== undefined && !/^[a-z0-9._-]{3,30}$/.test(cleanUsername)) {
      return NextResponse.json(
        {
          error:
            "El usuario debe tener entre 3 y 30 caracteres (letras, números, ., _, -).",
        },
        { status: 400 }
      );
    }

    if (body.password && body.password.length < 6) {
      return NextResponse.json(
        { error: "La nueva contraseña debe tener al menos 6 caracteres." },
        { status: 400 }
      );
    }

    const updated = await updateUserRecord(id, {
      username: cleanUsername,
      displayName: body.displayName,
      email: body.email,
      phone: body.phone,
      location: body.location,
      bio: body.bio,
      role: body.role,
      password: body.password || undefined,
    });

    if (!updated) {
      return NextResponse.json(
        { error: "Usuario no encontrado." },
        { status: 404 }
      );
    }

    // If admin edited their own profile, refresh session cookie
    if (id === session.id) {
      await setSessionCookie({
        id: updated.id,
        username: updated.username,
        displayName: updated.displayName,
        role: updated.role,
      });
    }

    return NextResponse.json({ ok: true, user: updated });
  } catch (err) {
    if (err instanceof Error && err.message === "DUPLICATE_USERNAME") {
      return NextResponse.json(
        { error: "Ese nombre de usuario ya está ocupado." },
        { status: 409 }
      );
    }
    console.error("Admin update user error:", err);
    return NextResponse.json(
      { error: "No se pudo actualizar el usuario." },
      { status: 500 }
    );
  }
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
    return NextResponse.json(
      { error: "Usuario no encontrado." },
      { status: 404 }
    );
  }

  return NextResponse.json({ ok: true });
}
