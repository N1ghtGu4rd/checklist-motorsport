export type VehicleType = "car" | "motorcycle";

export type TaskStatus = "todo" | "in_progress" | "done";

export type TaskPriority = "critical" | "high" | "medium" | "low";

export type TaskCategory =
  | "motor"
  | "frenos"
  | "suspension"
  | "transmision"
  | "electrica"
  | "fluidos"
  | "neumaticos"
  | "carroceria"
  | "itv"
  | "otros";

export interface GroundingSource {
  title: string;
  url: string;
}

export interface Vehicle {
  id: string;
  type: VehicleType;
  make: string;
  model: string;
  year: number;
  trim_engine: string;
  mileage: number;
  nickname: string;
  notes: string;
  photo_url?: string;
  share_token?: string | null;
  is_shared?: boolean;
  owner_username?: string;
  created_at: string;
}

export interface ChecklistItem {
  id: string;
  vehicle_id: string;
  title: string;
  description: string;
  category: TaskCategory;
  priority: TaskPriority;
  status: TaskStatus;
  estimated_cost: number;
  parts_needed: string;
  ai_generated: boolean;
  sources?: GroundingSource[];
  created_at: string;
  completed_at?: string | null;
}

export interface AiSuggestedTask {
  title: string;
  description: string;
  category: TaskCategory;
  priority: TaskPriority;
  estimated_cost: number;
  parts_needed: string;
}

export interface AiMechanicResponse {
  summary: string;
  tasks: AiSuggestedTask[];
  sources: GroundingSource[];
  mode: "gemini-live" | "demo";
  warning?: string;
}

// ==================== TECHNICAL SPECS ====================
export type SpecConfidence = "verified" | "owner_verified" | "unverified";

export interface SpecEntry {
  key: string;
  label: string;
  value: string;
  notes: string;
  confidence: SpecConfidence;
  source_url?: string;
}

export interface VehicleSpecsRecord {
  vehicle_id: string;
  entries: SpecEntry[];
  sources: GroundingSource[];
  updated_at: string;
}

// ==================== PARTS / SPARE PARTS ====================
export type PartStatus = "to_find" | "ordered" | "in_garage" | "installed";

export interface PartItem {
  id: string;
  vehicle_id: string;
  name: string;
  oem_ref: string;
  supplier: string;
  buy_url: string;
  status: PartStatus;
  quantity: number;
  estimated_cost: number;
  actual_cost: number;
  notes: string;
  created_at: string;
}

export const PART_STATUS_META: Record<
  PartStatus,
  { label: string; badge: string; next?: PartStatus; nextLabel?: string }
> = {
  to_find: {
    label: "Por buscar",
    badge: "bg-slate-800 text-slate-300 border-slate-700",
    next: "ordered",
    nextLabel: "Marcar Pedido",
  },
  ordered: {
    label: "Pedido",
    badge: "bg-sky-500/15 text-sky-300 border-sky-500/40",
    next: "in_garage",
    nextLabel: "En garaje",
  },
  in_garage: {
    label: "En garaje",
    badge: "bg-amber-500/15 text-amber-300 border-amber-500/40",
    next: "installed",
    nextLabel: "Marcar Montado",
  },
  installed: {
    label: "Montado",
    badge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
    next: "to_find",
    nextLabel: "Reiniciar",
  },
};

// ==================== MAINTENANCE BOOK & REMINDERS ====================
export interface MaintenanceLog {
  id: string;
  vehicle_id: string;
  title: string;
  category: TaskCategory;
  service_date: string; // YYYY-MM-DD
  mileage: number;
  cost: number;
  workshop: string;
  notes: string;
  created_at: string;
}

export interface MaintenanceReminder {
  id: string;
  vehicle_id: string;
  title: string;
  due_date: string | null; // YYYY-MM-DD
  due_mileage: number | null;
  notes: string;
  completed: boolean;
  created_at: string;
}

// ==================== TRACK / ROAD SETUPS ====================
export interface VehicleSetup {
  id: string;
  vehicle_id: string;
  name: string;
  conditions: string; // Seco, Lluvia, Circuito, Montaña
  tire_compound: string;
  front_pressure_cold: string;
  rear_pressure_cold: string;
  front_pressure_hot: string;
  rear_pressure_hot: string;
  front_suspension: string;
  rear_suspension: string;
  lap_time: string;
  notes: string;
  created_at: string;
}

export interface VehicleCollaborator {
  user_id: string;
  username: string;
  display_name: string;
  created_at: string;
}

// ==================== FUEL & CONSUMPTION LOGS ====================
export interface FuelLog {
  id: string;
  vehicle_id: string;
  fill_date: string; // YYYY-MM-DD
  trip_km: number; // Kilómetros parciales
  odometer_km: number; // Kilometraje total opcional
  liters: number;
  price_per_liter: number;
  total_cost: number;
  fuel_type: string; // Diésel, Diésel+, Gasolina 95, Gasolina 98...
  station: string;
  full_tank: boolean;
  notes: string;
  created_at: string;
}

// ==================== GARAGE INVENTORY ====================
export type InventoryCategory =
  | "fluidos"
  | "filtros"
  | "frenos"
  | "limpieza"
  | "herramientas"
  | "otros";

export interface InventoryItem {
  id: string;
  name: string;
  category: InventoryCategory;
  quantity: number;
  unit: string; // L, ml, uds, botes, kits
  min_quantity: number;
  location: string;
  notes: string;
  updated_at: string;
}

export const INVENTORY_CATEGORY_META: Record<
  InventoryCategory,
  { label: string; badge: string }
> = {
  fluidos: {
    label: "Aceites y Fluidos",
    badge: "bg-cyan-500/15 text-cyan-300 border-cyan-500/35",
  },
  filtros: {
    label: "Filtros y Bujías",
    badge: "bg-amber-500/15 text-amber-300 border-amber-500/35",
  },
  frenos: {
    label: "Frenos / Transmisión",
    badge: "bg-orange-500/15 text-orange-300 border-orange-500/35",
  },
  limpieza: {
    label: "Limpieza / Detailing",
    badge: "bg-purple-500/15 text-purple-300 border-purple-500/35",
  },
  herramientas: {
    label: "Herramientas",
    badge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/35",
  },
  otros: {
    label: "Tornillería / Otros",
    badge: "bg-slate-500/15 text-slate-300 border-slate-500/35",
  },
};

export const CATEGORY_META: Record<
  TaskCategory,
  { label: string; color: string; bg: string }
> = {
  motor: { label: "Motor", color: "text-rose-400", bg: "bg-rose-500/15 border-rose-500/30" },
  frenos: { label: "Frenos", color: "text-red-400", bg: "bg-red-500/15 border-red-500/30" },
  suspension: { label: "Suspensión", color: "text-amber-400", bg: "bg-amber-500/15 border-amber-500/30" },
  transmision: { label: "Transmisión", color: "text-orange-400", bg: "bg-orange-500/15 border-orange-500/30" },
  electrica: { label: "Eléctrica", color: "text-yellow-300", bg: "bg-yellow-500/15 border-yellow-500/30" },
  fluidos: { label: "Fluidos y Filtros", color: "text-cyan-400", bg: "bg-cyan-500/15 border-cyan-500/30" },
  neumaticos: { label: "Neumáticos", color: "text-indigo-400", bg: "bg-indigo-500/15 border-indigo-500/30" },
  carroceria: { label: "Chasis / Carrocería", color: "text-purple-400", bg: "bg-purple-500/15 border-purple-500/30" },
  itv: { label: "ITV / Documentación", color: "text-emerald-400", bg: "bg-emerald-500/15 border-emerald-500/30" },
  otros: { label: "Otros", color: "text-slate-300", bg: "bg-slate-500/15 border-slate-500/30" },
};

export const PRIORITY_META: Record<
  TaskPriority,
  { label: string; dot: string; badge: string }
> = {
  critical: {
    label: "Crítica",
    dot: "bg-rose-500",
    badge: "bg-rose-500/20 text-rose-300 border-rose-500/40",
  },
  high: {
    label: "Alta",
    dot: "bg-amber-500",
    badge: "bg-amber-500/20 text-amber-300 border-amber-500/40",
  },
  medium: {
    label: "Media",
    dot: "bg-sky-500",
    badge: "bg-sky-500/20 text-sky-300 border-sky-500/40",
  },
  low: {
    label: "Baja",
    dot: "bg-slate-400",
    badge: "bg-slate-500/20 text-slate-300 border-slate-500/40",
  },
};

export const STATUS_META: Record<
  TaskStatus,
  { label: string; badge: string }
> = {
  todo: {
    label: "Por hacer",
    badge: "bg-slate-800 text-slate-300 border-slate-700",
  },
  in_progress: {
    label: "En progreso",
    badge: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  },
  done: {
    label: "Completado",
    badge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
  },
};
