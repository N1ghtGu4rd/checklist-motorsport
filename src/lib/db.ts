import crypto from "crypto";
import fs from "fs";
import path from "path";
import { Pool } from "pg";
import { hashPassword, UserRole } from "./auth";
import { DEMO_TASKS, DEMO_VEHICLES } from "./demo-data";
import { ChecklistItem, Vehicle } from "@/types/garage";

export interface DbUser {
  id: string;
  username: string;
  display_name: string;
  email: string;
  phone: string;
  location: string;
  bio: string;
  password_hash: string;
  role: UserRole;
  created_at: string;
}

export interface PublicUser {
  id: string;
  username: string;
  displayName: string;
  email: string;
  phone: string;
  location: string;
  bio: string;
  role: UserRole;
  createdAt: string;
  vehicleCount?: number;
  taskCount?: number;
}

export function toPublicUser(u: DbUser): PublicUser {
  return {
    id: u.id,
    username: u.username,
    displayName: u.display_name || u.username,
    email: u.email ?? "",
    phone: u.phone ?? "",
    location: u.location ?? "",
    bio: u.bio ?? "",
    role: u.role,
    createdAt: u.created_at,
  };
}

export type StorageMode = "postgres" | "local-file" | "memory";

interface LocalStore {
  users: DbUser[];
  vehicles: (Vehicle & { user_id: string })[];
  tasks: (ChecklistItem & { user_id: string })[];
}

const DEFAULT_ADMIN_USERNAME =
  process.env.INITIAL_ADMIN_USERNAME?.trim().toLowerCase() || "admin";
const DEFAULT_ADMIN_PASSWORD =
  process.env.INITIAL_ADMIN_PASSWORD?.trim() || "admin123";

export function getConnectionString(): string | null {
  return (
    process.env.DATABASE_URL?.trim() ||
    process.env.POSTGRES_URL?.trim() ||
    process.env.POSTGRES_PRISMA_URL?.trim() ||
    null
  );
}

export function getStorageMode(): StorageMode {
  if (getConnectionString()) return "postgres";
  return process.env.VERCEL ? "memory" : "local-file";
}

// Singleton Pool & init promise for Postgres
let pgPool: Pool | null = null;
let pgInitPromise: Promise<void> | null = null;

function getPool(): Pool {
  if (!pgPool) {
    const conn = getConnectionString();
    if (!conn) {
      throw new Error("DATABASE_URL is not configured");
    }
    pgPool = new Pool({
      connectionString: conn,
      ssl:
        conn.includes("localhost") || conn.includes("127.0.0.1")
          ? false
          : { rejectUnauthorized: false },
      max: 5,
    });
  }
  return pgPool;
}

export async function ensurePostgresReady(): Promise<Pool> {
  const pool = getPool();
  if (!pgInitPromise) {
    pgInitPromise = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS app_users (
          id TEXT PRIMARY KEY,
          username TEXT UNIQUE NOT NULL,
          display_name TEXT NOT NULL,
          email TEXT NOT NULL DEFAULT '',
          phone TEXT NOT NULL DEFAULT '',
          location TEXT NOT NULL DEFAULT '',
          bio TEXT NOT NULL DEFAULT '',
          password_hash TEXT NOT NULL,
          role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        ALTER TABLE app_users ADD COLUMN IF NOT EXISTS email TEXT NOT NULL DEFAULT '';
        ALTER TABLE app_users ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT '';
        ALTER TABLE app_users ADD COLUMN IF NOT EXISTS location TEXT NOT NULL DEFAULT '';
        ALTER TABLE app_users ADD COLUMN IF NOT EXISTS bio TEXT NOT NULL DEFAULT '';

        CREATE TABLE IF NOT EXISTS app_vehicles (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
          type TEXT NOT NULL CHECK (type IN ('car', 'motorcycle')),
          make TEXT NOT NULL,
          model TEXT NOT NULL,
          year INTEGER NOT NULL,
          trim_engine TEXT NOT NULL DEFAULT '',
          mileage INTEGER NOT NULL DEFAULT 0,
          nickname TEXT NOT NULL DEFAULT '',
          notes TEXT NOT NULL DEFAULT '',
          share_token TEXT UNIQUE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        ALTER TABLE app_vehicles ADD COLUMN IF NOT EXISTS share_token TEXT UNIQUE;
        ALTER TABLE app_vehicles ADD COLUMN IF NOT EXISTS photo_url TEXT NOT NULL DEFAULT '';
        ALTER TABLE app_vehicles ALTER COLUMN mileage TYPE NUMERIC(12, 2);

        CREATE TABLE IF NOT EXISTS app_checklist_items (
          id TEXT PRIMARY KEY,
          vehicle_id TEXT NOT NULL REFERENCES app_vehicles(id) ON DELETE CASCADE,
          user_id TEXT NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          category TEXT NOT NULL DEFAULT 'motor',
          priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('critical', 'high', 'medium', 'low')),
          status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done')),
          estimated_cost NUMERIC(10, 2) NOT NULL DEFAULT 0,
          parts_needed TEXT NOT NULL DEFAULT '',
          ai_generated BOOLEAN NOT NULL DEFAULT FALSE,
          sources JSONB NOT NULL DEFAULT '[]'::jsonb,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          completed_at TIMESTAMPTZ
        );

        CREATE TABLE IF NOT EXISTS app_vehicle_specs (
          vehicle_id TEXT PRIMARY KEY REFERENCES app_vehicles(id) ON DELETE CASCADE,
          entries JSONB NOT NULL DEFAULT '[]'::jsonb,
          sources JSONB NOT NULL DEFAULT '[]'::jsonb,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS app_parts (
          id TEXT PRIMARY KEY,
          vehicle_id TEXT NOT NULL REFERENCES app_vehicles(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          oem_ref TEXT NOT NULL DEFAULT '',
          supplier TEXT NOT NULL DEFAULT '',
          buy_url TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL DEFAULT 'to_find' CHECK (status IN ('to_find', 'ordered', 'in_garage', 'installed')),
          quantity INTEGER NOT NULL DEFAULT 1,
          estimated_cost NUMERIC(10, 2) NOT NULL DEFAULT 0,
          actual_cost NUMERIC(10, 2) NOT NULL DEFAULT 0,
          notes TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS app_maintenance_logs (
          id TEXT PRIMARY KEY,
          vehicle_id TEXT NOT NULL REFERENCES app_vehicles(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          category TEXT NOT NULL DEFAULT 'motor',
          service_date TEXT NOT NULL,
          mileage INTEGER NOT NULL DEFAULT 0,
          cost NUMERIC(10, 2) NOT NULL DEFAULT 0,
          workshop TEXT NOT NULL DEFAULT '',
          notes TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS app_reminders (
          id TEXT PRIMARY KEY,
          vehicle_id TEXT NOT NULL REFERENCES app_vehicles(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          due_date TEXT,
          due_mileage INTEGER,
          notes TEXT NOT NULL DEFAULT '',
          completed BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS app_setups (
          id TEXT PRIMARY KEY,
          vehicle_id TEXT NOT NULL REFERENCES app_vehicles(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          conditions TEXT NOT NULL DEFAULT 'Seco',
          tire_compound TEXT NOT NULL DEFAULT '',
          front_pressure_cold TEXT NOT NULL DEFAULT '',
          rear_pressure_cold TEXT NOT NULL DEFAULT '',
          front_pressure_hot TEXT NOT NULL DEFAULT '',
          rear_pressure_hot TEXT NOT NULL DEFAULT '',
          front_suspension TEXT NOT NULL DEFAULT '',
          rear_suspension TEXT NOT NULL DEFAULT '',
          lap_time TEXT NOT NULL DEFAULT '',
          notes TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS app_vehicle_shares (
          vehicle_id TEXT NOT NULL REFERENCES app_vehicles(id) ON DELETE CASCADE,
          user_id TEXT NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          PRIMARY KEY (vehicle_id, user_id)
        );

        CREATE TABLE IF NOT EXISTS app_fuel_logs (
          id TEXT PRIMARY KEY,
          vehicle_id TEXT NOT NULL REFERENCES app_vehicles(id) ON DELETE CASCADE,
          fill_date TEXT NOT NULL,
          trip_km NUMERIC(10, 2) NOT NULL DEFAULT 0,
          odometer_km INTEGER NOT NULL DEFAULT 0,
          liters NUMERIC(10, 2) NOT NULL DEFAULT 0,
          price_per_liter NUMERIC(10, 3) NOT NULL DEFAULT 0,
          total_cost NUMERIC(10, 2) NOT NULL DEFAULT 0,
          fuel_type TEXT NOT NULL DEFAULT 'Gasolina 95',
          station TEXT NOT NULL DEFAULT '',
          full_tank BOOLEAN NOT NULL DEFAULT TRUE,
          notes TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS app_inventory (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          category TEXT NOT NULL DEFAULT 'fluidos',
          quantity NUMERIC(10, 2) NOT NULL DEFAULT 1,
          unit TEXT NOT NULL DEFAULT 'uds',
          min_quantity NUMERIC(10, 2) NOT NULL DEFAULT 0,
          location TEXT NOT NULL DEFAULT '',
          notes TEXT NOT NULL DEFAULT '',
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS idx_app_vehicles_user ON app_vehicles(user_id);
        CREATE INDEX IF NOT EXISTS idx_app_tasks_vehicle ON app_checklist_items(vehicle_id);
        CREATE INDEX IF NOT EXISTS idx_app_tasks_user ON app_checklist_items(user_id);
        CREATE INDEX IF NOT EXISTS idx_app_parts_vehicle ON app_parts(vehicle_id);
        CREATE INDEX IF NOT EXISTS idx_app_logs_vehicle ON app_maintenance_logs(vehicle_id);
        CREATE INDEX IF NOT EXISTS idx_app_reminders_vehicle ON app_reminders(vehicle_id);
        CREATE INDEX IF NOT EXISTS idx_app_setups_vehicle ON app_setups(vehicle_id);
        CREATE INDEX IF NOT EXISTS idx_app_fuel_vehicle ON app_fuel_logs(vehicle_id);
        CREATE INDEX IF NOT EXISTS idx_app_inventory_user ON app_inventory(user_id);

        ALTER TABLE app_maintenance_logs ALTER COLUMN mileage TYPE NUMERIC(12, 2);
        ALTER TABLE app_reminders ALTER COLUMN due_mileage TYPE NUMERIC(12, 2);
        ALTER TABLE app_fuel_logs ALTER COLUMN odometer_km TYPE NUMERIC(12, 2);
      `);

      // Auto-generate initial admin user on first deployment if no admin exists
      const existingAdmin = await pool.query(
        `SELECT id FROM app_users WHERE role = 'admin' OR username = $1 LIMIT 1`,
        [DEFAULT_ADMIN_USERNAME]
      );

      if (existingAdmin.rows.length === 0) {
        const adminId = crypto.randomUUID();
        const passwordHash = hashPassword(DEFAULT_ADMIN_PASSWORD);
        await pool.query(
          `INSERT INTO app_users (id, username, display_name, password_hash, role)
           VALUES ($1, $2, $3, $4, 'admin')
           ON CONFLICT (username) DO NOTHING`,
          [adminId, DEFAULT_ADMIN_USERNAME, "Administrador", passwordHash]
        );

        // Seed starter car & moto project for admin on first deploy
        const vehicleIdMap = new Map<string, string>();
        for (const v of DEMO_VEHICLES) {
          const newVid = crypto.randomUUID();
          vehicleIdMap.set(v.id, newVid);
          await pool.query(
            `INSERT INTO app_vehicles (id, user_id, type, make, model, year, trim_engine, mileage, nickname, notes)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
            [
              newVid,
              adminId,
              v.type,
              v.make,
              v.model,
              v.year,
              v.trim_engine,
              v.mileage,
              v.nickname,
              v.notes,
            ]
          );
        }

        for (const t of DEMO_TASKS) {
          const mappedVid = vehicleIdMap.get(t.vehicle_id);
          if (!mappedVid) continue;
          await pool.query(
            `INSERT INTO app_checklist_items
              (id, vehicle_id, user_id, title, description, category, priority, status, estimated_cost, parts_needed, ai_generated, sources, completed_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13)`,
            [
              crypto.randomUUID(),
              mappedVid,
              adminId,
              t.title,
              t.description,
              t.category,
              t.priority,
              t.status,
              t.estimated_cost,
              t.parts_needed,
              t.ai_generated,
              JSON.stringify(t.sources ?? []),
              t.completed_at ?? null,
            ]
          );
        }
      }
    })().catch((err) => {
      pgInitPromise = null;
      throw err;
    });
  }
  await pgInitPromise;
  return pool;
}

// Local file / memory fallback store (used when DATABASE_URL is not configured)
const LOCAL_DB_PATH = process.env.VERCEL
  ? path.join("/tmp", "pitcheck-db.json")
  : path.join(process.cwd(), "data", "pitcheck-db.json");

let memoryStore: LocalStore | null = null;

function createSeededLocalStore(): LocalStore {
  const adminId = crypto.randomUUID();
  const now = new Date().toISOString();
  const vehicleIdMap = new Map<string, string>();
  const vehicles = DEMO_VEHICLES.map((v) => {
    const id = crypto.randomUUID();
    vehicleIdMap.set(v.id, id);
    return { ...v, id, user_id: adminId, created_at: now };
  });
  const tasks = DEMO_TASKS.map((t) => ({
    ...t,
    id: crypto.randomUUID(),
    vehicle_id: vehicleIdMap.get(t.vehicle_id) ?? vehicles[0].id,
    user_id: adminId,
    created_at: now,
  }));

  return {
    users: [
      {
        id: adminId,
        username: DEFAULT_ADMIN_USERNAME,
        display_name: "Administrador",
        email: "",
        phone: "",
        location: "",
        bio: "",
        password_hash: hashPassword(DEFAULT_ADMIN_PASSWORD),
        role: "admin",
        created_at: now,
      },
    ],
    vehicles,
    tasks,
  };
}

function readLocalStore(): LocalStore {
  if (memoryStore) return memoryStore;
  try {
    if (fs.existsSync(LOCAL_DB_PATH)) {
      const raw = fs.readFileSync(LOCAL_DB_PATH, "utf8");
      const parsed = JSON.parse(raw) as LocalStore;
      if (parsed && Array.isArray(parsed.users)) {
        // Ensure admin exists even if file was manually edited
        if (
          !parsed.users.some(
            (u) => u.role === "admin" || u.username === DEFAULT_ADMIN_USERNAME
          )
        ) {
          parsed.users.unshift({
            id: crypto.randomUUID(),
            username: DEFAULT_ADMIN_USERNAME,
            display_name: "Administrador",
            email: "",
            phone: "",
            location: "",
            bio: "",
            password_hash: hashPassword(DEFAULT_ADMIN_PASSWORD),
            role: "admin",
            created_at: new Date().toISOString(),
          });
          writeLocalStore(parsed);
        }
        memoryStore = parsed;
        return memoryStore;
      }
    }
  } catch {
    // ignore read error and seed fresh
  }
  memoryStore = createSeededLocalStore();
  writeLocalStore(memoryStore);
  return memoryStore;
}

function writeLocalStore(store: LocalStore): void {
  memoryStore = store;
  try {
    const dir = path.dirname(LOCAL_DB_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(store, null, 2), "utf8");
  } catch {
    // In read-only environments fallback to memory only
  }
}

// ==================== USER OPERATIONS ====================

export async function findUserByUsername(username: string): Promise<DbUser | null> {
  const clean = username.trim().toLowerCase();
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    const res = await pool.query<DbUser>(
      `SELECT id, username, display_name, email, phone, location, bio, password_hash, role, created_at::text
       FROM app_users WHERE username = $1 LIMIT 1`,
      [clean]
    );
    return res.rows[0] ?? null;
  }
  const store = readLocalStore();
  return store.users.find((u) => u.username === clean) ?? null;
}

export async function findUserById(id: string): Promise<DbUser | null> {
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    const res = await pool.query<DbUser>(
      `SELECT id, username, display_name, email, phone, location, bio, password_hash, role, created_at::text
       FROM app_users WHERE id = $1 LIMIT 1`,
      [id]
    );
    return res.rows[0] ?? null;
  }
  const store = readLocalStore();
  return store.users.find((u) => u.id === id) ?? null;
}

export async function createUser(input: {
  username: string;
  password: string;
  displayName?: string;
  email?: string;
  phone?: string;
  location?: string;
  bio?: string;
  role?: UserRole;
}): Promise<PublicUser> {
  const cleanUsername = input.username.trim().toLowerCase();
  const displayName = (input.displayName || input.username).trim();
  const email = (input.email ?? "").trim();
  const phone = (input.phone ?? "").trim();
  const location = (input.location ?? "").trim();
  const bio = (input.bio ?? "").trim();
  const role: UserRole = input.role === "admin" ? "admin" : "user";
  const id = crypto.randomUUID();
  const passwordHash = hashPassword(input.password);
  const now = new Date().toISOString();

  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    await pool.query(
      `INSERT INTO app_users (id, username, display_name, email, phone, location, bio, password_hash, role)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [id, cleanUsername, displayName, email, phone, location, bio, passwordHash, role]
    );
    return {
      id,
      username: cleanUsername,
      displayName,
      email,
      phone,
      location,
      bio,
      role,
      createdAt: now,
    };
  }

  const store = readLocalStore();
  if (store.users.some((u) => u.username === cleanUsername)) {
    throw new Error("DUPLICATE_USERNAME");
  }
  store.users.push({
    id,
    username: cleanUsername,
    display_name: displayName,
    email,
    phone,
    location,
    bio,
    password_hash: passwordHash,
    role,
    created_at: now,
  });
  writeLocalStore(store);
  return {
    id,
    username: cleanUsername,
    displayName,
    email,
    phone,
    location,
    bio,
    role,
    createdAt: now,
  };
}

export async function listAllUsers(): Promise<PublicUser[]> {
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    const res = await pool.query<{
      id: string;
      username: string;
      display_name: string;
      email: string;
      phone: string;
      location: string;
      bio: string;
      role: UserRole;
      created_at: string;
      vehicle_count: string;
      task_count: string;
    }>(`
      SELECT
        u.id,
        u.username,
        u.display_name,
        u.email,
        u.phone,
        u.location,
        u.bio,
        u.role,
        u.created_at::text,
        (SELECT COUNT(*) FROM app_vehicles v WHERE v.user_id = u.id) AS vehicle_count,
        (SELECT COUNT(*) FROM app_checklist_items t WHERE t.user_id = u.id) AS task_count
      FROM app_users u
      ORDER BY u.created_at ASC
    `);
    return res.rows.map((r) => ({
      id: r.id,
      username: r.username,
      displayName: r.display_name,
      email: r.email ?? "",
      phone: r.phone ?? "",
      location: r.location ?? "",
      bio: r.bio ?? "",
      role: r.role,
      createdAt: r.created_at,
      vehicleCount: Number(r.vehicle_count) || 0,
      taskCount: Number(r.task_count) || 0,
    }));
  }

  const store = readLocalStore();
  return store.users.map((u) => ({
    id: u.id,
    username: u.username,
    displayName: u.display_name,
    email: u.email ?? "",
    phone: u.phone ?? "",
    location: u.location ?? "",
    bio: u.bio ?? "",
    role: u.role,
    createdAt: u.created_at,
    vehicleCount: store.vehicles.filter((v) => v.user_id === u.id).length,
    taskCount: store.tasks.filter((t) => t.user_id === u.id).length,
  }));
}

export interface UpdateUserPatch {
  username?: string;
  displayName?: string;
  email?: string;
  phone?: string;
  location?: string;
  bio?: string;
  role?: UserRole;
  password?: string;
}

export async function updateUserRecord(
  userId: string,
  patch: UpdateUserPatch
): Promise<PublicUser | null> {
  const cleanUsername =
    patch.username !== undefined ? patch.username.trim().toLowerCase() : undefined;

  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    if (cleanUsername !== undefined) {
      const dup = await pool.query(
        `SELECT id FROM app_users WHERE username = $1 AND id <> $2 LIMIT 1`,
        [cleanUsername, userId]
      );
      if (dup.rows.length > 0) {
        throw new Error("DUPLICATE_USERNAME");
      }
    }

    const sets: string[] = [];
    const values: unknown[] = [];
    let idx = 1;
    if (cleanUsername !== undefined) {
      sets.push(`username = $${idx++}`);
      values.push(cleanUsername);
    }
    if (patch.displayName !== undefined) {
      sets.push(`display_name = $${idx++}`);
      values.push(patch.displayName.trim());
    }
    if (patch.email !== undefined) {
      sets.push(`email = $${idx++}`);
      values.push(patch.email.trim());
    }
    if (patch.phone !== undefined) {
      sets.push(`phone = $${idx++}`);
      values.push(patch.phone.trim());
    }
    if (patch.location !== undefined) {
      sets.push(`location = $${idx++}`);
      values.push(patch.location.trim());
    }
    if (patch.bio !== undefined) {
      sets.push(`bio = $${idx++}`);
      values.push(patch.bio.trim());
    }
    if (patch.role !== undefined) {
      sets.push(`role = $${idx++}`);
      values.push(patch.role);
    }
    if (patch.password) {
      sets.push(`password_hash = $${idx++}`);
      values.push(hashPassword(patch.password));
    }

    if (sets.length > 0) {
      values.push(userId);
      const res = await pool.query(
        `UPDATE app_users SET ${sets.join(", ")} WHERE id = $${idx}`,
        values
      );
      if ((res.rowCount ?? 0) === 0) return null;
    }

    const updated = await findUserById(userId);
    return updated ? toPublicUser(updated) : null;
  }

  const store = readLocalStore();
  const user = store.users.find((u) => u.id === userId);
  if (!user) return null;

  if (cleanUsername !== undefined) {
    if (store.users.some((u) => u.username === cleanUsername && u.id !== userId)) {
      throw new Error("DUPLICATE_USERNAME");
    }
    user.username = cleanUsername;
  }
  if (patch.displayName !== undefined) user.display_name = patch.displayName.trim();
  if (patch.email !== undefined) user.email = patch.email.trim();
  if (patch.phone !== undefined) user.phone = patch.phone.trim();
  if (patch.location !== undefined) user.location = patch.location.trim();
  if (patch.bio !== undefined) user.bio = patch.bio.trim();
  if (patch.role !== undefined) user.role = patch.role;
  if (patch.password) user.password_hash = hashPassword(patch.password);
  writeLocalStore(store);
  return toPublicUser(user);
}

export async function countAdmins(): Promise<number> {
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    const res = await pool.query<{ cnt: string }>(
      `SELECT COUNT(*) AS cnt FROM app_users WHERE role = 'admin'`
    );
    return Number(res.rows[0]?.cnt ?? 0);
  }
  const store = readLocalStore();
  return store.users.filter((u) => u.role === "admin").length;
}

export async function deleteUserById(userId: string): Promise<boolean> {
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    const res = await pool.query(`DELETE FROM app_users WHERE id = $1`, [userId]);
    return (res.rowCount ?? 0) > 0;
  }
  const store = readLocalStore();
  const before = store.users.length;
  store.users = store.users.filter((u) => u.id !== userId);
  store.vehicles = store.vehicles.filter((v) => v.user_id !== userId);
  store.tasks = store.tasks.filter((t) => t.user_id !== userId);
  writeLocalStore(store);
  return store.users.length < before;
}

// ==================== GARAGE OPERATIONS ====================

export async function getUserGarage(userId: string): Promise<{
  vehicles: Vehicle[];
  tasks: ChecklistItem[];
}> {
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    const vRes = await pool.query(
      `SELECT v.id, v.type, v.make, v.model, v.year, v.trim_engine,
              v.mileage::float8 AS mileage,
              v.nickname, v.notes, v.photo_url, v.share_token, v.created_at::text,
              (v.user_id <> $1) AS is_shared,
              u.username AS owner_username
       FROM app_vehicles v
       JOIN app_users u ON u.id = v.user_id
       WHERE v.user_id = $1
          OR EXISTS (
            SELECT 1 FROM app_vehicle_shares s
            WHERE s.vehicle_id = v.id AND s.user_id = $1
          )
       ORDER BY v.created_at DESC`,
      [userId]
    );
    const vehicles = vRes.rows as Vehicle[];
    const vehicleIds = vehicles.map((v) => v.id);
    if (vehicleIds.length === 0) {
      return { vehicles: [], tasks: [] };
    }
    const tRes = await pool.query(
      `SELECT id, vehicle_id, title, description, category, priority, status,
              estimated_cost::float8 AS estimated_cost, parts_needed, ai_generated,
              sources, created_at::text, completed_at::text
       FROM app_checklist_items
       WHERE vehicle_id = ANY($1::text[])
       ORDER BY created_at DESC`,
      [vehicleIds]
    );
    return {
      vehicles,
      tasks: tRes.rows as ChecklistItem[],
    };
  }

  const store = readLocalStore();
  return {
    vehicles: store.vehicles
      .filter((v) => v.user_id === userId)
      .map(({ user_id: _u, ...rest }) => rest),
    tasks: store.tasks
      .filter((t) => t.user_id === userId)
      .map(({ user_id: _u, ...rest }) => rest),
  };
}

export async function createVehicleForUser(
  userId: string,
  input: Omit<Vehicle, "id" | "created_at">
): Promise<Vehicle> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const vehicle: Vehicle = { ...input, id, created_at: now };

  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    await pool.query(
      `INSERT INTO app_vehicles (id, user_id, type, make, model, year, trim_engine, mileage, nickname, notes, photo_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        id,
        userId,
        vehicle.type,
        vehicle.make,
        vehicle.model,
        vehicle.year,
        vehicle.trim_engine,
        vehicle.mileage,
        vehicle.nickname,
        vehicle.notes,
        vehicle.photo_url ?? "",
      ]
    );
    return vehicle;
  }

  const store = readLocalStore();
  store.vehicles.unshift({ ...vehicle, user_id: userId });
  writeLocalStore(store);
  return vehicle;
}

export async function updateVehicleForUser(
  userId: string,
  vehicleId: string,
  patch: Partial<
    Pick<
      Vehicle,
      | "type"
      | "make"
      | "model"
      | "year"
      | "photo_url"
      | "mileage"
      | "notes"
      | "nickname"
      | "trim_engine"
    >
  >
): Promise<boolean> {
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    const sets: string[] = [];
    const values: unknown[] = [];
    let idx = 1;
    if (patch.type !== undefined) {
      sets.push(`type = $${idx++}`);
      values.push(patch.type === "motorcycle" ? "motorcycle" : "car");
    }
    if (patch.make !== undefined) {
      sets.push(`make = $${idx++}`);
      values.push(patch.make.trim());
    }
    if (patch.model !== undefined) {
      sets.push(`model = $${idx++}`);
      values.push(patch.model.trim());
    }
    if (patch.year !== undefined) {
      sets.push(`year = $${idx++}`);
      values.push(Number(patch.year) || new Date().getFullYear());
    }
    if (patch.photo_url !== undefined) {
      sets.push(`photo_url = $${idx++}`);
      values.push(patch.photo_url);
    }
    if (patch.mileage !== undefined) {
      sets.push(`mileage = $${idx++}`);
      values.push(Math.max(0, Number(patch.mileage) || 0));
    }
    if (patch.notes !== undefined) {
      sets.push(`notes = $${idx++}`);
      values.push(patch.notes);
    }
    if (patch.nickname !== undefined) {
      sets.push(`nickname = $${idx++}`);
      values.push(patch.nickname);
    }
    if (patch.trim_engine !== undefined) {
      sets.push(`trim_engine = $${idx++}`);
      values.push(patch.trim_engine);
    }
    if (sets.length === 0) return true;
    values.push(vehicleId, userId);
    const res = await pool.query(
      `UPDATE app_vehicles SET ${sets.join(", ")} WHERE id = $${idx++} AND user_id = $${idx}`,
      values
    );
    return (res.rowCount ?? 0) > 0;
  }

  const store = readLocalStore();
  const v = store.vehicles.find((x) => x.id === vehicleId && x.user_id === userId);
  if (!v) return false;
  Object.assign(v, patch);
  writeLocalStore(store);
  return true;
}

export async function deleteVehicleForUser(
  userId: string,
  vehicleId: string
): Promise<boolean> {
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    const res = await pool.query(
      `DELETE FROM app_vehicles WHERE id = $1 AND user_id = $2`,
      [vehicleId, userId]
    );
    return (res.rowCount ?? 0) > 0;
  }

  const store = readLocalStore();
  const before = store.vehicles.length;
  store.vehicles = store.vehicles.filter(
    (v) => !(v.id === vehicleId && v.user_id === userId)
  );
  store.tasks = store.tasks.filter(
    (t) => !(t.vehicle_id === vehicleId && t.user_id === userId)
  );
  writeLocalStore(store);
  return store.vehicles.length < before;
}

export async function createTasksForUser(
  userId: string,
  items: Omit<ChecklistItem, "id" | "created_at">[]
): Promise<ChecklistItem[]> {
  const now = new Date().toISOString();
  const created: ChecklistItem[] = items.map((item) => ({
    ...item,
    id: crypto.randomUUID(),
    created_at: now,
  }));

  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    for (const t of created) {
      await pool.query(
        `INSERT INTO app_checklist_items
          (id, vehicle_id, user_id, title, description, category, priority, status, estimated_cost, parts_needed, ai_generated, sources, completed_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13)`,
        [
          t.id,
          t.vehicle_id,
          userId,
          t.title,
          t.description,
          t.category,
          t.priority,
          t.status,
          t.estimated_cost,
          t.parts_needed,
          t.ai_generated,
          JSON.stringify(t.sources ?? []),
          t.completed_at ?? null,
        ]
      );
    }
    return created;
  }

  const store = readLocalStore();
  for (const t of [...created].reverse()) {
    store.tasks.unshift({ ...t, user_id: userId });
  }
  writeLocalStore(store);
  return created;
}

export async function updateTaskForUser(
  userId: string,
  taskId: string,
  patch: Partial<ChecklistItem>
): Promise<boolean> {
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    const allowed: (keyof ChecklistItem)[] = [
      "title",
      "description",
      "category",
      "priority",
      "status",
      "estimated_cost",
      "parts_needed",
      "completed_at",
    ];
    const sets: string[] = [];
    const values: unknown[] = [];
    let idx = 1;
    for (const key of allowed) {
      if (key in patch) {
        sets.push(`${key} = $${idx++}`);
        values.push(patch[key] ?? null);
      }
    }
    if (sets.length === 0) return true;
    values.push(taskId, userId);
    const res = await pool.query(
      `UPDATE app_checklist_items SET ${sets.join(", ")} WHERE id = $${idx++} AND user_id = $${idx}`,
      values
    );
    return (res.rowCount ?? 0) > 0;
  }

  const store = readLocalStore();
  const idx = store.tasks.findIndex(
    (t) => t.id === taskId && t.user_id === userId
  );
  if (idx === -1) return false;
  store.tasks[idx] = { ...store.tasks[idx], ...patch };
  writeLocalStore(store);
  return true;
}

export async function deleteTaskForUser(
  userId: string,
  taskId: string
): Promise<boolean> {
  if (getConnectionString()) {
    const pool = await ensurePostgresReady();
    const res = await pool.query(
      `DELETE FROM app_checklist_items WHERE id = $1 AND user_id = $2`,
      [taskId, userId]
    );
    return (res.rowCount ?? 0) > 0;
  }

  const store = readLocalStore();
  const before = store.tasks.length;
  store.tasks = store.tasks.filter(
    (t) => !(t.id === taskId && t.user_id === userId)
  );
  writeLocalStore(store);
  return store.tasks.length < before;
}
