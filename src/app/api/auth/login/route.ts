import { NextRequest, NextResponse } from "next/server";
import { setSessionCookie, verifyPassword } from "@/lib/auth";
import { findUserByUsername, getStorageMode, toPublicUser } from "@/lib/db";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      username?: string;
      password?: string;
    };
    const username = (body.username ?? "").trim().toLowerCase();
    const password = body.password ?? "";

    if (!username || !password) {
      return NextResponse.json(
        { error: "Introduce usuario y contraseña." },
        { status: 400 }
      );
    }

    const user = await findUserByUsername(username);
    if (!user || !verifyPassword(password, user.password_hash)) {
      return NextResponse.json(
        { error: "Usuario o contraseña incorrectos." },
        { status: 401 }
      );
    }

    await setSessionCookie({
      id: user.id,
      username: user.username,
      displayName: user.display_name,
      role: user.role,
    });

    return NextResponse.json({
      user: toPublicUser(user),
      storageMode: getStorageMode(),
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Error interno al iniciar sesión." },
      { status: 500 }
    );
  }
}
