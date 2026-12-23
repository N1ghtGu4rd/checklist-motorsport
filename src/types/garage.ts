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
