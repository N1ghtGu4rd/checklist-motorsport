import crypto from "crypto";
import fs from "fs";
import path from "path";
import { FuelLog, InventoryItem, PartItem, VehicleType } from "@/types/garage";
import { ensurePostgresReady, getConnectionString } from "./db";

export interface InventoryVehiclePart extends PartItem {
  vehicle_make: string;
  vehicle_model: string;
  vehicle_year: number;
  vehicle_type: VehicleType;
}

interface LocalFuelInvStore {
  fuelLogs: FuelLog[];
  inventory: (InventoryItem & { user_id: string })[];
}

const LOCAL_PATH = process.env.VERCEL
  ? path.join("/tmp", "pitcheck-fuel-inv.json")
  : path.join(process.cwd(), "data", "pitcheck-fuel-inv.json");

let memStore: LocalFuelInvStore | null = null;

function readLocal(): LocalFuelInvStore {
  if (memStore) return memStore;
  try {
    if (fs.existsSync(LOCAL_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_PATH, "utf8")) as LocalFuelInvStore;
      if (parsed && Array.isArray(parsed.fuelLogs)) {
        memStore = parsed;
        return memStore;
      }
    }
  } catch {
    // ignore
  }
  memStore = { fuelLogs: [], inventory: [] };
  return memStore;
}

function writeLocal(store: LocalFuelInvStore): void {
  memStore = store;
  try {
    const dir = path.dirname(LOCAL_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(LOCAL_PATH, JSON.stringify(store, null, 2), "utf8");
  } catch {
    // ignore
  }
}

// ==================== FUEL LOGS ====================

export async function getVehicleFuelLogs(vehicleId: string): Promise<FuelLog[]> {
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    const res = await pool.query(
      `SELECT id, vehicle_id, fill_date,
              trip_km::float8 AS trip_km,
              odometer_km::float8 AS odometer_km,
              liters::float8 AS liters,
              price_per_liter::float8 AS price_per_liter,
              total_cost::float8 AS total_cost,
              fuel_type, station, full_tank, notes, created_at::text
       FROM app_fuel_logs
       WHERE vehicle_id = $1
       ORDER BY fill_date DESC, created_at DESC`,
      [vehicleId]
    );
    return res.rows as FuelLog[];
  }
  return readLocal().fuelLogs.filter((f) => f.vehicle_id === vehicleId);
}

export async function createFuelLog(
  input: Omit<FuelLog, "id" | "created_at">
): Promise<FuelLog> {
  const item: FuelLog = {
    ...input,
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
  };

  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    await pool.query(
      `INSERT INTO app_fuel_logs
        (id, vehicle_id, fill_date, trip_km, odometer_km, liters, price_per_liter, total_cost, fuel_type, station, full_tank, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [
        item.id,
        item.vehicle_id,
        item.fill_date,
        item.trip_km,
        item.odometer_km,
        item.liters,
        item.price_per_liter,
        item.total_cost,
        item.fuel_type,
        item.station,
        item.full_tank,
        item.notes,
      ]
    );
    // Also update vehicle odometer if new odometer is higher
    if (item.odometer_km > 0) {
      await pool.query(
        `UPDATE app_vehicles SET mileage = GREATEST(mileage, $1) WHERE id = $2`,
        [item.odometer_km, item.vehicle_id]
      );
    }
    return item;
  }

  const store = readLocal();
  store.fuelLogs.unshift(item);
  writeLocal(store);
  return item;
}

export async function deleteFuelLog(id: string): Promise<void> {
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    await pool.query(`DELETE FROM app_fuel_logs WHERE id = $1`, [id]);
    return;
  }
  const store = readLocal();
  store.fuelLogs = store.fuelLogs.filter((f) => f.id !== id);
  writeLocal(store);
}

// ==================== GARAGE INVENTORY ====================

export async function getUserInventory(userId: string): Promise<InventoryItem[]> {
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    const res = await pool.query(
      `SELECT id, name, category,
              quantity::float8 AS quantity,
              unit,
              min_quantity::float8 AS min_quantity,
              location, notes, updated_at::text
       FROM app_inventory
       WHERE user_id = $1
       ORDER BY category ASC, name ASC`,
      [userId]
    );
    return res.rows as InventoryItem[];
  }
  return readLocal()
    .inventory.filter((i) => i.user_id === userId)
    .map(({ user_id: _u, ...rest }) => rest);
}

export async function createInventoryItem(
  userId: string,
  input: Omit<InventoryItem, "id" | "updated_at">
): Promise<InventoryItem> {
  const item: InventoryItem = {
    ...input,
    id: crypto.randomUUID(),
    updated_at: new Date().toISOString(),
  };

  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    await pool.query(
      `INSERT INTO app_inventory (id, user_id, name, category, quantity, unit, min_quantity, location, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        item.id,
        userId,
        item.name,
        item.category,
        item.quantity,
        item.unit,
        item.min_quantity,
        item.location,
        item.notes,
      ]
    );
    return item;
  }

  const store = readLocal();
  store.inventory.unshift({ ...item, user_id: userId });
  writeLocal(store);
  return item;
}

export async function updateInventoryItem(
  userId: string,
  itemId: string,
  patch: Partial<InventoryItem>
): Promise<boolean> {
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    const allowed: (keyof InventoryItem)[] = [
      "name",
      "category",
      "quantity",
      "unit",
      "min_quantity",
      "location",
      "notes",
    ];
    const sets: string[] = ["updated_at = NOW()"];
    const vals: unknown[] = [];
    let i = 1;
    for (const k of allowed) {
      if (k in patch) {
        sets.push(`${k} = $${i++}`);
        vals.push(patch[k]);
      }
    }
    vals.push(itemId, userId);
    const res = await pool.query(
      `UPDATE app_inventory SET ${sets.join(", ")} WHERE id = $${i++} AND user_id = $${i}`,
      vals
    );
    return (res.rowCount ?? 0) > 0;
  }

  const store = readLocal();
  const idx = store.inventory.findIndex(
    (x) => x.id === itemId && x.user_id === userId
  );
  if (idx === -1) return false;
  store.inventory[idx] = {
    ...store.inventory[idx],
    ...patch,
    updated_at: new Date().toISOString(),
  };
  writeLocal(store);
  return true;
}

export async function getUserVehiclePartsForInventory(
  userId: string
): Promise<InventoryVehiclePart[]> {
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    const res = await pool.query(
      `SELECT
         p.id, p.vehicle_id, p.name, p.oem_ref, p.supplier, p.buy_url,
         p.status, p.quantity,
         p.estimated_cost::float8 AS estimated_cost,
         p.actual_cost::float8 AS actual_cost,
         p.notes, p.created_at::text,
         v.make AS vehicle_make,
         v.model AS vehicle_model,
         v.year AS vehicle_year,
         v.type AS vehicle_type
       FROM app_parts p
       JOIN app_vehicles v ON v.id = p.vehicle_id
       WHERE p.status IN ('in_garage', 'ordered')
         AND (
           v.user_id = $1
           OR EXISTS (
             SELECT 1 FROM app_vehicle_shares s
             WHERE s.vehicle_id = v.id AND s.user_id = $1
           )
         )
       ORDER BY
         CASE WHEN p.status = 'in_garage' THEN 0 ELSE 1 END,
         p.created_at DESC`,
      [userId]
    );
    return res.rows as InventoryVehiclePart[];
  }
  return [];
}

export async function deleteInventoryItem(
  userId: string,
  itemId: string
): Promise<void> {
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    await pool.query(
      `DELETE FROM app_inventory WHERE id = $1 AND user_id = $2`,
      [itemId, userId]
    );
    return;
  }
  const store = readLocal();
  store.inventory = store.inventory.filter(
    (x) => !(x.id === itemId && x.user_id === userId)
  );
  writeLocal(store);
}
