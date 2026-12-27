"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bike,
  BookOpen,
  Boxes,
  Camera,
  Car,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Edit3,
  FileDown,
  Fuel,
  Gauge,
  Kanban,
  ListChecks,
  Loader2,
  LogOut,
  Package,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  Share2,
  Shield,
  ShieldCheck,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
  User,
  Volume2,
  Wifi,
  WifiOff,
  Wrench,
} from "lucide-react";
import {
  CATEGORY_META,
  ChecklistItem,
  FuelLog,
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
import { EditVehicleModal } from "./EditVehicleModal";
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
import { PitCheckLogo } from "./PitCheckLogo";
import { InvoiceScannerModal } from "./InvoiceScannerModal";
import { ExpensesDashboardTab } from "./ExpensesDashboardTab";
import { FuelConsumptionTab } from "./FuelConsumptionTab";
import { GarageInventoryModal } from "./GarageInventoryModal";
import { RadialGauge } from "./RadialGauge";
import { exportVehicleDossierPdf } from "@/lib/export-dossier";
import { compressImageFile } from "@/lib/image-utils";
import {
  clearOfflineData,
  enqueueSyncOperation,
  flushSyncQueue,
  listSyncQueue,
  loadOfflineSnapshot,
  saveOfflineSnapshot,
} from "@/lib/offline-db";
import {
  flushApiMutations,
  listApiMutations,
  loadVehicleModulesCache,
  prefetchAllOfflineData,
  saveVehicleModulesCache,
} from "@/lib/offline-modules";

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
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [addTaskOpen, setAddTaskOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<ChecklistItem | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false);

  // Workshop Mode ("Manos sucias" — Screen Wake Lock + Large Controls + Voice)
  const [workshopMode, setWorkshopMode] = useState(false);

  // Active Vehicle Sub-Tabs & Module Data
  const [activeTab, setActiveTab] = useState<
    "checklist" | "specs" | "parts" | "maintenance" | "fuel" | "expenses" | "setups"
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
  const [vehicleFuelLogs, setVehicleFuelLogs] = useState<FuelLog[]>([]);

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
        // Background pre-sync: cache Inventory + all vehicles' modules for 100% offline access
        prefetchAllOfflineData(nextVehicles.map((v) => v.id)).catch(() => {});
        setSelectedVehicleId((prev) =>
          prev && nextVehicles.some((v) => v.id === prev) ? prev : null
        );
      }
    } catch {
      // Offline fallback: load last snapshot from IndexedDB
      const snap = await loadOfflineSnapshot();
      setVehicles(snap.vehicles);
      setTasks(snap.tasks);
      setSelectedVehicleId((prev) =>
        prev && snap.vehicles.some((v) => v.id === prev) ? prev : null
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // Screen Wake Lock when Workshop Mode is active
  useEffect(() => {
    if (!workshopMode || typeof navigator === "undefined") return;
    let sentinel: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> };
    };
    if (nav.wakeLock) {
      nav.wakeLock
        .request("screen")
        .then((s) => {
          sentinel = s;
        })
        .catch(() => {
          // ignore if browser denies wake lock
        });
    }
    return () => {
      if (sentinel) {
        sentinel.release().catch(() => {});
      }
    };
  }, [workshopMode]);

  function speakText(text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "es-ES";
    utter.rate = 1.02;
    window.speechSynthesis.speak(utter);
  }

  async function handleSaveVehicleEdit(
    vehicleId: string,
    patch: Partial<
      Pick<
        Vehicle,
        | "type"
        | "make"
        | "model"
        | "year"
        | "trim_engine"
        | "mileage"
        | "nickname"
        | "notes"
        | "photo_url"
      >
    >
  ) {
    const nextVehicles = vehicles.map((v) =>
      v.id === vehicleId ? { ...v, ...patch } : v
    );
    setVehicles(nextVehicles);
    await saveOfflineSnapshot({ vehicles: nextVehicles });

    if (isOnline && !vehicleId.startsWith("offline-")) {
      await fetch(`/api/vehicles/${vehicleId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
    }
  }

  async function handleUpdateVehiclePhoto(
    vehicle: Vehicle,
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 900, 0.8);
      const nextVehicles = vehicles.map((v) =>
        v.id === vehicle.id ? { ...v, photo_url: compressed.dataUrl } : v
      );
      setVehicles(nextVehicles);
      await saveOfflineSnapshot({ vehicles: nextVehicles });
      if (isOnline && !vehicle.id.startsWith("offline-")) {
        await fetch(`/api/vehicles/${vehicle.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ photo_url: compressed.dataUrl }),
        });
      }
    } catch {
      // ignore invalid file
    }
  }

  const refreshPendingCount = useCallback(async () => {
    const [q1, q2] = await Promise.all([
      listSyncQueue(),
      Promise.resolve(listApiMutations()),
    ]);
    setPendingSyncCount(q1.length + q2.length);
    return q1.length + q2.length;
  }, []);

  const syncPendingAndRefresh = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    setIsSyncing(true);
    try {
      const [res1, res2] = await Promise.all([
        flushSyncQueue(),
        flushApiMutations(),
      ]);
      setPendingSyncCount(res1.remaining + res2.remaining);
      if (res1.authExpired) {
        setUser(null);
        return;
      }
      if (res1.synced > 0 || res2.synced > 0) {
        await loadGarage();
      }
    } finally {
      setIsSyncing(false);
    }
  }, [loadGarage]);

  // Listen to browser online/offline transitions and module queue changes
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
    const handleQueueChanged = () => {
      refreshPendingCount();
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("pitcheck:queue-changed", handleQueueChanged);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("pitcheck:queue-changed", handleQueueChanged);
    };
  }, [syncPendingAndRefresh, refreshPendingCount]);

  useEffect(() => {
    (async () => {
      try {
        const queuedCount = await refreshPendingCount();

        if (typeof navigator !== "undefined" && !navigator.onLine) {
          const snap = await loadOfflineSnapshot();
          if (snap.user) {
            setUser(snap.user);
            setVehicles(snap.vehicles);
            setTasks(snap.tasks);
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
            if (queuedCount > 0) {
              const [r1, r2] = await Promise.all([
                flushSyncQueue(),
                flushApiMutations(),
              ]);
              setPendingSyncCount(r1.remaining + r2.remaining);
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
      selectedVehicleId
        ? vehicles.find((v) => v.id === selectedVehicleId) ?? null
        : null,
    [vehicles, selectedVehicleId]
  );

  const fleetStats = useMemo(() => {
    const todo = tasks.filter((t) => t.status === "todo").length;
    const inProgress = tasks.filter((t) => t.status === "in_progress").length;
    const done = tasks.filter((t) => t.status === "done").length;
    const total = tasks.length;
    const progress = total > 0 ? Math.round((done / total) * 100) : 0;
    const cars = vehicles.filter((v) => v.type === "car").length;
    const motos = vehicles.filter((v) => v.type === "motorcycle").length;
    return { todo, inProgress, done, total, progress, cars, motos };
  }, [vehicles, tasks]);

  // Load Specs, Parts, Maintenance Book & Setups for the active vehicle (with offline localStorage cache)
  useEffect(() => {
    const vid = activeVehicle?.id;
    if (!vid || !user) {
      setVehicleSpecs(null);
      setVehicleParts([]);
      setVehicleLogs([]);
      setVehicleReminders([]);
      setVehicleSetups([]);
      setVehicleFuelLogs([]);
      return;
    }

    const cached = loadVehicleModulesCache(vid);
    if (cached) {
      setVehicleSpecs(cached.specs);
      setVehicleParts(cached.parts);
      setVehicleLogs(cached.logs);
      setVehicleReminders(cached.reminders);
      setVehicleSetups(cached.setups);
      setVehicleFuelLogs(cached.fuelLogs);
    }

    let cancelled = false;
    if (!cached) setModuleLoading(true);

    (async () => {
      try {
        if (vid.startsWith("offline-") || (typeof navigator !== "undefined" && !navigator.onLine)) {
          return;
        }
        const [sRes, pRes, mRes, stRes, fRes] = await Promise.all([
          fetch(`/api/vehicles/${vid}/specs`),
          fetch(`/api/vehicles/${vid}/parts`),
          fetch(`/api/vehicles/${vid}/maintenance`),
          fetch(`/api/vehicles/${vid}/setups`),
          fetch(`/api/vehicles/${vid}/fuel`),
        ]);
        if (cancelled) return;
        const specsData = sRes.ok ? (await sRes.json()).specs ?? null : null;
        const partsData = pRes.ok ? (await pRes.json()).parts ?? [] : [];
        const maintData = mRes.ok
          ? await mRes.json()
          : { logs: [], reminders: [] };
        const setupsData = stRes.ok ? (await stRes.json()).setups ?? [] : [];
        const fuelData = fRes.ok ? (await fRes.json()).fuelLogs ?? [] : [];

        setVehicleSpecs(specsData);
        setVehicleParts(partsData);
        setVehicleLogs(maintData.logs ?? []);
        setVehicleReminders(maintData.reminders ?? []);
        setVehicleSetups(setupsData);
        setVehicleFuelLogs(fuelData);

        saveVehicleModulesCache(vid, {
          specs: specsData,
          parts: partsData,
          logs: maintData.logs ?? [],
          reminders: maintData.reminders ?? [],
          setups: setupsData,
          fuelLogs: fuelData,
        });
      } catch {
        // Already hydrated from local cache above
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
    if (list.length === 0)
      return { todo: 0, inProgress: 0, done: 0, total: 0, pct: 0 };
    const todo = list.filter((t) => t.status === "todo").length;
    const inProgress = list.filter((t) => t.status === "in_progress").length;
    const done = list.filter((t) => t.status === "done").length;
    return {
      todo,
      inProgress,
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
      <div className="bg-paddock-mesh flex min-h-[100dvh] items-center justify-center text-slate-400">
        <Loader2 className="mr-2.5 h-5 w-5 animate-spin text-lime-400" />
        <span className="font-mono text-xs uppercase tracking-widest">
          Iniciando PitCheck OS...
        </span>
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
    <div className="bg-paddock-mesh flex min-h-[100dvh] text-slate-100">
      {/* ==================== DESKTOP LEFT COMMAND RAIL ==================== */}
      <aside className="sticky top-0 hidden h-screen w-[236px] shrink-0 flex-col border-r border-white/[0.07] bg-[#080a0d]/95 backdrop-blur-xl md:flex">
        {/* Brand */}
        <button
          type="button"
          onClick={() => setSelectedVehicleId(null)}
          className="flex items-center gap-3 border-b border-white/[0.06] px-5 py-4 text-left transition hover:bg-white/[0.02]"
        >
          <PitCheckLogo className="h-9 w-9 shrink-0" />
          <div className="min-w-0">
            <h1 className="truncate text-sm font-black tracking-tight text-white">
              PitCheck <span className="text-lime-400">OS</span>
            </h1>
            <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-slate-500">
              MOTORSPORT GARAGE
            </p>
          </div>
        </button>

        {/* Primary Rail Nav */}
        <div className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          <div className="space-y-1">
            <p className="px-2.5 pb-1 font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-slate-500">
              Navegación
            </p>
            <button
              type="button"
              onClick={() => setSelectedVehicleId(null)}
              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                !activeVehicle
                  ? "bg-lime-400 text-black shadow shadow-lime-400/20"
                  : "text-slate-300 hover:bg-white/[0.05] hover:text-white"
              }`}
            >
              <Car className="h-4 w-4" />
              <span>Mi Garaje</span>
              <span
                className={`ml-auto rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
                  !activeVehicle ? "bg-black/15 text-black" : "bg-white/[0.06] text-slate-400"
                }`}
              >
                {vehicles.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setInventoryOpen(true)}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-300 transition hover:bg-white/[0.05] hover:text-white"
            >
              <Boxes className="h-4 w-4 text-cyan-400" />
              <span>Inventario</span>
            </button>

            <button
              type="button"
              onClick={() => setAddVehicleOpen(true)}
              className="flex w-full items-center gap-2.5 rounded-xl border border-dashed border-white/15 px-3 py-2 text-xs font-semibold text-lime-300 transition hover:border-lime-400/60 hover:bg-lime-400/10"
            >
              <Plus className="h-4 w-4" />
              <span>Nuevo vehículo</span>
            </button>
          </div>

          {/* Quick Vehicle Jump List */}
          {vehicles.length > 0 && (
            <div className="space-y-1">
              <p className="px-2.5 pb-1 font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-slate-500">
                Boxes activos
              </p>
              {vehicles.map((v) => {
                const isSel = activeVehicle?.id === v.id;
                const prog = getVehicleProgress(v.id);
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setActiveTab("checklist");
                      setSelectedVehicleId(v.id);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition ${
                      isSel
                        ? "bg-white/[0.08] text-white ring-1 ring-lime-400/40"
                        : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200"
                    }`}
                  >
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        isSel
                          ? "bg-lime-400"
                          : v.type === "motorcycle"
                            ? "bg-cyan-400/60"
                            : "bg-slate-600"
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold">
                        {v.make} {v.model}
                      </p>
                      <p className="font-mono text-[10px] text-slate-500">
                        {prog.pct}% · {v.year}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom Status & User Dock */}
        <div className="space-y-2 border-t border-white/[0.06] p-3">
          {/* Connection status */}
          {!isOnline ? (
            <div className="flex items-center justify-between rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-[11px] font-semibold text-amber-200">
              <span className="inline-flex items-center gap-1.5">
                <WifiOff className="h-3.5 w-3.5 text-amber-400" />
                Sin cobertura
              </span>
              {pendingSyncCount > 0 && (
                <span className="font-mono text-[10px]">{pendingSyncCount}</span>
              )}
            </div>
          ) : isSyncing ? (
            <div className="flex items-center gap-1.5 rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-3 py-1.5 text-[11px] font-semibold text-cyan-200">
              <RefreshCw className="h-3.5 w-3.5 animate-spin text-cyan-400" />
              Sincronizando...
            </div>
          ) : pendingSyncCount > 0 ? (
            <button
              onClick={syncPendingAndRefresh}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Sincronizar ({pendingSyncCount})
            </button>
          ) : (
            <div className="flex items-center gap-1.5 px-2 text-[11px] text-emerald-400">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span>En línea · Offline listo</span>
            </div>
          )}

          {/* User Profile & Admin Row */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setProfileOpen(true)}
              className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.03] px-2.5 py-2 text-left transition hover:border-white/20"
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-lime-400/15 font-mono text-xs font-bold uppercase text-lime-300">
                {user.displayName.slice(0, 1)}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">
                  {user.displayName}
                </p>
                <p className="truncate font-mono text-[10px] text-slate-500">
                  @{user.username}
                </p>
              </div>
            </button>

            {user.role === "admin" && (
              <button
                onClick={() => setAdminOpen(true)}
                title="Panel Admin"
                className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-2 text-amber-300 hover:bg-amber-500/20"
              >
                <Shield className="h-4 w-4" />
              </button>
            )}

            <button
              onClick={handleLogout}
              title="Cerrar sesión"
              className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-2 text-slate-400 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* ==================== MAIN CANVAS COLUMN ==================== */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile-only Glass Header */}
        <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#080a0d]/90 backdrop-blur-lg md:hidden">
          <div className="flex items-center justify-between gap-2 px-4 py-2.5">
            <button
              type="button"
              onClick={() => setSelectedVehicleId(null)}
              className="flex items-center gap-2.5 text-left"
            >
              <PitCheckLogo className="h-8 w-8 shrink-0" />
              <div>
                <h1 className="text-sm font-black tracking-tight text-white">
                  PitCheck <span className="text-lime-400">OS</span>
                </h1>
                <p className="font-mono text-[9px] uppercase tracking-widest text-slate-400">
                  {activeVehicle ? `${activeVehicle.make} ${activeVehicle.model}` : "Mi Garaje"}
                </p>
              </div>
            </button>

            <div className="flex items-center gap-1.5">
              {!isOnline ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[10px] font-bold text-amber-200">
                  <WifiOff className="h-3 w-3 text-amber-400" />
                  {pendingSyncCount > 0 ? pendingSyncCount : "Offline"}
                </span>
              ) : isSyncing ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 text-[10px] font-bold text-cyan-200">
                  <RefreshCw className="h-3 w-3 animate-spin" />
                </span>
              ) : pendingSyncCount > 0 ? (
                <button
                  onClick={syncPendingAndRefresh}
                  className="inline-flex items-center gap-1 rounded-full border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 text-[10px] font-bold text-cyan-200"
                >
                  <RefreshCw className="h-3 w-3" />
                  {pendingSyncCount}
                </button>
              ) : (
                <span className="inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
              )}

              <button
                onClick={handleLogout}
                title="Cerrar sesión"
                className="rounded-xl border border-white/10 bg-white/[0.04] p-2 text-slate-300"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Main Content Container */}
        <div className="mx-auto w-full max-w-6xl flex-1 px-3.5 pb-28 pt-4 sm:px-6 sm:py-7 md:pb-10">
        {!activeVehicle ? (
          /* ==================== BENTO PADDOCK SHOWROOM ==================== */
          <div className="space-y-6">
            {/* Asymmetric 12-Col Bento Telemetry Hero */}
            <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Left 7 Cols: Paddock Command Banner */}
              <div className="glass-panel relative flex flex-col justify-between overflow-hidden rounded-3xl p-6 sm:p-7 lg:col-span-7">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-lime-400/35 bg-lime-400/10 px-3 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-lime-300">
                      PADDOCK PRIVADO
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">
                      @{user.username}
                    </span>
                  </div>
                  <h2 className="mt-3 text-2xl font-black tracking-tight text-white sm:text-4xl">
                    Hola,{" "}
                    <span className="text-lime-400">{user.displayName}</span>
                  </h2>
                  <p className="mt-2 max-w-md text-xs leading-relaxed text-slate-400 sm:text-sm">
                    Elige un vehículo de tu garaje para abrir su checklist,
                    ficha técnica verificada, consumos, recambios y setups.
                  </p>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-2.5">
                  <button
                    onClick={() => setAddVehicleOpen(true)}
                    className="inline-flex items-center gap-2 rounded-2xl bg-lime-400 px-4 py-2.5 text-xs font-extrabold text-black shadow-lg shadow-lime-400/20 transition hover:bg-lime-300 sm:text-sm"
                  >
                    <Plus className="h-4 w-4" />
                    Añadir vehículo
                  </button>
                  <button
                    onClick={() => setInventoryOpen(true)}
                    className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-cyan-400/50 hover:text-white sm:text-sm"
                  >
                    <Boxes className="h-4 w-4 text-cyan-400" />
                    Inventario del Garaje
                  </button>
                </div>
              </div>

              {/* Right 5 Cols: Radial Fleet Gauge + Micro Telemetry */}
              <div className="glass-panel flex flex-col justify-between gap-4 rounded-3xl p-5 sm:p-6 lg:col-span-5">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
                      Estado de la flota
                    </p>
                    <p className="mt-1 text-xl font-black text-white">
                      {vehicles.length}{" "}
                      <span className="text-sm font-medium text-slate-400">
                        vehículo{vehicles.length === 1 ? "" : "s"}
                      </span>
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                      {fleetStats.cars} coches · {fleetStats.motos} motos
                    </p>
                  </div>
                  <RadialGauge
                    percent={fleetStats.progress}
                    size={88}
                    strokeWidth={8}
                    label="FLOTA"
                    accent="lime"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2 border-t border-white/[0.07] pt-4 text-center">
                  <div className="rounded-2xl bg-black/40 py-2.5">
                    <p className="font-mono text-lg font-black text-slate-200">
                      {fleetStats.todo}
                    </p>
                    <p className="text-[10px] text-slate-500">Por hacer</p>
                  </div>
                  <div className="rounded-2xl bg-black/40 py-2.5">
                    <p className="font-mono text-lg font-black text-amber-400">
                      {fleetStats.inProgress}
                    </p>
                    <p className="text-[10px] text-slate-500">En curso</p>
                  </div>
                  <div className="rounded-2xl bg-black/40 py-2.5">
                    <p className="font-mono text-lg font-black text-lime-400">
                      {fleetStats.done}
                    </p>
                    <p className="text-[10px] text-slate-500">Hechas</p>
                  </div>
                </div>
              </div>
            </section>

            {/* Filter Pills */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1 rounded-2xl border border-white/[0.08] bg-[#0c0f13] p-1">
                {(["all", "car", "motorcycle"] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setVehicleTypeFilter(t)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                      vehicleTypeFilter === t
                        ? "bg-lime-400 text-black shadow"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {t === "car" && <Car className="h-3.5 w-3.5" />}
                    {t === "motorcycle" && <Bike className="h-3.5 w-3.5" />}
                    <span>
                      {t === "all"
                        ? `Todos (${vehicles.length})`
                        : t === "car"
                          ? `Coches (${fleetStats.cars})`
                          : `Motos (${fleetStats.motos})`}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Widescreen Paddock Showcase Cards */}
            {loading ? (
              <div className="glass-panel flex items-center justify-center rounded-3xl py-20 text-sm text-slate-400">
                <Loader2 className="mr-2.5 h-5 w-5 animate-spin text-lime-400" />
                Abriendo el paddock...
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {filteredVehicles.map((v, idx) => {
                  const prog = getVehicleProgress(v.id);
                  const isMoto = v.type === "motorcycle";
                  return (
                    <div
                      key={v.id}
                      onClick={() => {
                        setActiveTab("checklist");
                        setSelectedVehicleId(v.id);
                      }}
                      className="glass-panel group relative flex cursor-pointer flex-col overflow-hidden rounded-3xl transition duration-200 hover:-translate-y-1 hover:border-lime-400/50 hover:shadow-2xl hover:shadow-lime-400/10"
                    >
                      {/* Widescreen Visual Banner */}
                      <div
                        className={`relative flex min-h-[180px] flex-col justify-between overflow-hidden p-5 ${
                          v.photo_url
                            ? ""
                            : isMoto
                              ? "bg-gradient-to-br from-cyan-500/20 via-[#0e151d] to-[#090b0e]"
                              : "bg-gradient-to-br from-lime-400/15 via-[#111510] to-[#090b0e]"
                        }`}
                      >
                        {v.photo_url ? (
                          <>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={v.photo_url}
                              alt={`${v.make} ${v.model}`}
                              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-65 transition duration-500 group-hover:scale-105"
                            />
                            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0b0e12] via-[#0b0e12]/50 to-black/30" />
                          </>
                        ) : (
                          <div className="pointer-events-none absolute -bottom-4 -right-4 opacity-[0.08] transition duration-300 group-hover:scale-110">
                            {isMoto ? (
                              <Bike className="h-36 w-36 text-cyan-300" />
                            ) : (
                              <Car className="h-36 w-36 text-lime-300" />
                            )}
                          </div>
                        )}

                        {/* Top Floating Glass Badges */}
                        <div className="relative z-10 flex items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider backdrop-blur-md ${
                                isMoto
                                  ? "border-cyan-400/40 bg-cyan-500/20 text-cyan-200"
                                  : "border-lime-400/40 bg-lime-400/20 text-lime-200"
                              }`}
                            >
                              {isMoto ? (
                                <>
                                  <Bike className="h-3 w-3" /> MOTO
                                </>
                              ) : (
                                <>
                                  <Car className="h-3 w-3" /> COCHE
                                </>
                              )}
                            </span>
                            <span className="rounded-full border border-white/15 bg-black/50 px-2.5 py-0.5 font-mono text-[10px] text-slate-200 backdrop-blur-md">
                              BOX {String(idx + 1).padStart(2, "0")}
                            </span>
                            {v.is_shared && (
                              <span className="rounded-full bg-sky-500/30 px-2 py-0.5 text-[9px] font-bold uppercase text-sky-200 backdrop-blur-md">
                                Compartido
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingVehicle(v);
                              }}
                              title="Editar vehículo"
                              className="rounded-xl border border-white/10 bg-black/55 p-1.5 text-slate-200 backdrop-blur-md transition hover:border-lime-400/50 hover:text-lime-300"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteVehicle(v);
                              }}
                              title="Eliminar vehículo"
                              className="rounded-xl border border-white/10 bg-black/55 p-1.5 text-slate-300 backdrop-blur-md transition hover:border-red-500/50 hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Bottom Overlaid Vehicle Title */}
                        <div className="relative z-10 mt-8 flex items-end justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="truncate text-2xl font-black tracking-tight text-white drop-shadow">
                              {v.make} {v.model}
                            </h3>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-200">
                              <span className="font-mono font-semibold">
                                {v.year}
                              </span>
                              {v.trim_engine && (
                                <>
                                  <span className="text-slate-500">·</span>
                                  <span className="truncate">{v.trim_engine}</span>
                                </>
                              )}
                              <span className="text-slate-500">·</span>
                              <span className="inline-flex items-center gap-1 font-mono">
                                <Gauge className="h-3.5 w-3.5 text-lime-400" />
                                {v.mileage.toLocaleString("es-ES")} km
                              </span>
                            </div>
                          </div>

                          <span className="shrink-0 rounded-2xl border border-white/15 bg-black/60 px-3 py-1.5 font-mono text-sm font-black text-lime-400 backdrop-blur-md">
                            {prog.pct}%
                          </span>
                        </div>
                      </div>

                      {/* Card Telemetry Footer */}
                      <div className="flex flex-1 flex-col justify-between gap-4 border-t border-white/[0.06] bg-[#0b0e12]/90 p-4 sm:p-5">
                        {v.notes && (
                          <p className="line-clamp-2 text-xs text-slate-400">
                            {v.notes}
                          </p>
                        )}

                        <div className="space-y-3">
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                isMoto
                                  ? "bg-gradient-to-r from-cyan-400 to-emerald-400"
                                  : "bg-gradient-to-r from-lime-400 to-emerald-400"
                              }`}
                              style={{ width: `${prog.pct}%` }}
                            />
                          </div>

                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-3 font-mono text-[11px]">
                              <span className="text-slate-300">
                                <strong>{prog.todo}</strong> pend.
                              </span>
                              <span className="text-amber-400">
                                <strong>{prog.inProgress}</strong> curso
                              </span>
                              <span className="text-lime-400">
                                <strong>{prog.done}</strong> hechas
                              </span>
                            </div>
                            <span className="inline-flex items-center gap-1 font-bold text-lime-400 group-hover:text-lime-300">
                              Entrar al Box
                              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Add New Box Card */}
                <button
                  type="button"
                  onClick={() => setAddVehicleOpen(true)}
                  className="flex min-h-[260px] flex-col items-center justify-center rounded-3xl border-2 border-dashed border-white/10 bg-white/[0.015] p-6 text-center transition hover:border-lime-400/50 hover:bg-lime-400/[0.04]"
                >
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-lime-400/15 text-lime-400">
                    <Plus className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-bold text-white">
                    Abrir nuevo Box
                  </p>
                  <p className="mt-1 max-w-[220px] text-xs text-slate-500">
                    Añade otro coche o moto con catálogo global de marcas y modelos
                  </p>
                </button>
              </div>
            )}
          </div>
        ) : (
          /* ==================== CINEMATIC VEHICLE WORKSPACE ==================== */
          <main className="space-y-5">
            {/* Top Context Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedVehicleId(null)}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#0d1014] px-3.5 py-2 text-xs font-bold text-slate-200 transition hover:border-lime-400/50 hover:text-white"
                >
                  <ArrowLeft className="h-4 w-4 text-lime-400" />
                  Mi Garaje
                </button>

                <button
                  type="button"
                  onClick={() => setWorkshopMode((prev) => !prev)}
                  title="Mantiene la pantalla encendida (Wake Lock), agranda botones para manos sucias y activa lectura por voz"
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                    workshopMode
                      ? "border-lime-400/60 bg-lime-400/20 text-lime-200"
                      : "border-white/10 bg-[#0d1014] text-slate-300 hover:border-lime-400/40 hover:text-white"
                  }`}
                >
                  <Sun
                    className={`h-4 w-4 ${
                      workshopMode ? "text-lime-300" : "text-slate-400"
                    }`}
                  />
                  <span>{workshopMode ? "Modo Taller ON" : "Modo Taller"}</span>
                </button>
              </div>

              {vehicles.length > 1 && (
                <select
                  value={activeVehicle.id}
                  onChange={(e) => {
                    setActiveTab("checklist");
                    setSelectedVehicleId(e.target.value);
                  }}
                  className="rounded-xl border border-white/10 bg-[#0d1014] px-3 py-2 text-xs font-semibold text-slate-200 focus:border-lime-400 focus:outline-none md:hidden"
                >
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.type === "motorcycle" ? "🏍 " : "🚗 "}
                      {v.make} {v.model} ({v.year})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Cinematic Vehicle Hero Card with Radial Gauge */}
            <section className="glass-panel relative overflow-hidden rounded-3xl p-5 sm:p-6">
              {activeVehicle.photo_url && (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={activeVehicle.photo_url}
                    alt={`${activeVehicle.make} ${activeVehicle.model}`}
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#090b0e] via-[#090b0e]/85 to-[#090b0e]/55" />
                </>
              )}

              <div className="relative z-10 flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                <div className="flex items-center gap-4 sm:gap-5">
                  <RadialGauge
                    percent={stats.progress}
                    size={86}
                    strokeWidth={8}
                    label="BOX"
                    accent={activeVehicle.type === "motorcycle" ? "cyan" : "lime"}
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${
                          activeVehicle.type === "motorcycle"
                            ? "border-cyan-400/40 bg-cyan-500/15 text-cyan-300"
                            : "border-lime-400/40 bg-lime-400/15 text-lime-300"
                        }`}
                      >
                        {activeVehicle.type === "motorcycle" ? (
                          <>
                            <Bike className="h-3 w-3" /> Moto
                          </>
                        ) : (
                          <>
                            <Car className="h-3 w-3" /> Coche
                          </>
                        )}
                      </span>
                      <span className="font-mono text-xs text-slate-300">
                        {activeVehicle.year}
                      </span>
                      {activeVehicle.trim_engine && (
                        <span className="rounded-md bg-white/[0.08] px-2 py-0.5 text-xs text-slate-200">
                          {activeVehicle.trim_engine}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 font-mono text-xs text-lime-300">
                        <Gauge className="h-3.5 w-3.5" />
                        {activeVehicle.mileage.toLocaleString("es-ES")} km
                      </span>
                    </div>

                    <h2 className="mt-1.5 text-2xl font-black tracking-tight text-white sm:text-3xl">
                      {activeVehicle.make} {activeVehicle.model}
                    </h2>
                    {activeVehicle.notes && (
                      <p className="mt-1 text-xs text-slate-400 sm:text-sm">
                        {activeVehicle.notes}
                      </p>
                    )}
                  </div>
                </div>

                {/* Primary & Secondary Action Dock */}
                <div className="flex w-full flex-col gap-2 lg:w-auto lg:items-end">
                  <div className="grid grid-cols-2 gap-2 sm:flex">
                    <button
                      onClick={() => setAiOpen(true)}
                      className="inline-flex items-center justify-center gap-2 rounded-2xl bg-lime-400 px-4 py-2.5 text-xs font-extrabold text-black shadow-lg shadow-lime-400/20 transition hover:bg-lime-300 sm:py-2 sm:text-sm"
                    >
                      <Sparkles className="h-4 w-4" />
                      Asistente IA
                    </button>
                    <button
                      onClick={() => {
                        setEditingTask(null);
                        setAddTaskOpen(true);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-xs font-bold text-white transition hover:border-lime-400/50 hover:bg-white/[0.1] sm:py-2 sm:text-sm"
                    >
                      <Plus className="h-4 w-4" />
                      Nueva tarea
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap">
                    <button
                      onClick={() => setEditingVehicle(activeVehicle)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-black/45 px-2.5 py-2 text-[11px] font-semibold text-slate-200 hover:border-lime-400/50 hover:text-white"
                    >
                      <Edit3 className="h-3.5 w-3.5 text-lime-400" />
                      <span>Editar</span>
                    </button>
                    <button
                      onClick={() => setInvoiceOpen(true)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-black/45 px-2.5 py-2 text-[11px] font-semibold text-slate-200 hover:border-amber-400/50 hover:text-white"
                    >
                      <Receipt className="h-3.5 w-3.5 text-amber-400" />
                      <span>Factura IA</span>
                    </button>
                    <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-black/45 px-2.5 py-2 text-[11px] font-semibold text-slate-200 hover:border-cyan-400/50 hover:text-white">
                      <Camera className="h-3.5 w-3.5 text-cyan-400" />
                      <span>Foto</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleUpdateVehiclePhoto(activeVehicle, e)}
                        className="hidden"
                      />
                    </label>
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
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-black/45 px-2.5 py-2 text-[11px] font-semibold text-slate-200 hover:border-emerald-400/50 hover:text-white"
                    >
                      <FileDown className="h-3.5 w-3.5 text-emerald-400" />
                      <span>PDF</span>
                    </button>
                    <button
                      onClick={() => setShareOpen(true)}
                      className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-black/45 px-2.5 py-2 text-[11px] font-semibold text-slate-200 hover:border-cyan-400/50 hover:text-white sm:col-span-1"
                    >
                      <Share2 className="h-3.5 w-3.5 text-cyan-400" />
                      <span>Compartir</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Compact Telemetry Strip */}
              <div className="relative z-10 mt-5 grid grid-cols-2 gap-2.5 border-t border-white/[0.07] pt-4 sm:grid-cols-4">
                <div className="rounded-2xl bg-black/40 px-3.5 py-2.5">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                    Por hacer
                  </p>
                  <p className="mt-0.5 font-mono text-xl font-black text-slate-100">
                    {stats.todo}
                  </p>
                </div>
                <div className="rounded-2xl bg-black/40 px-3.5 py-2.5">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                    En progreso
                  </p>
                  <p className="mt-0.5 font-mono text-xl font-black text-amber-400">
                    {stats.inProgress}
                  </p>
                </div>
                <div className="rounded-2xl bg-black/40 px-3.5 py-2.5">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                    Completadas
                  </p>
                  <p className="mt-0.5 font-mono text-xl font-black text-lime-400">
                    {stats.done}/{stats.total}
                  </p>
                </div>
                <div className="rounded-2xl bg-black/40 px-3.5 py-2.5">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                    Presupuesto est.
                  </p>
                  <p className="mt-0.5 font-mono text-xl font-black text-cyan-300">
                    {stats.totalCost.toLocaleString("es-ES")} €
                  </p>
                </div>
              </div>
            </section>

              {/* Floating Capsule Module Tabs */}
              <nav className="no-scrollbar flex snap-x gap-1.5 overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#0b0e12]/90 p-1.5 backdrop-blur-md">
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
                    id: "fuel" as const,
                    label: "Consumos",
                    count: vehicleFuelLogs.length,
                    icon: Fuel,
                  },
                  {
                    id: "expenses" as const,
                    label: "Gastos",
                    count: 0,
                    icon: BarChart3,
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
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                        active
                          ? "bg-lime-400 text-black shadow shadow-lime-400/20"
                          : "text-slate-400 hover:bg-white/[0.05] hover:text-slate-100"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{tab.label}</span>
                      {tab.count > 0 && (
                        <span
                          className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
                            active
                              ? "bg-black/15 text-black"
                              : "bg-white/[0.07] text-slate-300"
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
              ) : activeTab === "fuel" ? (
                <FuelConsumptionTab
                  vehicle={activeVehicle}
                  logs={vehicleFuelLogs}
                  loading={moduleLoading}
                  onLogsChanged={setVehicleFuelLogs}
                />
              ) : activeTab === "expenses" ? (
                <ExpensesDashboardTab
                  vehicle={activeVehicle}
                  tasks={vehicleTasks}
                  parts={vehicleParts}
                  logs={vehicleLogs}
                  onOpenInvoiceScanner={() => setInvoiceOpen(true)}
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
                        className={`group rounded-2xl border border-l-4 p-4 transition ${
                          isDone
                            ? "border-white/[0.05] border-l-emerald-500/60 bg-[#0b0e12]/60 opacity-70"
                            : task.priority === "critical"
                              ? "border-white/[0.08] border-l-rose-500 bg-[#0f1319] hover:border-white/20"
                              : task.priority === "high"
                                ? "border-white/[0.08] border-l-amber-400 bg-[#0f1319] hover:border-white/20"
                                : task.priority === "medium"
                                  ? "border-white/[0.08] border-l-cyan-400 bg-[#0f1319] hover:border-white/20"
                                  : "border-white/[0.08] border-l-slate-500 bg-[#0f1319] hover:border-white/20"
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

                            {/* Explicit Status Progression Button + Workshop Mode Voice */}
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleChangeStatus(
                                    task,
                                    NEXT_STATUS[task.status]
                                  )
                                }
                                className={`inline-flex items-center gap-1.5 rounded-lg border font-semibold transition ${
                                  workshopMode ? "px-4 py-2.5 text-sm" : "px-3 py-1.5 text-xs"
                                } ${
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

                              {workshopMode && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    speakText(
                                      `${task.title}. ${task.description || ""} ${
                                        task.parts_needed
                                          ? `Repuestos: ${task.parts_needed}`
                                          : ""
                                      }`
                                    )
                                  }
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2.5 text-sm font-semibold text-cyan-200 hover:bg-cyan-500/25"
                                >
                                  <Volume2 className="h-4 w-4" />
                                  <span>Leer</span>
                                </button>
                              )}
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
          </main>
        )}
      </div>

      {/* Instagram-style Persistent Mobile Bottom Navigation Bar */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-[60] border-t border-white/10 bg-[#080a0d]/95 backdrop-blur-xl md:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5 items-center px-1 pt-1.5">
          <button
            type="button"
            onClick={() => {
              setInventoryOpen(false);
              setProfileOpen(false);
              setAdminOpen(false);
              setAddVehicleOpen(false);
              setEditingVehicle(null);
              setAiOpen(false);
              setShareOpen(false);
              setInvoiceOpen(false);
              setSelectedVehicleId(null);
            }}
            className={`flex flex-col items-center gap-0.5 rounded-xl py-1 text-[10px] font-semibold transition ${
              !inventoryOpen && !profileOpen && !adminOpen && !addVehicleOpen
                ? "text-lime-400"
                : "text-slate-400"
            }`}
          >
            <Car className="h-5 w-5" />
            <span>Garaje</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setProfileOpen(false);
              setAdminOpen(false);
              setAddVehicleOpen(false);
              setInventoryOpen((prev) => !prev);
            }}
            className={`flex flex-col items-center gap-0.5 rounded-xl py-1 text-[10px] font-semibold transition ${
              inventoryOpen ? "text-lime-400" : "text-slate-400"
            }`}
          >
            <Boxes className="h-5 w-5" />
            <span>Stock</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setInventoryOpen(false);
              setProfileOpen(false);
              setAdminOpen(false);
              setAddVehicleOpen((prev) => !prev);
            }}
            className="flex flex-col items-center justify-center"
            aria-label="Añadir vehículo"
          >
            <span
              className={`flex h-10 w-10 items-center justify-center rounded-2xl transition ${
                addVehicleOpen
                  ? "bg-white text-black"
                  : "bg-lime-400 text-black shadow-lg shadow-lime-400/25"
              }`}
            >
              <Plus className="h-5 w-5 stroke-[2.5]" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setInventoryOpen(false);
              setAdminOpen(false);
              setAddVehicleOpen(false);
              setProfileOpen((prev) => !prev);
            }}
            className={`flex flex-col items-center gap-0.5 rounded-xl py-1 text-[10px] font-semibold transition ${
              profileOpen ? "text-lime-400" : "text-slate-400"
            }`}
          >
            <User className="h-5 w-5" />
            <span>Perfil</span>
          </button>

          {user.role === "admin" ? (
            <button
              type="button"
              onClick={() => {
                setInventoryOpen(false);
                setProfileOpen(false);
                setAddVehicleOpen(false);
                setAdminOpen((prev) => !prev);
              }}
              className={`flex flex-col items-center gap-0.5 rounded-xl py-1 text-[10px] font-semibold transition ${
                adminOpen ? "text-lime-400" : "text-amber-300"
              }`}
            >
              <Shield className="h-5 w-5" />
              <span>Admin</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleLogout}
              className="flex flex-col items-center gap-0.5 rounded-xl py-1 text-[10px] font-semibold text-slate-400"
            >
              <LogOut className="h-5 w-5" />
              <span>Salir</span>
            </button>
          )}
        </div>
      </nav>
      </div>

      {/* Modals & Drawers */}
      <AddVehicleModal
        open={addVehicleOpen}
        onClose={() => setAddVehicleOpen(false)}
        onCreate={handleCreateVehicle}
      />

      <EditVehicleModal
        open={Boolean(editingVehicle)}
        vehicle={editingVehicle}
        onClose={() => setEditingVehicle(null)}
        onSave={handleSaveVehicleEdit}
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
        onAccountDeleted={async () => {
          await clearOfflineData();
          try {
            Object.keys(window.localStorage).forEach((k) => {
              if (k.startsWith("pitcheck_")) window.localStorage.removeItem(k);
            });
          } catch {
            // ignore
          }
          setPendingSyncCount(0);
          setUser(null);
          setVehicles([]);
          setTasks([]);
          setSelectedVehicleId(null);
        }}
      />

      <GarageInventoryModal
        open={inventoryOpen}
        onClose={() => setInventoryOpen(false)}
      />

      <ShareVehicleModal
        open={shareOpen}
        vehicle={activeVehicle}
        onClose={() => setShareOpen(false)}
      />

      <InvoiceScannerModal
        open={invoiceOpen}
        vehicle={activeVehicle}
        onClose={() => setInvoiceOpen(false)}
        onImported={({ log, parts }) => {
          if (log) setVehicleLogs((prev) => [log, ...prev]);
          if (parts && parts.length > 0) {
            setVehicleParts((prev) => [...parts, ...prev]);
          }
        }}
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
