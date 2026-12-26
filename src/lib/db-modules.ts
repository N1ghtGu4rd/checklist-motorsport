import crypto from "crypto";
import fs from "fs";
import path from "path";
import {
  ChecklistItem,
  GroundingSource,
  MaintenanceLog,
  MaintenanceReminder,
  PartItem,
  SpecEntry,
  Vehicle,
  VehicleCollaborator,
  VehicleSetup,
  VehicleSpecsRecord,
} from "@/types/garage";
import { ensurePostgresReady, findUserByUsername, getConnectionString } from "./db";

interface LocalModulesStore {
  specs: Record<string, VehicleSpecsRecord>;
  parts: PartItem[];
  logs: MaintenanceLog[];
  reminders: MaintenanceReminder[];
  setups: VehicleSetup[];
  shareTokens: Record<string, string>; // vehicleId -> token
  collaborators: { vehicle_id: string; user_id: string; username: string; display_name: string; created_at: string }[];
}

const LOCAL_MOD_PATH = process.env.VERCEL
  ? path.join("/tmp", "pitcheck-modules.json")
  : path.join(process.cwd(), "data", "pitcheck-modules.json");

let memModStore: LocalModulesStore | null = null;

function readLocalMod(): LocalModulesStore {
  if (memModStore) return memModStore;
  try {
    if (fs.existsSync(LOCAL_MOD_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_MOD_PATH, "utf8")) as LocalModulesStore;
      if (parsed && parsed.specs) {
        memModStore = parsed;
        return memModStore;
      }
    }
  } catch {
    // ignore
  }
  memModStore = {
    specs: {},
    parts: [],
    logs: [],
    reminders: [],
    setups: [],
    shareTokens: {},
    collaborators: [],
  };
  return memModStore;
}

function writeLocalMod(store: LocalModulesStore): void {
  memModStore = store;
  try {
    const dir = path.dirname(LOCAL_MOD_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(LOCAL_MOD_PATH, JSON.stringify(store, null, 2), "utf8");
  } catch {
    // ignore
  }
}

export async function userCanAccessVehicle(
  userId: string,
  vehicleId: string
): Promise<{ allowed: boolean; isOwner: boolean }> {
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    const own = await pool.query(
      `SELECT id FROM app_vehicles WHERE id = $1 AND user_id = $2 LIMIT 1`,
      [vehicleId, userId]
    );
    if (own.rows.length > 0) return { allowed: true, isOwner: true };

    const shared = await pool.query(
      `SELECT 1 FROM app_vehicle_shares WHERE vehicle_id = $1 AND user_id = $2 LIMIT 1`,
      [vehicleId, userId]
    );
    return { allowed: shared.rows.length > 0, isOwner: false };
  }
  return { allowed: true, isOwner: true };
}

// ==================== SPECS ====================

export async function getVehicleSpecs(
  vehicleId: string
): Promise<VehicleSpecsRecord | null> {
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    const res = await pool.query(
      `SELECT vehicle_id, entries, sources, updated_at::text
       FROM app_vehicle_specs WHERE vehicle_id = $1 LIMIT 1`,
      [vehicleId]
    );
    return (res.rows[0] as VehicleSpecsRecord) ?? null;
  }
  return readLocalMod().specs[vehicleId] ?? null;
}

export async function saveVehicleSpecs(
  vehicleId: string,
  entries: SpecEntry[],
  sources: GroundingSource[]
): Promise<VehicleSpecsRecord> {
  const now = new Date().toISOString();
  const record: VehicleSpecsRecord = {
    vehicle_id: vehicleId,
    entries,
    sources,
    updated_at: now,
  };

  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    await pool.query(
      `INSERT INTO app_vehicle_specs (vehicle_id, entries, sources, updated_at)
       VALUES ($1, $2::jsonb, $3::jsonb, NOW())
       ON CONFLICT (vehicle_id)
       DO UPDATE SET entries = EXCLUDED.entries, sources = EXCLUDED.sources, updated_at = NOW()`,
      [vehicleId, JSON.stringify(entries), JSON.stringify(sources)]
    );
    return record;
  }

  const store = readLocalMod();
  store.specs[vehicleId] = record;
  writeLocalMod(store);
  return record;
}

// ==================== PARTS ====================

export async function getVehicleParts(vehicleId: string): Promise<PartItem[]> {
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    const res = await pool.query(
      `SELECT id, vehicle_id, name, oem_ref, supplier, buy_url, status, quantity,
              estimated_cost::float8 AS estimated_cost, actual_cost::float8 AS actual_cost,
              notes, created_at::text
       FROM app_parts WHERE vehicle_id = $1 ORDER BY created_at DESC`,
      [vehicleId]
    );
    return res.rows as PartItem[];
  }
  return readLocalMod().parts.filter((p) => p.vehicle_id === vehicleId);
}

export async function createPart(
  input: Omit<PartItem, "id" | "created_at">
): Promise<PartItem> {
  const item: PartItem = {
    ...input,
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
  };

  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    await pool.query(
      `INSERT INTO app_parts (id, vehicle_id, name, oem_ref, supplier, buy_url, status, quantity, estimated_cost, actual_cost, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [
        item.id,
        item.vehicle_id,
        item.name,
        item.oem_ref,
        item.supplier,
        item.buy_url,
        item.status,
        item.quantity,
        item.estimated_cost,
        item.actual_cost,
        item.notes,
      ]
    );
    return item;
  }

  const store = readLocalMod();
  store.parts.unshift(item);
  writeLocalMod(store);
  return item;
}

export async function updatePart(
  partId: string,
  patch: Partial<PartItem>
): Promise<boolean> {
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    const allowed: (keyof PartItem)[] = [
      "name",
      "oem_ref",
      "supplier",
      "buy_url",
      "status",
      "quantity",
      "estimated_cost",
      "actual_cost",
      "notes",
    ];
    const sets: string[] = [];
    const vals: unknown[] = [];
    let i = 1;
    for (const k of allowed) {
      if (k in patch) {
        sets.push(`${k} = $${i++}`);
        vals.push(patch[k]);
      }
    }
    if (sets.length === 0) return true;
    vals.push(partId);
    const res = await pool.query(
      `UPDATE app_parts SET ${sets.join(", ")} WHERE id = $${i}`,
      vals
    );
    return (res.rowCount ?? 0) > 0;
  }

  const store = readLocalMod();
  const idx = store.parts.findIndex((p) => p.id === partId);
  if (idx === -1) return false;
  store.parts[idx] = { ...store.parts[idx], ...patch };
  writeLocalMod(store);
  return true;
}

export async function deletePart(partId: string): Promise<boolean> {
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    const res = await pool.query(`DELETE FROM app_parts WHERE id = $1`, [partId]);
    return (res.rowCount ?? 0) > 0;
  }
  const store = readLocalMod();
  store.parts = store.parts.filter((p) => p.id !== partId);
  writeLocalMod(store);
  return true;
}

// ==================== MAINTENANCE LOGS & REMINDERS ====================

export async function getVehicleMaintenance(vehicleId: string): Promise<{
  logs: MaintenanceLog[];
  reminders: MaintenanceReminder[];
}> {
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    const [lRes, rRes] = await Promise.all([
      pool.query(
        `SELECT id, vehicle_id, title, category, service_date,
                mileage::float8 AS mileage,
                cost::float8 AS cost, workshop, notes, created_at::text
         FROM app_maintenance_logs WHERE vehicle_id = $1
         ORDER BY service_date DESC, created_at DESC`,
        [vehicleId]
      ),
      pool.query(
        `SELECT id, vehicle_id, title, due_date,
                due_mileage::float8 AS due_mileage,
                notes, completed, created_at::text
         FROM app_reminders WHERE vehicle_id = $1
         ORDER BY completed ASC, due_date ASC NULLS LAST, due_mileage ASC NULLS LAST`,
        [vehicleId]
      ),
    ]);
    return {
      logs: lRes.rows as MaintenanceLog[],
      reminders: rRes.rows as MaintenanceReminder[],
    };
  }
  const store = readLocalMod();
  return {
    logs: store.logs.filter((l) => l.vehicle_id === vehicleId),
    reminders: store.reminders.filter((r) => r.vehicle_id === vehicleId),
  };
}

export async function createMaintenanceLog(
  input: Omit<MaintenanceLog, "id" | "created_at">
): Promise<MaintenanceLog> {
  const item: MaintenanceLog = {
    ...input,
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
  };

  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    await pool.query(
      `INSERT INTO app_maintenance_logs (id, vehicle_id, title, category, service_date, mileage, cost, workshop, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        item.id,
        item.vehicle_id,
        item.title,
        item.category,
        item.service_date,
        item.mileage,
        item.cost,
        item.workshop,
        item.notes,
      ]
    );
    return item;
  }

  const store = readLocalMod();
  store.logs.unshift(item);
  writeLocalMod(store);
  return item;
}

export async function deleteMaintenanceLog(id: string): Promise<void> {
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    await pool.query(`DELETE FROM app_maintenance_logs WHERE id = $1`, [id]);
    return;
  }
  const store = readLocalMod();
  store.logs = store.logs.filter((l) => l.id !== id);
  writeLocalMod(store);
}

export async function createReminder(
  input: Omit<MaintenanceReminder, "id" | "created_at">
): Promise<MaintenanceReminder> {
  const item: MaintenanceReminder = {
    ...input,
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
  };

  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    await pool.query(
      `INSERT INTO app_reminders (id, vehicle_id, title, due_date, due_mileage, notes, completed)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [
        item.id,
        item.vehicle_id,
        item.title,
        item.due_date,
        item.due_mileage,
        item.notes,
        item.completed,
      ]
    );
    return item;
  }

  const store = readLocalMod();
  store.reminders.unshift(item);
  writeLocalMod(store);
  return item;
}

export async function toggleReminder(id: string, completed: boolean): Promise<void> {
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    await pool.query(`UPDATE app_reminders SET completed = $1 WHERE id = $2`, [
      completed,
      id,
    ]);
    return;
  }
  const store = readLocalMod();
  const r = store.reminders.find((x) => x.id === id);
  if (r) r.completed = completed;
  writeLocalMod(store);
}

export async function deleteReminder(id: string): Promise<void> {
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    await pool.query(`DELETE FROM app_reminders WHERE id = $1`, [id]);
    return;
  }
  const store = readLocalMod();
  store.reminders = store.reminders.filter((r) => r.id !== id);
  writeLocalMod(store);
}

// ==================== SETUPS ====================

export async function getVehicleSetups(vehicleId: string): Promise<VehicleSetup[]> {
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    const res = await pool.query(
      `SELECT id, vehicle_id, name, conditions, tire_compound,
              front_pressure_cold, rear_pressure_cold, front_pressure_hot, rear_pressure_hot,
              front_suspension, rear_suspension, lap_time, notes, created_at::text
       FROM app_setups WHERE vehicle_id = $1 ORDER BY created_at DESC`,
      [vehicleId]
    );
    return res.rows as VehicleSetup[];
  }
  return readLocalMod().setups.filter((s) => s.vehicle_id === vehicleId);
}

export async function createSetup(
  input: Omit<VehicleSetup, "id" | "created_at">
): Promise<VehicleSetup> {
  const item: VehicleSetup = {
    ...input,
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
  };

  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    await pool.query(
      `INSERT INTO app_setups
        (id, vehicle_id, name, conditions, tire_compound, front_pressure_cold, rear_pressure_cold, front_pressure_hot, rear_pressure_hot, front_suspension, rear_suspension, lap_time, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [
        item.id,
        item.vehicle_id,
        item.name,
        item.conditions,
        item.tire_compound,
        item.front_pressure_cold,
        item.rear_pressure_cold,
        item.front_pressure_hot,
        item.rear_pressure_hot,
        item.front_suspension,
        item.rear_suspension,
        item.lap_time,
        item.notes,
      ]
    );
    return item;
  }

  const store = readLocalMod();
  store.setups.unshift(item);
  writeLocalMod(store);
  return item;
}

export async function deleteSetup(id: string): Promise<void> {
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    await pool.query(`DELETE FROM app_setups WHERE id = $1`, [id]);
    return;
  }
  const store = readLocalMod();
  store.setups = store.setups.filter((s) => s.id !== id);
  writeLocalMod(store);
}

// ==================== SHARING & COLLABORATORS ====================

export async function getShareInfo(vehicleId: string): Promise<{
  shareToken: string | null;
  collaborators: VehicleCollaborator[];
}> {
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    const [vRes, cRes] = await Promise.all([
      pool.query(`SELECT share_token FROM app_vehicles WHERE id = $1`, [vehicleId]),
      pool.query(
        `SELECT s.user_id, u.username, u.display_name, s.created_at::text
         FROM app_vehicle_shares s
         JOIN app_users u ON u.id = s.user_id
         WHERE s.vehicle_id = $1
         ORDER BY s.created_at DESC`,
        [vehicleId]
      ),
    ]);
    return {
      shareToken: (vRes.rows[0]?.share_token as string | null) ?? null,
      collaborators: cRes.rows as VehicleCollaborator[],
    };
  }
  const store = readLocalMod();
  return {
    shareToken: store.shareTokens[vehicleId] ?? null,
    collaborators: store.collaborators
      .filter((c) => c.vehicle_id === vehicleId)
      .map(({ vehicle_id: _v, ...rest }) => rest),
  };
}

export async function setVehicleShareToken(
  vehicleId: string,
  enable: boolean
): Promise<string | null> {
  const token = enable ? crypto.randomBytes(12).toString("hex") : null;
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    await pool.query(`UPDATE app_vehicles SET share_token = $1 WHERE id = $2`, [
      token,
      vehicleId,
    ]);
    return token;
  }
  const store = readLocalMod();
  if (token) store.shareTokens[vehicleId] = token;
  else delete store.shareTokens[vehicleId];
  writeLocalMod(store);
  return token;
}

export async function addCollaboratorByUsername(
  vehicleId: string,
  username: string
): Promise<VehicleCollaborator> {
  const target = await findUserByUsername(username);
  if (!target) {
    throw new Error("USER_NOT_FOUND");
  }
  const collab: VehicleCollaborator = {
    user_id: target.id,
    username: target.username,
    display_name: target.display_name,
    created_at: new Date().toISOString(),
  };

  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    await pool.query(
      `INSERT INTO app_vehicle_shares (vehicle_id, user_id)
       VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [vehicleId, target.id]
    );
    return collab;
  }

  const store = readLocalMod();
  if (
    !store.collaborators.some(
      (c) => c.vehicle_id === vehicleId && c.user_id === target.id
    )
  ) {
    store.collaborators.unshift({ ...collab, vehicle_id: vehicleId });
    writeLocalMod(store);
  }
  return collab;
}

export async function removeCollaborator(
  vehicleId: string,
  targetUserId: string
): Promise<void> {
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    await pool.query(
      `DELETE FROM app_vehicle_shares WHERE vehicle_id = $1 AND user_id = $2`,
      [vehicleId, targetUserId]
    );
    return;
  }
  const store = readLocalMod();
  store.collaborators = store.collaborators.filter(
    (c) => !(c.vehicle_id === vehicleId && c.user_id === targetUserId)
  );
  writeLocalMod(store);
}

export async function getPublicSharedVehicle(token: string): Promise<{
  vehicle: Vehicle;
  tasks: ChecklistItem[];
  specs: VehicleSpecsRecord | null;
  parts: PartItem[];
  logs: MaintenanceLog[];
  setups: VehicleSetup[];
} | null> {
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    const vRes = await pool.query(
      `SELECT v.id, v.type, v.make, v.model, v.year, v.trim_engine,
              v.mileage::float8 AS mileage,
              v.nickname, v.notes, v.created_at::text, u.username AS owner_username
       FROM app_vehicles v
       JOIN app_users u ON u.id = v.user_id
       WHERE v.share_token = $1 LIMIT 1`,
      [token]
    );
    const vehicle = vRes.rows[0] as Vehicle | undefined;
    if (!vehicle) return null;

    const [tRes, specs, parts, maint, setups] = await Promise.all([
      pool.query(
        `SELECT id, vehicle_id, title, description, category, priority, status,
                estimated_cost::float8 AS estimated_cost, parts_needed, ai_generated,
                sources, created_at::text, completed_at::text
         FROM app_checklist_items WHERE vehicle_id = $1 ORDER BY created_at DESC`,
        [vehicle.id]
      ),
      getVehicleSpecs(vehicle.id),
      getVehicleParts(vehicle.id),
      getVehicleMaintenance(vehicle.id),
      getVehicleSetups(vehicle.id),
    ]);

    return {
      vehicle,
      tasks: tRes.rows as ChecklistItem[],
      specs,
      parts,
      logs: maint.logs,
      setups,
    };
  }
  return null;
}
