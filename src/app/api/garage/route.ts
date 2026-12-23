import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getUserGarage } from "@/lib/db";

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  const data = await getUserGarage(session.id);
  return NextResponse.json(data);
}
