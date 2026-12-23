import { NextResponse } from "next/server";
import { clearSessionCookie, getSessionUser } from "@/lib/auth";
import { findUserById, getStorageMode, toPublicUser } from "@/lib/db";

export async function GET() {
  const session = await getSessionUser();
  const storageMode = getStorageMode();

  if (!session) {
    return NextResponse.json({ user: null, storageMode });
  }

  const dbUser = await findUserById(session.id);
  if (!dbUser) {
    await clearSessionCookie();
    return NextResponse.json({ user: null, storageMode });
  }

  return NextResponse.json({
    user: toPublicUser(dbUser),
    storageMode,
  });
}
