"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Bike,
  BookOpen,
  Car,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Edit3,
  FileDown,
  Gauge,
  Kanban,
  ListChecks,
  Loader2,
  LogOut,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Share2,
  Shield,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  User,
  Wifi,
  WifiOff,
  Wrench,
} from "lucide-react";
import {
  CATEGORY_META,
  ChecklistItem,
  MaintenanceLog,
  MaintenanceReminder,
  PRIORITY_META,
  PartItem,
  STATUS_META,
  TaskCategory,
  TaskPriority,
  TaskStatus,
  Vehicle,
  VehicleSetup,
  VehicleSpecsRecord,
} from "@/types/garage";
import { AddVehicleModal } from "./AddVehicleModal";
import { AddTaskModal } from "./AddTaskModal";
import { AiAssistantDrawer } from "./AiAssistantDrawer";
import { AuthenticatedUser, LoginScreen } from "./LoginScreen";
import { AdminUsersModal } from "./AdminUsersModal";
import { ProfileModal } from "./ProfileModal";
import { VehicleSpecsTab } from "./VehicleSpecsTab";
import { PartsManagerTab } from "./PartsManagerTab";
import { MaintenanceBookTab } from "./MaintenanceBookTab";
import { SetupsTab } from "./SetupsTab";
import { ShareVehicleModal } from "./ShareVehicleModal";
import { exportVehicleDossierPdf } from "@/lib/export-dossier";
import {
  clearOfflineData,
  enqueueSyncOperation,
  flushSyncQueue,
  listSyncQueue,
  loadOfflineSnapshot,
  saveOfflineSnapshot,
} from "@/lib/offline-db";

const NEXT_STATUS: Record<TaskStatus, TaskStatus> = {
  todo: "in_progress",
  in_progress: "done",
  done: "todo",
};

const PRIORITY_ORDER: Record<TaskPriority, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

export function GarageApp() {
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [storageMode, setStorageMode] = useState<string>("local-file");

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [tasks, setTasks] = useState<ChecklistItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [vehicleTypeFilter, setVehicleTypeFilter] = useState<
    "all" | "car" | "motorcycle"
  >("all");

  // Task Filters & View
  const [statusFilter, setStatusFilter] = useState<"all" | TaskStatus>("all");
  const [categoryFilter, setCategoryFilter] = useState<"all" | TaskCategory>(
    "all"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"list" | "kanban">("list");

  // Modals & Drawers
  const [addVehicleOpen, setAddVehicleOpen] = useState(false);
  const [addTaskOpen, setAddTaskOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<ChecklistItem | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  // Active Vehicle Sub-Tabs & Module Data
  const [activeTab, setActiveTab] = useState<
    "checklist" | "specs" | "parts" | "maintenance" | "setups"
  >("checklist");
  const [moduleLoading, setModuleLoading] = useState(false);
  const [vehicleSpecs, setVehicleSpecs] = useState<VehicleSpecsRecord | null>(
    null
  );
  const [vehicleParts, setVehicleParts] = useState<PartItem[]>([]);
  const [vehicleLogs, setVehicleLogs] = useState<MaintenanceLog[]>([]);
  const [vehicleReminders, setVehicleReminders] = useState<
    MaintenanceReminder[]
  >([]);
  const [vehicleSetups, setVehicleSetups] = useState<VehicleSetup[]>([]);

  // Offline & Sync State
  const [isOnline, setIsOnline] = useState(true);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);

  const loadGarage = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/garage");
      if (res.status === 401) {
        setUser(null);
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as {
          vehicles: Vehicle[];
          tasks: ChecklistItem[];
        };
        const nextVehicles = data.vehicles ?? [];
        const nextTasks = data.tasks ?? [];
        setVehicles(nextVehicles);
        setTasks(nextTasks);
        await saveOfflineSnapshot({ vehicles: nextVehicles, tasks: nextTasks });
        setSelectedVehicleId((prev) => {
          if (prev && nextVehicles.some((v) => v.id === prev)) return prev;
          return nextVehicles[0]?.id ?? null;
        });
      }
    } catch {
      // Offline fallback: load last snapshot from IndexedDB
      const snap = await loadOfflineSnapshot();
      setVehicles(snap.vehicles);
      setTasks(snap.tasks);
      setSelectedVehicleId((prev) => {
        if (prev && snap.vehicles.some((v) => v.id === prev)) return prev;
        return snap.vehicles[0]?.id ?? null;
      });
    } finally {
      setLoading(false);
    }
  }, []);

  const syncPendingAndRefresh = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    setIsSyncing(true);
    try {
      const result = await flushSyncQueue();
      setPendingSyncCount(result.remaining);
      if (result.authExpired) {
        setUser(null);
        return;
      }
      if (result.synced > 0) {
        await loadGarage();
      }
    } finally {
      setIsSyncing(false);
    }
  }, [loadGarage]);

  // Listen to browser online/offline transitions
  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsOnline(navigator.onLine);

    const handleOnline = () => {
      setIsOnline(true);
      syncPendingAndRefresh();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [syncPendingAndRefresh]);

  useEffect(() => {
    (async () => {
      try {
        const queued = await listSyncQueue();
        setPendingSyncCount(queued.length);

        if (typeof navigator !== "undefined" && !navigator.onLine) {
          const snap = await loadOfflineSnapshot();
          if (snap.user) {
            setUser(snap.user);
            setVehicles(snap.vehicles);
            setTasks(snap.tasks);
            setSelectedVehicleId(snap.vehicles[0]?.id ?? null);
          }
          return;
        }

        const res = await fetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          setUser(data.user ?? null);
          setStorageMode(data.storageMode ?? "local-file");
          if (data.user) {
            await saveOfflineSnapshot({ user: data.user });
            if (queued.length > 0) {
              const syncRes = await flushSyncQueue();
              setPendingSyncCount(syncRes.remaining);
            }
            await loadGarage();
          }
        }
      } catch {
        // Network unreachable even if navigator.onLine is true (poor signal)
        setIsOnline(false);
        const snap = await loadOfflineSnapshot();
        if (snap.user) {
          setUser(snap.user);
          setVehicles(snap.vehicles);
          setTasks(snap.tasks);
          setSelectedVehicleId(snap.vehicles[0]?.id ?? null);
        }
      } finally {
        setAuthChecked(true);
      }
    })();
  }, [loadGarage]);

  const filteredVehicles = useMemo(() => {
    if (vehicleTypeFilter === "all") return vehicles;
    return vehicles.filter((v) => v.type === vehicleTypeFilter);
  }, [vehicles, vehicleTypeFilter]);

  const activeVehicle = useMemo(
    () =>
      vehicles.find((v) => v.id === selectedVehicleId) ?? vehicles[0] ?? null,
    [vehicles, selectedVehicleId]
  );

  // Load Specs, Parts, Maintenance Book & Setups for the active vehicle (with offline localStorage cache)
  useEffect(() => {
    const vid = activeVehicle?.id;
    if (!vid || !user) {
      setVehicleSpecs(null);
      setVehicleParts([]);
      setVehicleLogs([]);
      setVehicleReminders([]);
      setVehicleSetups([]);
      return;
    }

    const cacheKey = `pitcheck_mod_${vid}`;
    let cancelled = false;
    setModuleLoading(true);

    (async () => {
      try {
        if (vid.startsWith("offline-") || (typeof navigator !== "undefined" && !navigator.onLine)) {
          throw new Error("offline");
        }
        const [sRes, pRes, mRes, stRes] = await Promise.all([
          fetch(`/api/vehicles/${vid}/specs`),
          fetch(`/api/vehicles/${vid}/parts`),
          fetch(`/api/vehicles/${vid}/maintenance`),
          fetch(`/api/vehicles/${vid}/setups`),
        ]);
        if (cancelled) return;
        const specsData = sRes.ok ? (await sRes.json()).specs ?? null : null;
        const partsData = pRes.ok ? (await pRes.json()).parts ?? [] : [];
        const maintData = mRes.ok
          ? await mRes.json()
          : { logs: [], reminders: [] };
        const setupsData = stRes.ok ? (await stRes.json()).setups ?? [] : [];

        setVehicleSpecs(specsData);
        setVehicleParts(partsData);
        setVehicleLogs(maintData.logs ?? []);
        setVehicleReminders(maintData.reminders ?? []);
        setVehicleSetups(setupsData);

        try {
          window.localStorage.setItem(
            cacheKey,
            JSON.stringify({
              specs: specsData,
              parts: partsData,
              logs: maintData.logs ?? [],
              reminders: maintData.reminders ?? [],
              setups: setupsData,
            })
          );
        } catch {
          // ignore quota
        }
      } catch {
        if (cancelled) return;
        try {
          const raw = window.localStorage.getItem(cacheKey);
          if (raw) {
            const parsed = JSON.parse(raw);
            setVehicleSpecs(parsed.specs ?? null);
            setVehicleParts(parsed.parts ?? []);
            setVehicleLogs(parsed.logs ?? []);
            setVehicleReminders(parsed.reminders ?? []);
            setVehicleSetups(parsed.setups ?? []);
          } else {
            setVehicleSpecs(null);
            setVehicleParts([]);
            setVehicleLogs([]);
            setVehicleReminders([]);
            setVehicleSetups([]);
          }
        } catch {
          // ignore
        }
      } finally {
        if (!cancelled) setModuleLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeVehicle?.id, user]);

  const vehicleTasks = useMemo(() => {
    if (!activeVehicle) return [];
    return tasks.filter((t) => t.vehicle_id === activeVehicle.id);
  }, [tasks, activeVehicle]);

  const visibleTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vehicleTasks
      .filter((t) => {
        if (statusFilter !== "all" && t.status !== statusFilter) return false;
        if (categoryFilter !== "all" && t.category !== categoryFilter)
          return false;
        if (
          q &&
          !t.title.toLowerCase().includes(q) &&
          !t.description.toLowerCase().includes(q) &&
          !t.parts_needed.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Keep completed tasks at the bottom in list view
        const aDone = a.status === "done" ? 1 : 0;
        const bDone = b.status === "done" ? 1 : 0;
        if (aDone !== bDone) return aDone - bDone;

        // Sort strictly by priority: Crítica -> Alta -> Media -> Baja
        const prioDiff =
          (PRIORITY_ORDER[a.priority] ?? 99) -
          (PRIORITY_ORDER[b.priority] ?? 99);
        if (prioDiff !== 0) return prioDiff;

        // Tie-breaker: newest first
        return (
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      });
  }, [vehicleTasks, statusFilter, categoryFilter, searchQuery]);

  const stats = useMemo(() => {
    const total = vehicleTasks.length;
    const todo = vehicleTasks.filter((t) => t.status === "todo").length;
    const inProgress = vehicleTasks.filter(
      (t) => t.status === "in_progress"
    ).length;
    const done = vehicleTasks.filter((t) => t.status === "done").length;
    const progress = total > 0 ? Math.round((done / total) * 100) : 0;
    const totalCost = vehicleTasks.reduce(
      (sum, t) => sum + (Number(t.estimated_cost) || 0),
      0
    );
    return { total, todo, inProgress, done, progress, totalCost };
  }, [vehicleTasks]);

  function getVehicleProgress(vehicleId: string) {
    const list = tasks.filter((t) => t.vehicle_id === vehicleId);
    if (list.length === 0) return { done: 0, total: 0, pct: 0 };
    const done = list.filter((t) => t.status === "done").length;
    return {
      done,
      total: list.length,
      pct: Math.round((done / list.length) * 100),
    };
  }

  async function handleLogout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore if offline
    }
    await clearOfflineData();
    setPendingSyncCount(0);
    setUser(null);
    setVehicles([]);
    setTasks([]);
    setSelectedVehicleId(null);
  }

  async function handleCreateVehicle(
    payload: Omit<Vehicle, "id" | "created_at">
  ) {
    const tempId = `offline-v-${crypto.randomUUID()}`;
    const optimistic: Vehicle = {
      ...payload,
      id: tempId,
      created_at: new Date().toISOString(),
    };

    const nextVehicles = [optimistic, ...vehicles];
    setVehicles(nextVehicles);
    setSelectedVehicleId(tempId);
    await saveOfflineSnapshot({ vehicles: nextVehicles });

    if (isOnline) {
      try {
        const res = await fetch("/api/vehicles", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const { vehicle } = (await res.json()) as { vehicle: Vehicle };
          setVehicles((prev) => {
            const replaced = prev.map((v) => (v.id === tempId ? vehicle : v));
            saveOfflineSnapshot({ vehicles: replaced });
            return replaced;
          });
          setSelectedVehicleId((prev) => (prev === tempId ? vehicle.id : prev));
          return;
        }
      } catch {
        setIsOnline(false);
      }
    }

    const count = await enqueueSyncOperation({
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      type: "create_vehicle",
      tempId,
      payload,
    });
    setPendingSyncCount(count);
  }

  async function handleDeleteVehicle(vehicle: Vehicle) {
    if (
      !window.confirm(
        `¿Eliminar ${vehicle.make} ${vehicle.model} y toda su checklist?`
      )
    ) {
      return;
    }

    const nextVehicles = vehicles.filter((v) => v.id !== vehicle.id);
    const nextTasks = tasks.filter((t) => t.vehicle_id !== vehicle.id);
    setVehicles(nextVehicles);
    setTasks(nextTasks);
    if (selectedVehicleId === vehicle.id) {
      setSelectedVehicleId(nextVehicles[0]?.id ?? null);
    }
    await saveOfflineSnapshot({ vehicles: nextVehicles, tasks: nextTasks });

    if (isOnline && !vehicle.id.startsWith("offline-")) {
      try {
        const res = await fetch(`/api/vehicles/${vehicle.id}`, {
          method: "DELETE",
        });
        if (res.ok) return;
      } catch {
        setIsOnline(false);
      }
    }

    const count = await enqueueSyncOperation({
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      type: "delete_vehicle",
      vehicleId: vehicle.id,
    });
    setPendingSyncCount(count);
  }

  async function handleSaveTask(
    payload: Omit<ChecklistItem, "id" | "created_at">,
    existingId?: string
  ) {
    if (existingId) {
      const nextTasks = tasks.map((t) =>
        t.id === existingId ? { ...t, ...payload } : t
      );
      setTasks(nextTasks);
      await saveOfflineSnapshot({ tasks: nextTasks });

      if (isOnline && !existingId.startsWith("offline-")) {
        try {
          const res = await fetch(`/api/tasks/${existingId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          if (res.ok) return;
        } catch {
          setIsOnline(false);
        }
      }

      const count = await enqueueSyncOperation({
        id: crypto.randomUUID(),
        createdAt: Date.now(),
        type: "update_task",
        taskId: existingId,
        patch: payload,
      });
      setPendingSyncCount(count);
    } else {
      await handleAddAiTasks([payload]);
    }
  }

  async function handleAddAiTasks(
    items: Omit<ChecklistItem, "id" | "created_at">[]
  ) {
    const now = new Date().toISOString();
    const tempIds = items.map(() => `offline-t-${crypto.randomUUID()}`);
    const optimistic: ChecklistItem[] = items.map((item, i) => ({
      ...item,
      id: tempIds[i],
      created_at: now,
    }));

    const nextTasks = [...optimistic, ...tasks];
    setTasks(nextTasks);
    await saveOfflineSnapshot({ tasks: nextTasks });

    const hasOfflineVehicle = items.some((i) =>
      i.vehicle_id.startsWith("offline-")
    );
    if (isOnline && !hasOfflineVehicle) {
      try {
        const res = await fetch("/api/tasks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items }),
        });
        if (res.ok) {
          const { tasks: created } = (await res.json()) as {
            tasks: ChecklistItem[];
          };
          setTasks((prev) => {
            const tempSet = new Set(tempIds);
            const replaced = [...created, ...prev.filter((t) => !tempSet.has(t.id))];
            saveOfflineSnapshot({ tasks: replaced });
            return replaced;
          });
          return;
        }
      } catch {
        setIsOnline(false);
      }
    }

    const count = await enqueueSyncOperation({
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      type: "create_tasks",
      tempIds,
      items,
    });
    setPendingSyncCount(count);
  }

  async function handleChangeStatus(
    task: ChecklistItem,
    nextStatus: TaskStatus
  ) {
    const patch: Partial<ChecklistItem> = {
      status: nextStatus,
      completed_at: nextStatus === "done" ? new Date().toISOString() : null,
    };
    const nextTasks = tasks.map((t) =>
      t.id === task.id ? { ...t, ...patch } : t
    );
    setTasks(nextTasks);
    await saveOfflineSnapshot({ tasks: nextTasks });

    if (isOnline && !task.id.startsWith("offline-")) {
      try {
        const res = await fetch(`/api/tasks/${task.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
        if (res.ok) return;
      } catch {
        setIsOnline(false);
      }
    }

    const count = await enqueueSyncOperation({
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      type: "update_task",
      taskId: task.id,
      patch,
    });
    setPendingSyncCount(count);
  }

  async function handleDeleteTask(taskId: string) {
    const nextTasks = tasks.filter((t) => t.id !== taskId);
    setTasks(nextTasks);
    await saveOfflineSnapshot({ tasks: nextTasks });

    if (isOnline && !taskId.startsWith("offline-")) {
      try {
        const res = await fetch(`/api/tasks/${taskId}`, { method: "DELETE" });
        if (res.ok) return;
      } catch {
        setIsOnline(false);
      }
    }

    const count = await enqueueSyncOperation({
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      type: "delete_task",
      taskId,
    });
    setPendingSyncCount(count);
  }

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#090b10] text-slate-400">
        <Loader2 className="mr-2.5 h-5 w-5 animate-spin text-rose-500" />
        <span className="text-sm">Cargando PitCheck Motorsport...</span>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        onSuccess={async (loggedUser, mode) => {
          setUser(loggedUser);
          setStorageMode(mode);
          await saveOfflineSnapshot({ user: loggedUser });
          await loadGarage();
        }}
      />
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#090b10] text-slate-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#1d2333] bg-[#0c0f17]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-rose-600 to-rose-800 shadow-lg shadow-rose-600/20">
              <Wrench className="h-4.5 w-4.5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-white">
                  PitCheck <span className="text-rose-500">Motorsport</span>
                </h1>
                <span className="hidden rounded-md border border-rose-500/30 bg-rose-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-300 sm:inline-block">
                  GARAGE IA
                </span>
              </div>
              <p className="hidden text-[11px] text-slate-400 sm:block">
                Sesión activa:{" "}
                <span className="text-slate-200">{user.displayName}</span> (
                <span className="font-mono">@{user.username}</span>)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Offline / Sync Status Pill */}
            {!isOnline ? (
              <span
                title="Guardando cambios en local (IndexedDB). Se sincronizarán al recuperar cobertura."
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200"
              >
                <WifiOff className="h-3.5 w-3.5 text-amber-400" />
                <span className="hidden sm:inline">Sin cobertura</span>
                {pendingSyncCount > 0 && (
                  <span className="rounded bg-amber-500/30 px-1 font-mono text-[10px]">
                    {pendingSyncCount}
                  </span>
                )}
              </span>
            ) : isSyncing ? (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-sky-200">
                <RefreshCw className="h-3.5 w-3.5 animate-spin text-sky-400" />
                <span className="hidden sm:inline">Sincronizando...</span>
              </span>
            ) : pendingSyncCount > 0 ? (
              <button
                onClick={syncPendingAndRefresh}
                title="Sincronizar cambios locales pendientes"
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Sincronizar ({pendingSyncCount})</span>
              </button>
            ) : (
              <span
                title="Conectado y sincronizado (modo offline PWA listo)"
                className="hidden items-center gap-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-medium text-emerald-300 md:inline-flex"
              >
                <Wifi className="h-3.5 w-3.5 text-emerald-400" />
                <span>En línea</span>
              </span>
            )}

            <button
              onClick={() => setProfileOpen(true)}
              title="Gestionar mi perfil"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#232a3d] bg-[#121622] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:text-white"
            >
              <User className="h-3.5 w-3.5 text-rose-400" />
              <span className="hidden sm:inline">Mi perfil</span>
            </button>

            <ShareVehicleModal
        open={shareOpen}
        vehicle={activeVehicle}
        onClose={() => setShareOpen(false)}
      />

      {user.role === "admin" && (
              <button
                onClick={() => setAdminOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/20"
              >
                <Shield className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Panel Admin</span>
              </button>
            )}

            <button
              onClick={() => setAddVehicleOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-500"
            >
              <Plus className="h-4 w-4" />
              <span>Añadir vehículo</span>
            </button>

            <button
              onClick={handleLogout}
              title="Cerrar sesión"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#232a3d] bg-[#121622] px-2.5 py-1.5 text-xs text-slate-300 transition hover:border-slate-600 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
        {/* Left Column: Garage Vehicle List */}
        <aside className="space-y-4 lg:col-span-4 xl:col-span-3">
          <div className="rounded-2xl border border-[#1f2638] bg-[#10141f] p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Mi Garaje ({vehicles.length})
              </h2>
              <div className="flex rounded-lg bg-[#090c13] p-0.5 text-[11px]">
                {(["all", "car", "motorcycle"] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setVehicleTypeFilter(t)}
                    className={`rounded-md px-2 py-1 font-medium transition ${
                      vehicleTypeFilter === t
                        ? "bg-[#1d2436] text-white"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {t === "all" ? "Todos" : t === "car" ? "Coches" : "Motos"}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="py-8 text-center text-xs text-slate-500">
                Cargando garaje...
              </div>
            ) : filteredVehicles.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#273047] py-8 text-center">
                <p className="text-xs text-slate-400">
                  No hay vehículos en esta vista.
                </p>
                <button
                  onClick={() => setAddVehicleOpen(true)}
                  className="mt-3 inline-flex items-center gap-1 rounded-lg bg-rose-600/20 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-600/30"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Añadir vehículo
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredVehicles.map((v) => {
                  const selected = activeVehicle?.id === v.id;
                  const prog = getVehicleProgress(v.id);
                  return (
                    <div
                      key={v.id}
                      onClick={() => setSelectedVehicleId(v.id)}
                      className={`group cursor-pointer rounded-xl border p-3.5 transition ${
                        selected
                          ? "border-rose-500/70 bg-gradient-to-br from-rose-500/15 to-[#141928] shadow-md"
                          : "border-[#1f2638] bg-[#131826] hover:border-[#2e3852]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                              selected
                                ? "bg-rose-600 text-white"
                                : "bg-[#1c2234] text-slate-300"
                            }`}
                          >
                            {v.type === "motorcycle" ? (
                              <Bike className="h-4.5 w-4.5" />
                            ) : (
                              <Car className="h-4.5 w-4.5" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate text-sm font-semibold text-white">
                                {v.make} {v.model}
                              </p>
                              {v.is_shared && (
                                <span className="shrink-0 rounded bg-sky-500/20 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-sky-300">
                                  Compartido
                                </span>
                              )}
                            </div>
                            <p className="truncate text-[11px] text-slate-400">
                              {v.year}
                              {v.trim_engine ? ` · ${v.trim_engine}` : ""}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteVehicle(v);
                          }}
                          title="Eliminar vehículo"
                          className="rounded-md p-1 text-slate-500 opacity-0 transition hover:bg-rose-500/20 hover:text-rose-400 group-hover:opacity-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* Progress Mini Bar */}
                      <div className="mt-3">
                        <div className="mb-1 flex items-center justify-between text-[11px]">
                          <span className="text-slate-400">
                            {prog.done}/{prog.total} tareas
                          </span>
                          <span className="font-mono font-semibold text-slate-200">
                            {prog.pct}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0a0d14]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-rose-500 to-emerald-400 transition-all duration-300"
                            style={{ width: `${prog.pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>

        {/* Right Column: Active Vehicle & Checklist */}
        <main className="space-y-5 lg:col-span-8 xl:col-span-9">
          {!activeVehicle ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#273047] bg-[#10141f] py-20 text-center">
              <Wrench className="mb-3 h-10 w-10 text-rose-500" />
              <h2 className="text-lg font-semibold text-white">
                Tu garaje está vacío
              </h2>
              <p className="mt-1 max-w-md text-sm text-slate-400">
                Añade tu coche o moto para empezar a gestionar reparaciones y
                usar la IA conectada a internet.
              </p>
              <button
                onClick={() => setAddVehicleOpen(true)}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-500"
              >
                <Plus className="h-4 w-4" />
                Añadir primer vehículo
              </button>
            </div>
          ) : (
            <>
              {/* Vehicle Telemetry Header Card */}
              <section className="relative overflow-hidden rounded-2xl border border-[#22293d] bg-gradient-to-br from-[#131826] via-[#10141f] to-[#0d1018] p-5 sm:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-rose-300">
                        {activeVehicle.type === "motorcycle" ? (
                          <>
                            <Bike className="h-3.5 w-3.5" /> Moto
                          </>
                        ) : (
                          <>
                            <Car className="h-3.5 w-3.5" /> Coche
                          </>
                        )}
                      </span>
                      <span className="font-mono text-xs text-slate-400">
                        {activeVehicle.year}
                      </span>
                      {activeVehicle.trim_engine && (
                        <span className="rounded-md bg-[#1a2033] px-2 py-0.5 text-xs text-slate-300">
                          {activeVehicle.trim_engine}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-400">
                        <Gauge className="h-3.5 w-3.5 text-amber-400" />
                        {activeVehicle.mileage.toLocaleString("es-ES")} km
                      </span>
                    </div>

                    <h2 className="mt-2 text-2xl font-bold tracking-tight text-white">
                      {activeVehicle.make} {activeVehicle.model}
                    </h2>
                    {activeVehicle.notes && (
                      <p className="mt-1 text-sm text-slate-400">
                        {activeVehicle.notes}
                      </p>
                    )}
                  </div>

                  {/* Primary Actions */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => setAiOpen(true)}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-rose-600/25 transition hover:brightness-110 sm:text-sm"
                    >
                      <Sparkles className="h-4 w-4" />
                      Asistente IA
                    </button>
                    <button
                      onClick={() => {
                        setEditingTask(null);
                        setAddTaskOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#2a334b] bg-[#161c2c] px-3.5 py-2 text-xs font-medium text-white transition hover:border-slate-500 hover:bg-[#1c2438] sm:text-sm"
                    >
                      <Plus className="h-4 w-4" />
                      Nueva tarea
                    </button>
                    <button
                      onClick={() =>
                        exportVehicleDossierPdf({
                          vehicle: activeVehicle,
                          tasks: vehicleTasks,
                          specs: vehicleSpecs,
                          parts: vehicleParts,
                          logs: vehicleLogs,
                          setups: vehicleSetups,
                        })
                      }
                      title="Exportar Dossier técnico y de mantenimiento en PDF"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#2a334b] bg-[#121725] px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-emerald-500/60 hover:text-white"
                    >
                      <FileDown className="h-4 w-4 text-emerald-400" />
                      <span className="hidden sm:inline">Dossier PDF</span>
                    </button>
                    <button
                      onClick={() => setShareOpen(true)}
                      title="Compartir vehículo (enlace público o colaborador)"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#2a334b] bg-[#121725] px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-sky-500/60 hover:text-white"
                    >
                      <Share2 className="h-4 w-4 text-sky-400" />
                      <span className="hidden sm:inline">Compartir</span>
                    </button>
                  </div>
                </div>

                {/* KPI Strip */}
                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-[#1f2638] bg-[#0b0e16]/80 p-3">
                    <p className="text-[11px] uppercase tracking-wider text-slate-400">
                      Progreso
                    </p>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="font-mono text-xl font-bold text-white">
                        {stats.progress}%
                      </span>
                      <span className="text-xs text-emerald-400">
                        {stats.done}/{stats.total}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#1f2638] bg-[#0b0e16]/80 p-3">
                    <p className="text-[11px] uppercase tracking-wider text-slate-400">
                      Por hacer
                    </p>
                    <p className="mt-1 font-mono text-xl font-bold text-slate-200">
                      {stats.todo}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#1f2638] bg-[#0b0e16]/80 p-3">
                    <p className="text-[11px] uppercase tracking-wider text-slate-400">
                      En progreso
                    </p>
                    <p className="mt-1 font-mono text-xl font-bold text-amber-400">
                      {stats.inProgress}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#1f2638] bg-[#0b0e16]/80 p-3">
                    <p className="text-[11px] uppercase tracking-wider text-slate-400">
                      Presupuesto est.
                    </p>
                    <p className="mt-1 font-mono text-xl font-bold text-white">
                      {stats.totalCost.toLocaleString("es-ES")} €
                    </p>
                  </div>
                </div>
              </section>

              {/* Vehicle Module Tabs */}
              <nav className="flex gap-1.5 overflow-x-auto rounded-2xl border border-[#1f2638] bg-[#10141f] p-1.5">
                {[
                  {
                    id: "checklist" as const,
                    label: "Checklist",
                    count: vehicleTasks.length,
                    icon: ListChecks,
                  },
                  {
                    id: "specs" as const,
                    label: "Ficha Técnica",
                    count: vehicleSpecs?.entries?.length ?? 0,
                    icon: ShieldCheck,
                  },
                  {
                    id: "parts" as const,
                    label: "Recambios",
                    count: vehicleParts.length,
                    icon: Package,
                  },
                  {
                    id: "maintenance" as const,
                    label: "Libro & Alertas",
                    count: vehicleLogs.length + vehicleReminders.filter((r) => !r.completed).length,
                    icon: BookOpen,
                  },
                  {
                    id: "setups" as const,
                    label: "Setups",
                    count: vehicleSetups.length,
                    icon: Sliders,
                  },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                        active
                          ? "bg-rose-600 text-white shadow"
                          : "text-slate-400 hover:bg-[#171d2e] hover:text-slate-100"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{tab.label}</span>
                      {tab.count > 0 && (
                        <span
                          className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
                            active
                              ? "bg-white/20 text-white"
                              : "bg-[#1a2234] text-slate-300"
                          }`}
                        >
                          {tab.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              {activeTab === "specs" ? (
                <VehicleSpecsTab
                  vehicle={activeVehicle}
                  specs={vehicleSpecs}
                  loading={moduleLoading}
                  onSpecsUpdated={setVehicleSpecs}
                />
              ) : activeTab === "parts" ? (
                <PartsManagerTab
                  vehicleId={activeVehicle.id}
                  parts={vehicleParts}
                  loading={moduleLoading}
                  onPartsChanged={setVehicleParts}
                />
              ) : activeTab === "maintenance" ? (
                <MaintenanceBookTab
                  vehicle={activeVehicle}
                  logs={vehicleLogs}
                  reminders={vehicleReminders}
                  loading={moduleLoading}
                  onChanged={(nextLogs, nextReminders) => {
                    setVehicleLogs(nextLogs);
                    setVehicleReminders(nextReminders);
                  }}
                />
              ) : activeTab === "setups" ? (
                <SetupsTab
                  vehicleId={activeVehicle.id}
                  setups={vehicleSetups}
                  loading={moduleLoading}
                  onSetupsChanged={setVehicleSetups}
                />
              ) : (
                <>
              {/* Filters & View Switcher */}
              <section className="flex flex-col gap-3 rounded-2xl border border-[#1f2638] bg-[#10141f] p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-1 flex-wrap items-center gap-2">
                  <div className="relative min-w-[190px] flex-1">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar tarea, síntoma o repuesto..."
                      className="w-full rounded-xl border border-[#232a3d] bg-[#0a0d14] py-2 pl-9 pr-3 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
                    />
                  </div>

                  <select
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(e.target.value as "all" | TaskStatus)
                    }
                    className="rounded-xl border border-[#232a3d] bg-[#0a0d14] px-3 py-2 text-xs text-slate-200 focus:border-rose-500 focus:outline-none"
                  >
                    <option value="all">Todos los estados</option>
                    <option value="todo">Por hacer</option>
                    <option value="in_progress">En progreso</option>
                    <option value="done">Completado</option>
                  </select>

                  <select
                    value={categoryFilter}
                    onChange={(e) =>
                      setCategoryFilter(e.target.value as "all" | TaskCategory)
                    }
                    className="rounded-xl border border-[#232a3d] bg-[#0a0d14] px-3 py-2 text-xs text-slate-200 focus:border-rose-500 focus:outline-none"
                  >
                    <option value="all">Todas las categorías</option>
                    {Object.entries(CATEGORY_META).map(([key, meta]) => (
                      <option key={key} value={key}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* View Mode */}
                <div className="flex self-end rounded-xl border border-[#232a3d] bg-[#0a0d14] p-1 sm:self-auto">
                  <button
                    onClick={() => setViewMode("list")}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                      viewMode === "list"
                        ? "bg-[#1b2234] text-white"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <ListChecks className="h-3.5 w-3.5" />
                    Lista
                  </button>
                  <button
                    onClick={() => setViewMode("kanban")}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                      viewMode === "kanban"
                        ? "bg-[#1b2234] text-white"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <Kanban className="h-3.5 w-3.5" />
                    Kanban
                  </button>
                </div>
              </section>

              {/* Checklist Content */}
              {visibleTasks.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#273047] bg-[#10141f] py-14 text-center">
                  <p className="text-sm text-slate-300">
                    No hay tareas que coincidan con los filtros actuales.
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Usa el Asistente IA para generar tareas específicas de tu{" "}
                    {activeVehicle.make} {activeVehicle.model}.
                  </p>
                </div>
              ) : viewMode === "list" ? (
                <div className="space-y-2.5">
                  {visibleTasks.map((task) => {
                    const cat =
                      CATEGORY_META[task.category] ?? CATEGORY_META.otros;
                    const prio =
                      PRIORITY_META[task.priority] ?? PRIORITY_META.medium;
                    const stat = STATUS_META[task.status];
                    const isDone = task.status === "done";
                    return (
                      <div
                        key={task.id}
                        className={`group rounded-2xl border p-4 transition ${
                          isDone
                            ? "border-[#1b2233] bg-[#0e121c]/70 opacity-75"
                            : "border-[#21283b] bg-[#111623] hover:border-[#323d5a]"
                        }`}
                      >
                        <div className="flex items-start gap-3.5">
                          <button
                            type="button"
                            onClick={() =>
                              handleChangeStatus(task, NEXT_STATUS[task.status])
                            }
                            title="Cambiar estado (Por hacer → En progreso → Completado)"
                            className="mt-0.5 shrink-0 transition hover:scale-110"
                          >
                            {task.status === "done" ? (
                              <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                            ) : task.status === "in_progress" ? (
                              <Clock className="h-5 w-5 text-amber-400" />
                            ) : (
                              <Circle className="h-5 w-5 text-slate-500 hover:text-rose-400" />
                            )}
                          </button>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded-md border px-2 py-0.5 text-[10px] font-medium ${cat.bg} ${cat.color}`}
                              >
                                {cat.label}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium ${prio.badge}`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${prio.dot}`}
                                />
                                {prio.label}
                              </span>
                              <span
                                className={`rounded-md border px-2 py-0.5 text-[10px] font-medium ${stat.badge}`}
                              >
                                {stat.label}
                              </span>
                              {task.ai_generated && (
                                <span className="inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-1.5 py-0.5 text-[10px] font-medium text-rose-300">
                                  <Sparkles className="h-2.5 w-2.5" />
                                  IA
                                </span>
                              )}
                              {task.estimated_cost > 0 && (
                                <span className="ml-auto font-mono text-xs text-slate-300">
                                  {task.estimated_cost} €
                                </span>
                              )}
                            </div>

                            <h3
                              className={`mt-1.5 text-sm font-semibold ${
                                isDone
                                  ? "text-slate-400 line-through"
                                  : "text-white"
                              }`}
                            >
                              {task.title}
                            </h3>

                            {task.description && (
                              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                                {task.description}
                              </p>
                            )}

                            {task.parts_needed && (
                              <p className="mt-2 rounded-lg bg-[#0b0e16] px-2.5 py-1.5 text-[11px] text-slate-300">
                                <span className="font-semibold text-slate-400">
                                  Repuestos:{" "}
                                </span>
                                {task.parts_needed}
                              </p>
                            )}

                            {/* Explicit Status Progression Button */}
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleChangeStatus(
                                    task,
                                    NEXT_STATUS[task.status]
                                  )
                                }
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                                  task.status === "todo"
                                    ? "border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                                    : task.status === "in_progress"
                                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                                      : "border-slate-600/50 bg-slate-800/70 text-slate-300 hover:bg-slate-700"
                                }`}
                              >
                                {task.status === "todo" ? (
                                  <>
                                    <span>Pasar a En progreso</span>
                                    <ArrowRight className="h-3.5 w-3.5" />
                                  </>
                                ) : task.status === "in_progress" ? (
                                  <>
                                    <Check className="h-3.5 w-3.5" />
                                    <span>Marcar como Hecho</span>
                                  </>
                                ) : (
                                  <>
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    <span>Reabrir a Por hacer</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTask(task);
                                setAddTaskOpen(true);
                              }}
                              title="Editar"
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTask(task.id)}
                              title="Eliminar"
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-400"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  {(["todo", "in_progress", "done"] as TaskStatus[]).map(
                    (col) => {
                      const colTasks = visibleTasks.filter(
                        (t) => t.status === col
                      );
                      return (
                        <div
                          key={col}
                          className="flex flex-col rounded-2xl border border-[#1f2638] bg-[#10141f] p-3.5"
                        >
                          <div className="mb-3 flex items-center justify-between">
                            <span
                              className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${STATUS_META[col].badge}`}
                            >
                              {STATUS_META[col].label}
                            </span>
                            <span className="font-mono text-xs text-slate-400">
                              {colTasks.length}
                            </span>
                          </div>

                          <div className="space-y-2.5">
                            {colTasks.map((task) => {
                              const cat =
                                CATEGORY_META[task.category] ??
                                CATEGORY_META.otros;
                              const prio =
                                PRIORITY_META[task.priority] ??
                                PRIORITY_META.medium;
                              return (
                                <div
                                  key={task.id}
                                  className="rounded-xl border border-[#22293d] bg-[#141928] p-3"
                                >
                                  <div className="flex items-center justify-between gap-1">
                                    <span
                                      className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${cat.bg} ${cat.color}`}
                                    >
                                      {cat.label}
                                    </span>
                                    <span
                                      className={`h-2 w-2 rounded-full ${prio.dot}`}
                                      title={`Prioridad ${prio.label}`}
                                    />
                                  </div>
                                  <h4 className="mt-2 text-xs font-semibold text-white">
                                    {task.title}
                                  </h4>
                                  {task.estimated_cost > 0 && (
                                    <p className="mt-1 font-mono text-[11px] text-slate-400">
                                      ~{task.estimated_cost} €
                                    </p>
                                  )}
                                  <div className="mt-3 flex items-center justify-between gap-1 border-t border-[#22293d] pt-2">
                                    <div className="flex gap-1">
                                      {col !== "todo" && (
                                        <button
                                          onClick={() =>
                                            handleChangeStatus(
                                              task,
                                              col === "done"
                                                ? "in_progress"
                                                : "todo"
                                            )
                                          }
                                          className="rounded bg-[#0b0e16] px-2 py-1 text-[10px] text-slate-300 hover:bg-slate-800"
                                        >
                                          ← Mover
                                        </button>
                                      )}
                                      {col !== "done" && (
                                        <button
                                          onClick={() =>
                                            handleChangeStatus(
                                              task,
                                              col === "todo"
                                                ? "in_progress"
                                                : "done"
                                            )
                                          }
                                          className="rounded bg-rose-600/20 px-2 py-1 text-[10px] font-medium text-rose-300 hover:bg-rose-600/30"
                                        >
                                          Avanzar →
                                        </button>
                                      )}
                                    </div>
                                    <button
                                      onClick={() => {
                                        setEditingTask(task);
                                        setAddTaskOpen(true);
                                      }}
                                      className="text-slate-500 hover:text-white"
                                    >
                                      <Edit3 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    }
                  )}
                </div>
              )}
                </>
              )}
            </>
          )}
        </main>
      </div>

      {/* Modals & Drawers */}
      <AddVehicleModal
        open={addVehicleOpen}
        onClose={() => setAddVehicleOpen(false)}
        onCreate={handleCreateVehicle}
      />

      {activeVehicle && (
        <AddTaskModal
          open={addTaskOpen}
          vehicleId={activeVehicle.id}
          editingTask={editingTask}
          onClose={() => {
            setAddTaskOpen(false);
            setEditingTask(null);
          }}
          onSave={handleSaveTask}
        />
      )}

      <AiAssistantDrawer
        open={aiOpen}
        vehicle={activeVehicle}
        existingTasks={vehicleTasks}
        onClose={() => setAiOpen(false)}
        onAddTasks={handleAddAiTasks}
      />

      <ProfileModal
        open={profileOpen}
        user={user}
        onClose={() => setProfileOpen(false)}
        onUpdated={(updated) => {
          setUser(updated);
          saveOfflineSnapshot({ user: updated });
        }}
      />

      <ShareVehicleModal
        open={shareOpen}
        vehicle={activeVehicle}
        onClose={() => setShareOpen(false)}
      />

      {user.role === "admin" && (
        <AdminUsersModal
          open={adminOpen}
          currentUserId={user.id}
          storageMode={storageMode}
          onClose={() => setAdminOpen(false)}
          onSelfUpdated={(updated) => {
            setUser(updated);
            saveOfflineSnapshot({ user: updated });
          }}
        />
      )}
    </div>
  );
}
