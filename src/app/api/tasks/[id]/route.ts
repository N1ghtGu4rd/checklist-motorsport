import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { deleteTaskForUser, updateTaskForUser } from "@/lib/db";
import { ChecklistItem } from "@/types/garage";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  const { id } = await context.params;
  const patch = (await request.json()) as Partial<ChecklistItem>;
  await updateTaskForUser(session.id, id, patch);
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  const { id } = await context.params;
  await deleteTaskForUser(session.id, id);
  return NextResponse.json({ ok: true });
}
