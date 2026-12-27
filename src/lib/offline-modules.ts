import {
  FuelLog,
  InventoryItem,
  MaintenanceLog,
  MaintenanceReminder,
  PartItem,
  VehicleSetup,
  VehicleSpecsRecord,
  VehicleType,
} from "@/types/garage";

export interface CachedVehicleModules {
  specs: VehicleSpecsRecord | null;
  parts: PartItem[];
  logs: MaintenanceLog[];
  reminders: MaintenanceReminder[];
  setups: VehicleSetup[];
  fuelLogs: FuelLog[];
  updatedAt: number;
}

export interface CachedInventoryVehiclePart extends PartItem {
  vehicle_make: string;
  vehicle_model: string;
  vehicle_year: number;
  vehicle_type: VehicleType;
}

export interface CachedInventory {
  items: InventoryItem[];
  vehicleParts: CachedInventoryVehiclePart[];
  updatedAt: number;
}

export interface QueuedApiMutation {
  id: string;
  createdAt: number;
  url: string;
  method: "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
}

const INVENTORY_CACHE_KEY = "pitcheck_inventory_cache_v1";
const API_QUEUE_KEY = "pitcheck_api_queue_v1";

function vehicleCacheKey(vehicleId: string): string {
  return `pitcheck_mod_${vehicleId}`;
}

export function loadVehicleModulesCache(
  vehicleId: string
): CachedVehicleModules | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(vehicleCacheKey(vehicleId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedVehicleModules>;
    return {
      specs: parsed.specs ?? null,
      parts: parsed.parts ?? [],
      logs: parsed.logs ?? [],
      reminders: parsed.reminders ?? [],
      setups: parsed.setups ?? [],
      fuelLogs: parsed.fuelLogs ?? [],
      updatedAt: parsed.updatedAt ?? Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveVehicleModulesCache(
  vehicleId: string,
  partial: Partial<CachedVehicleModules>
): void {
  if (typeof window === "undefined") return;
  try {
    const prev = loadVehicleModulesCache(vehicleId) ?? {
      specs: null,
      parts: [],
      logs: [],
      reminders: [],
      setups: [],
      fuelLogs: [],
      updatedAt: Date.now(),
    };
    const next: CachedVehicleModules = {
      ...prev,
      ...partial,
      updatedAt: Date.now(),
    };
    window.localStorage.setItem(vehicleCacheKey(vehicleId), JSON.stringify(next));
  } catch {
    // ignore storage quota
  }
}

export function loadInventoryCache(): CachedInventory | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(INVENTORY_CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CachedInventory;
  } catch {
    return null;
  }
}

export function saveInventoryCache(data: {
  items: InventoryItem[];
  vehicleParts: CachedInventoryVehiclePart[];
}): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      INVENTORY_CACHE_KEY,
      JSON.stringify({ ...data, updatedAt: Date.now() })
    );
  } catch {
    // ignore
  }
}

// ==================== UNIVERSAL OFFLINE API QUEUE ====================

export function listApiMutations(): QueuedApiMutation[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(API_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as QueuedApiMutation[];
    return Array.isArray(parsed)
      ? parsed.sort((a, b) => a.createdAt - b.createdAt)
      : [];
  } catch {
    return [];
  }
}

function writeApiMutations(list: QueuedApiMutation[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(API_QUEUE_KEY, JSON.stringify(list));
    window.dispatchEvent(new CustomEvent("pitcheck:queue-changed"));
  } catch {
    // ignore
  }
}

export function enqueueApiMutation(
  op: Omit<QueuedApiMutation, "id" | "createdAt">
): number {
  const current = listApiMutations();
  current.push({
    ...op,
    id: crypto.randomUUID(),
    createdAt: Date.now(),
  });
  writeApiMutations(current);
  return current.length;
}

/**
 * Attempts an API mutation online; if offline or network drops, queues it
 * cleanly in localStorage so it syncs automatically on reconnect.
 */
export async function sendOrQueueMutation<T = unknown>(
  url: string,
  method: "POST" | "PUT" | "PATCH" | "DELETE",
  body?: unknown
): Promise<{ ok: boolean; offlineQueued: boolean; data?: T }> {
  const isOnline = typeof navigator === "undefined" ? true : navigator.onLine;
  if (isOnline) {
    try {
      const res = await fetch(url, {
        method,
        ...(body !== undefined
          ? {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            }
          : {}),
      });
      if (res.ok) {
        let data: T | undefined;
        try {
          data = (await res.json()) as T;
        } catch {
          // empty body ok
        }
        return { ok: true, offlineQueued: false, data };
      }
      // Server returned HTTP error (not network offline)
      return { ok: false, offlineQueued: false };
    } catch {
      // Network error -> fall through to offline queue
    }
  }

  enqueueApiMutation({ url, method, body });
  return { ok: true, offlineQueued: true };
}

export async function flushApiMutations(): Promise<{
  synced: number;
  remaining: number;
}> {
  const queue = listApiMutations();
  if (queue.length === 0) return { synced: 0, remaining: 0 };

  const remaining: QueuedApiMutation[] = [];
  let synced = 0;
  let stopped = false;

  for (const op of queue) {
    if (stopped) {
      remaining.push(op);
      continue;
    }
    try {
      const res = await fetch(op.url, {
        method: op.method,
        ...(op.body !== undefined
          ? {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(op.body),
            }
          : {}),
      });
      if (res.ok || res.status === 404) {
        synced += 1;
      } else if (res.status === 401) {
        stopped = true;
        remaining.push(op);
      } else {
        // Drop malformed 4xx or retry 5xx
        if (res.status >= 500) {
          stopped = true;
          remaining.push(op);
        }
      }
    } catch {
      stopped = true;
      remaining.push(op);
    }
  }

  writeApiMutations(remaining);
  return { synced, remaining: remaining.length };
}

/**
 * Background pre-sync: fetches and caches Inventory + all vehicles' modules
 * while online so every tab works immediately when the user goes offline.
 */
export async function prefetchAllOfflineData(vehicleIds: string[]): Promise<void> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return;

  // 1. Pre-fetch Garage Inventory
  try {
    const invRes = await fetch("/api/inventory");
    if (invRes.ok) {
      const data = await invRes.json();
      saveInventoryCache({
        items: data.items ?? [],
        vehicleParts: data.vehicleParts ?? [],
      });
    }
  } catch {
    // ignore
  }

  // 2. Pre-fetch each vehicle's modules (specs, parts, maintenance, setups, fuel)
  for (const vid of vehicleIds) {
    if (!vid || vid.startsWith("offline-")) continue;
    try {
      const [sRes, pRes, mRes, stRes, fRes] = await Promise.all([
        fetch(`/api/vehicles/${vid}/specs`),
        fetch(`/api/vehicles/${vid}/parts`),
        fetch(`/api/vehicles/${vid}/maintenance`),
        fetch(`/api/vehicles/${vid}/setups`),
        fetch(`/api/vehicles/${vid}/fuel`),
      ]);
      const specs = sRes.ok ? (await sRes.json()).specs ?? null : null;
      const parts = pRes.ok ? (await pRes.json()).parts ?? [] : [];
      const maint = mRes.ok ? await mRes.json() : { logs: [], reminders: [] };
      const setups = stRes.ok ? (await stRes.json()).setups ?? [] : [];
      const fuelLogs = fRes.ok ? (await fRes.json()).fuelLogs ?? [] : [];

      saveVehicleModulesCache(vid, {
        specs,
        parts,
        logs: maint.logs ?? [],
        reminders: maint.reminders ?? [],
        setups,
        fuelLogs,
      });
    } catch {
      // stop prefetching if connection dropped
      break;
    }
  }
}
