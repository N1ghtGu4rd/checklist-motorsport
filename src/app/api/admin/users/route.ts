import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, UserRole } from "@/lib/auth";
import { createUser, findUserByUsername, listAllUsers } from "@/lib/db";

export async function GET() {
  const session = await getSessionUser();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Acceso denegado." }, { status: 403 });
  }

  const users = await listAllUsers();
  return NextResponse.json({ users });
}

export async function POST(request: NextRequest) {
  const session = await getSessionUser();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Acceso denegado." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      username?: string;
      password?: string;
      displayName?: string;
      email?: string;
      phone?: string;
      location?: string;
      bio?: string;
      role?: UserRole;
    };

    const username = (body.username ?? "").trim().toLowerCase();
    const password = body.password ?? "";
    const displayName = (body.displayName ?? "").trim();
    const role: UserRole = body.role === "admin" ? "admin" : "user";

    if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
      return NextResponse.json(
        { error: "Usuario inválido (3-30 caracteres alfanuméricos, ., _, -)." },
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
        { error: "Ese usuario ya existe." },
        { status: 409 }
      );
    }

    const user = await createUser({
      username,
      password,
      displayName: displayName || username,
      email: body.email,
      phone: body.phone,
      location: body.location,
      bio: body.bio,
      role,
    });

    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    console.error("Admin create user error:", err);
    return NextResponse.json(
      { error: "No se pudo crear el usuario." },
      { status: 500 }
    );
  }
}
