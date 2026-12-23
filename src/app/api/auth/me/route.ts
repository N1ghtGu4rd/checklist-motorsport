import { NextResponse } from "next/server";
import { clearSessionCookie, getSessionUser } from "@/lib/auth";
import { findUserById, getStorageMode } from "@/lib/db";

export async function GET() {
  const session = await getSessionUser();
  const storageMode = getStorageMode();

  if (!session) {
    return NextResponse.json({ user: null, storageMode });
  }

  // Verify user still exists in DB (e.g. if deleted by admin)
  const dbUser = await findUserById(session.id);
  if (!dbUser) {
    await clearSessionCookie();
    return NextResponse.json({ user: null, storageMode });
  }

  return NextResponse.json({
    user: {
      id: dbUser.id,
      username: dbUser.username,
      displayName: dbUser.display_name,
      role: dbUser.role,
    },
    storageMode,
  });
}
