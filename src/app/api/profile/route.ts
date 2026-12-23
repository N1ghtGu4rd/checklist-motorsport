import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, setSessionCookie, verifyPassword } from "@/lib/auth";
import { findUserById, updateUserRecord } from "@/lib/db";

export async function PATCH(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      username?: string;
      displayName?: string;
      email?: string;
      phone?: string;
      location?: string;
      bio?: string;
      currentPassword?: string;
      newPassword?: string;
    };

    const dbUser = await findUserById(session.id);
    if (!dbUser) {
      return NextResponse.json({ error: "Usuario no encontrado." }, { status: 404 });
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

    if (body.displayName !== undefined && !body.displayName.trim()) {
      return NextResponse.json(
        { error: "El nombre visible no puede estar vacío." },
        { status: 400 }
      );
    }

    let passwordToSet: string | undefined;
    if (body.newPassword) {
      if (body.newPassword.length < 6) {
        return NextResponse.json(
          { error: "La nueva contraseña debe tener al menos 6 caracteres." },
          { status: 400 }
        );
      }
      if (!body.currentPassword || !verifyPassword(body.currentPassword, dbUser.password_hash)) {
        return NextResponse.json(
          { error: "La contraseña actual no es correcta." },
          { status: 400 }
        );
      }
      passwordToSet = body.newPassword;
    }

    const updated = await updateUserRecord(session.id, {
      username: cleanUsername,
      displayName: body.displayName,
      email: body.email,
      phone: body.phone,
      location: body.location,
      bio: body.bio,
      password: passwordToSet,
    });

    if (!updated) {
      return NextResponse.json({ error: "Usuario no encontrado." }, { status: 404 });
    }

    // Refresh session cookie so username/displayName stay in sync
    await setSessionCookie({
      id: updated.id,
      username: updated.username,
      displayName: updated.displayName,
      role: updated.role,
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    if (err instanceof Error && err.message === "DUPLICATE_USERNAME") {
      return NextResponse.json(
        { error: "Ese nombre de usuario ya está en uso por otra cuenta." },
        { status: 409 }
      );
    }
    console.error("Profile update error:", err);
    return NextResponse.json(
      { error: "No se pudo actualizar tu perfil." },
      { status: 500 }
    );
  }
}
