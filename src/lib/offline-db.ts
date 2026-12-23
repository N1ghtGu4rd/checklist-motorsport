import { ChecklistItem, Vehicle } from "@/types/garage";
import { AuthenticatedUser } from "@/components/LoginScreen";

const DB_NAME = "pitcheck_offline_v1";
const DB_VERSION = 1;
const STORE_KV = "kv";
const STORE_QUEUE = "sync_queue";

export type SyncOperation =
  | {
      id: string;
      createdAt: number;
      type: "create_vehicle";
      tempId: string;
      payload: Omit<Vehicle, "id" | "created_at">;
    }
  | {
      id: string;
      createdAt: number;
      type: "delete_vehicle";
      vehicleId: string;
    }
  | {
      id: string;
      createdAt: number;
      type: "create_tasks";
      tempIds: string[];
      items: Omit<ChecklistItem, "id" | "created_at">[];
    }
  | {
      id: string;
      createdAt: number;
      type: "update_task";
      taskId: string;
      patch: Partial<ChecklistItem>;
    }
  | {
      id: string;
      createdAt: number;
      type: "delete_task";
      taskId: string;
    };

export interface OfflineSnapshot {
  user: AuthenticatedUser | null;
  vehicles: Vehicle[];
  tasks: ChecklistItem[];
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB no disponible"));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_KV)) {
        db.createObjectStore(STORE_KV);
      }
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        db.createObjectStore(STORE_QUEUE, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function kvGet<T>(key: string): Promise<T | null> {
  try {
    const db = await openDb();
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(STORE_KV, "readonly");
      const req = tx.objectStore(STORE_KV).get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function kvSet<T>(key: string, value: T): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_KV, "readwrite");
      tx.objectStore(STORE_KV).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore storage errors
  }
}

export async function saveOfflineSnapshot(
  partial: Partial<OfflineSnapshot>
): Promise<void> {
  if ("user" in partial) {
    await kvSet("user", partial.user ?? null);
  }
  if ("vehicles" in partial && partial.vehicles) {
    await kvSet("vehicles", partial.vehicles);
  }
  if ("tasks" in partial && partial.tasks) {
    await kvSet("tasks", partial.tasks);
  }
}

export async function loadOfflineSnapshot(): Promise<OfflineSnapshot> {
  const [user, vehicles, tasks] = await Promise.all([
    kvGet<AuthenticatedUser>("user"),
    kvGet<Vehicle[]>("vehicles"),
    kvGet<ChecklistItem[]>("tasks"),
  ]);
  return {
    user: user ?? null,
    vehicles: vehicles ?? [],
    tasks: tasks ?? [],
  };
}

export async function clearOfflineData(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_KV, STORE_QUEUE], "readwrite");
      tx.objectStore(STORE_KV).clear();
      tx.objectStore(STORE_QUEUE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function listSyncQueue(): Promise<SyncOperation[]> {
  try {
    const db = await openDb();
    const ops = await new Promise<SyncOperation[]>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, "readonly");
      const req = tx.objectStore(STORE_QUEUE).getAll();
      req.onsuccess = () => resolve((req.result as SyncOperation[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    return ops.sort((a, b) => a.createdAt - b.createdAt);
  } catch {
    return [];
  }
}

export async function enqueueSyncOperation(op: SyncOperation): Promise<number> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, "readwrite");
      tx.objectStore(STORE_QUEUE).put(op);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
  const all = await listSyncQueue();
  return all.length;
}

async function removeSyncOperation(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, "readwrite");
      tx.objectStore(STORE_QUEUE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function flushSyncQueue(): Promise<{
  synced: number;
  remaining: number;
  authExpired?: boolean;
}> {
  const queue = await listSyncQueue();
  if (queue.length === 0) {
    return { synced: 0, remaining: 0 };
  }

  const idMap = new Map<string, string>();
  let synced = 0;

  for (const op of queue) {
    try {
      if (op.type === "create_vehicle") {
        const res = await fetch("/api/vehicles", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(op.payload),
        });
        if (res.status === 401) {
          return { synced, remaining: queue.length - synced, authExpired: true };
        }
        if (!res.ok) break;
        const data = (await res.json()) as { vehicle?: Vehicle };
        if (data.vehicle?.id) {
          idMap.set(op.tempId, data.vehicle.id);
        }
      } else if (op.type === "delete_vehicle") {
        const realId = idMap.get(op.vehicleId) ?? op.vehicleId;
        if (!realId.startsWith("offline-")) {
          const res = await fetch(`/api/vehicles/${realId}`, {
            method: "DELETE",
          });
          if (res.status === 401) {
            return { synced, remaining: queue.length - synced, authExpired: true };
          }
          if (!res.ok && res.status !== 404) break;
        }
      } else if (op.type === "create_tasks") {
        const mappedItems = op.items.map((item) => ({
          ...item,
          vehicle_id: idMap.get(item.vehicle_id) ?? item.vehicle_id,
        }));
        const res = await fetch("/api/tasks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: mappedItems }),
        });
        if (res.status === 401) {
          return { synced, remaining: queue.length - synced, authExpired: true };
        }
        if (!res.ok) break;
        const data = (await res.json()) as { tasks?: ChecklistItem[] };
        if (Array.isArray(data.tasks)) {
          data.tasks.forEach((created, i) => {
            if (op.tempIds[i] && created?.id) {
              idMap.set(op.tempIds[i], created.id);
            }
          });
        }
      } else if (op.type === "update_task") {
        const realId = idMap.get(op.taskId) ?? op.taskId;
        if (!realId.startsWith("offline-")) {
          const res = await fetch(`/api/tasks/${realId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(op.patch),
          });
          if (res.status === 401) {
            return { synced, remaining: queue.length - synced, authExpired: true };
          }
          if (!res.ok && res.status !== 404) break;
        }
      } else if (op.type === "delete_task") {
        const realId = idMap.get(op.taskId) ?? op.taskId;
        if (!realId.startsWith("offline-")) {
          const res = await fetch(`/api/tasks/${realId}`, {
            method: "DELETE",
          });
          if (res.status === 401) {
            return { synced, remaining: queue.length - synced, authExpired: true };
          }
          if (!res.ok && res.status !== 404) break;
        }
      }

      await removeSyncOperation(op.id);
      synced += 1;
    } catch {
      // Network dropped again mid-sync; keep remaining operations queued
      break;
    }
  }

  const remaining = (await listSyncQueue()).length;
  return { synced, remaining };
}
