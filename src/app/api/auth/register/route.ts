import { NextRequest, NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/auth";
import { createUser, findUserByUsername, getStorageMode } from "@/lib/db";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      username?: string;
      password?: string;
      displayName?: string;
    };
    const username = (body.username ?? "").trim().toLowerCase();
    const password = body.password ?? "";
    const displayName = (body.displayName ?? "").trim();

    if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
      return NextResponse.json(
        {
          error:
            "El usuario debe tener entre 3 y 30 caracteres (letras, números, punto, guion o guion bajo).",
        },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "La contraseña debe tener al menos 6 caracteres." },
        { status: 400 }
      );
    }

    const existing = await findUserByUsername(username);
    if (existing) {
      return NextResponse.json(
        { error: "Ese nombre de usuario ya está registrado." },
        { status: 409 }
      );
    }

    const created = await createUser({
      username,
      password,
      displayName: displayName || username,
      role: "user",
    });

    const sessionUser = {
      id: created.id,
      username: created.username,
      displayName: created.displayName,
      role: created.role,
    };

    await setSessionCookie(sessionUser);

    return NextResponse.json(
      { user: sessionUser, storageMode: getStorageMode() },
      { status: 201 }
    );
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json(
      { error: "No se pudo crear la cuenta." },
      { status: 500 }
    );
  }
}
