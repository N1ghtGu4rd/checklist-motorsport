import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createTasksForUser } from "@/lib/db";
import { ChecklistItem } from "@/types/garage";

export async function POST(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      items?: Omit<ChecklistItem, "id" | "created_at">[];
    };
    const items = Array.isArray(body.items) ? body.items : [];
    if (items.length === 0) {
      return NextResponse.json(
        { error: "No se recibieron tareas." },
        { status: 400 }
      );
    }

    const created = await createTasksForUser(session.id, items);
    return NextResponse.json({ tasks: created }, { status: 201 });
  } catch (err) {
    console.error("Create tasks error:", err);
    return NextResponse.json(
      { error: "No se pudieron crear las tareas." },
      { status: 500 }
    );
  }
}
