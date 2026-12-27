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
    const cars = vehicles.filter((v) => v.type === "car").length;
    const motos = vehicles.filter((v) => v.type === "motorcycle").length;
    return { todo, inProgress, done, cars, motos };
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
      <div className="bg-telemetry-grid flex min-h-screen items-center justify-center bg-[#07080a] text-slate-400">
        <Loader2 className="mr-2.5 h-5 w-5 animate-spin text-orange-500" />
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
    <div className="bg-telemetry-grid flex min-h-screen flex-col bg-[#07080a] text-slate-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#1d232f] bg-[#0a0c10]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => setSelectedVehicleId(null)}
            className="flex items-center gap-3 text-left transition hover:opacity-90"
            title="Volver a Mi Garaje"
          >
            <PitCheckLogo className="h-10 w-10 shrink-0 drop-shadow-[0_4px_14px_rgba(255,90,31,0.22)]" />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight text-white">
                  PitCheck <span className="text-orange-500">Motorsport</span>
                </h1>
                <span className="hidden rounded-md border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-300 sm:inline-block">
                  GARAGE OS
                </span>
              </div>
              <p className="hidden text-[11px] text-slate-400 sm:block">
                Box de{" "}
                <span className="text-slate-200">{user.displayName}</span> (
                <span className="font-mono">@{user.username}</span>)
              </p>
            </div>
          </button>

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
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-200">
                <RefreshCw className="h-3.5 w-3.5 animate-spin text-cyan-400" />
                <span className="hidden sm:inline">Sincronizando...</span>
              </span>
            ) : pendingSyncCount > 0 ? (
              <button
                onClick={syncPendingAndRefresh}
                title="Sincronizar cambios locales pendientes"
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25"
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
              onClick={() => setInventoryOpen(true)}
              title="Inventario de consumibles y herramientas del garaje"
              className="hidden items-center gap-1.5 rounded-xl border border-[#222936] bg-[#11151d] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-cyan-500/50 hover:text-white md:inline-flex"
            >
              <Boxes className="h-3.5 w-3.5 text-cyan-400" />
              <span>Inventario</span>
            </button>

            <button
              onClick={() => setProfileOpen(true)}
              title="Gestionar mi perfil"
              className="hidden items-center gap-1.5 rounded-xl border border-[#222936] bg-[#11151d] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:text-white md:inline-flex"
            >
              <User className="h-3.5 w-3.5 text-cyan-400" />
              <span>Mi perfil</span>
            </button>

            {user.role === "admin" && (
              <button
                onClick={() => setAdminOpen(true)}
                className="hidden items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/20 md:inline-flex"
              >
                <Shield className="h-3.5 w-3.5" />
                <span>Admin</span>
              </button>
            )}

            <button
              onClick={() => setAddVehicleOpen(true)}
              className="hidden items-center gap-1.5 rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow shadow-orange-600/20 transition hover:brightness-110 md:inline-flex"
            >
              <Plus className="h-4 w-4" />
              <span>Añadir vehículo</span>
            </button>

            <button
              onClick={handleLogout}
              title="Cerrar sesión"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#222936] bg-[#11151d] px-2.5 py-1.5 text-xs text-slate-300 transition hover:border-slate-600 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content: Either GARAGE SHOWROOM (Home) or FULL-WIDTH VEHICLE WORKSPACE */}
      <div className="mx-auto w-full max-w-7xl flex-1 px-3.5 pb-24 pt-4 sm:px-6 sm:py-6 md:pb-8">
        {!activeVehicle ? (
          /* ==================== GARAGE SHOWROOM HOME ==================== */
          <div className="space-y-6">
            {/* Showroom Hero & Fleet Telemetry */}
            <section className="relative overflow-hidden rounded-3xl border border-[#222936] bg-gradient-to-br from-[#12161f] via-[#0d1016] to-[#080a0d] p-6 sm:p-8">
              <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-500/30 bg-orange-500/10 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-orange-400">
                    MI GARAJE PRIVADO
                  </span>
                  <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                    Bienvenido al Box,{" "}
                    <span className="bg-gradient-to-r from-orange-400 to-amber-300 bg-clip-text text-transparent">
                      {user.displayName}
                    </span>
                  </h2>
                  <p className="mt-2 max-w-xl text-sm text-slate-400">
                    Selecciona un coche o una moto para abrir su checklist,
                    ficha técnica verificada, recambios, libro de revisiones y
                    setups.
                  </p>
                </div>

                {/* Fleet KPIs */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-2xl border border-[#202733] bg-[#090b0f]/90 px-4 py-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Vehículos
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold text-white">
                      {vehicles.length}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {fleetStats.cars} coches · {fleetStats.motos} motos
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#202733] bg-[#090b0f]/90 px-4 py-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Por hacer
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold text-slate-200">
                      {fleetStats.todo}
                    </p>
                    <p className="text-[10px] text-slate-500">Pendientes</p>
                  </div>
                  <div className="rounded-2xl border border-[#202733] bg-[#090b0f]/90 px-4 py-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      En progreso
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold text-orange-400">
                      {fleetStats.inProgress}
                    </p>
                    <p className="text-[10px] text-slate-500">En marcha</p>
                  </div>
                  <div className="rounded-2xl border border-[#202733] bg-[#090b0f]/90 px-4 py-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Completadas
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold text-emerald-400">
                      {fleetStats.done}
                    </p>
                    <p className="text-[10px] text-slate-500">Finalizadas</p>
                  </div>
                </div>
              </div>
            </section>

            {/* Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 rounded-2xl border border-[#202733] bg-[#0e1116] p-1">
                {(["all", "car", "motorcycle"] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setVehicleTypeFilter(t)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                      vehicleTypeFilter === t
                        ? "bg-orange-500 text-white shadow"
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

              <button
                onClick={() => setAddVehicleOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-orange-500/40 bg-orange-500/10 px-4 py-2 text-xs font-semibold text-orange-300 transition hover:bg-orange-500/20"
              >
                <Plus className="h-4 w-4" />
                Nuevo vehículo en el box
              </button>
            </div>

            {/* Garage Bays Grid */}
            {loading ? (
              <div className="flex items-center justify-center rounded-3xl border border-[#1f2633] bg-[#0e1116] py-20 text-sm text-slate-400">
                <Loader2 className="mr-2.5 h-5 w-5 animate-spin text-orange-500" />
                Abriendo las puertas del garaje...
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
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
                      className="group relative flex cursor-pointer flex-col overflow-hidden rounded-3xl border border-[#222936] bg-[#0e1116] transition duration-200 hover:-translate-y-1 hover:border-orange-500/60 hover:shadow-2xl hover:shadow-orange-500/10"
                    >
                      {/* Pit Bay Visual Header */}
                      <div
                        className={`relative overflow-hidden border-b border-[#1d2430] px-5 pb-4 pt-5 ${
                          v.photo_url
                            ? "min-h-[168px] flex flex-col justify-between"
                            : isMoto
                              ? "bg-gradient-to-br from-cyan-500/15 via-[#121822] to-[#0e1116]"
                              : "bg-gradient-to-br from-orange-500/15 via-[#171314] to-[#0e1116]"
                        }`}
                      >
                        {v.photo_url ? (
                          <>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={v.photo_url}
                              alt={`${v.make} ${v.model}`}
                              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55 transition duration-500 group-hover:scale-105"
                            />
                            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0e1116] via-[#0e1116]/65 to-[#0e1116]/30" />
                          </>
                        ) : (
                          <div className="pointer-events-none absolute -bottom-3 -right-3 opacity-[0.07] transition duration-300 group-hover:scale-110 group-hover:opacity-[0.13]">
                            {isMoto ? (
                              <Bike className="h-28 w-28 text-cyan-300" />
                            ) : (
                              <Car className="h-28 w-28 text-orange-400" />
                            )}
                          </div>
                        )}

                        <div className="relative z-10 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${
                                isMoto
                                  ? "border-cyan-500/40 bg-cyan-500/15 text-cyan-300"
                                  : "border-orange-500/40 bg-orange-500/15 text-orange-300"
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
                            <span className="font-mono text-[10px] text-slate-500">
                              BOX #{String(idx + 1).padStart(2, "0")}
                            </span>
                            {v.is_shared && (
                              <span className="rounded-md bg-sky-500/20 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-sky-300">
                                Compartido
                              </span>
                            )}
                          </div>

                          <div className="relative z-10 flex items-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingVehicle(v);
                              }}
                              title="Editar datos del vehículo"
                              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-orange-500/20 hover:text-orange-300"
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
                              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-red-500/20 hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="relative z-10">
                        <h3 className="mt-4 text-xl font-extrabold tracking-tight text-white drop-shadow">
                          {v.make} {v.model}
                        </h3>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-300">
                          <span className="font-mono text-slate-200">
                            {v.year}
                          </span>
                          {v.trim_engine && (
                            <>
                              <span>·</span>
                              <span className="truncate">{v.trim_engine}</span>
                            </>
                          )}
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 font-mono text-slate-200">
                            <Gauge className="h-3 w-3 text-orange-400" />
                            {v.mileage.toLocaleString("es-ES")} km
                          </span>
                        </div>
                        </div>
                      </div>

                      {/* Card Body */}
                      <div className="flex flex-1 flex-col justify-between p-5">
                        {v.notes ? (
                          <p className="line-clamp-2 text-xs leading-relaxed text-slate-400">
                            {v.notes}
                          </p>
                        ) : (
                          <p className="text-xs italic text-slate-600">
                            Sin notas de proyecto todavía.
                          </p>
                        )}

                        <div className="mt-5 space-y-3">
                          {/* Mini status pills */}
                          <div className="grid grid-cols-3 gap-2 text-center">
                            <div className="rounded-xl border border-[#1d2430] bg-[#090b0f] py-2">
                              <p className="font-mono text-sm font-bold text-slate-200">
                                {prog.todo}
                              </p>
                              <p className="text-[10px] text-slate-500">
                                Por hacer
                              </p>
                            </div>
                            <div className="rounded-xl border border-[#1d2430] bg-[#090b0f] py-2">
                              <p className="font-mono text-sm font-bold text-orange-400">
                                {prog.inProgress}
                              </p>
                              <p className="text-[10px] text-slate-500">
                                En curso
                              </p>
                            </div>
                            <div className="rounded-xl border border-[#1d2430] bg-[#090b0f] py-2">
                              <p className="font-mono text-sm font-bold text-emerald-400">
                                {prog.done}
                              </p>
                              <p className="text-[10px] text-slate-500">
                                Hechas
                              </p>
                            </div>
                          </div>

                          {/* Progress bar */}
                          <div>
                            <div className="mb-1.5 flex items-center justify-between text-[11px]">
                              <span className="text-slate-400">
                                Progreso del proyecto
                              </span>
                              <span className="font-mono font-bold text-white">
                                {prog.pct}%
                              </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-[#080a0d]">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${
                                  isMoto
                                    ? "bg-gradient-to-r from-cyan-500 to-emerald-400"
                                    : "bg-gradient-to-r from-orange-500 to-emerald-400"
                                }`}
                                style={{ width: `${prog.pct}%` }}
                              />
                            </div>
                          </div>

                          {/* Open CTA */}
                          <div className="flex items-center justify-between border-t border-[#1d2430] pt-3 text-xs font-semibold text-orange-400 group-hover:text-orange-300">
                            <span>Abrir proyecto completo</span>
                            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Add New Bay Card */}
                <button
                  type="button"
                  onClick={() => setAddVehicleOpen(true)}
                  className="flex min-h-[290px] flex-col items-center justify-center rounded-3xl border-2 border-dashed border-[#232b38] bg-[#0b0e13]/60 p-6 text-center transition hover:border-orange-500/60 hover:bg-[#11151e]"
                >
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-500/15 text-orange-400">
                    <Plus className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-semibold text-white">
                    Añadir coche o moto
                  </p>
                  <p className="mt-1 max-w-[220px] text-xs text-slate-500">
                    Abre un nuevo box con catálogo global de marcas y modelos
                  </p>
                </button>
              </div>
            )}
          </div>
        ) : (
          /* ==================== FULL-WIDTH VEHICLE WORKSPACE ==================== */
          <main className="space-y-5">
            {/* Back to Garage + Workshop Mode + Quick Switcher Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedVehicleId(null)}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#222936] bg-[#0e1116] px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-orange-500/50 hover:text-white"
                >
                  <ArrowLeft className="h-4 w-4 text-orange-400" />
                  Volver a Mi Garaje
                </button>

                <button
                  type="button"
                  onClick={() => setWorkshopMode((prev) => !prev)}
                  title="Mantiene la pantalla encendida (Wake Lock), agranda botones para manos sucias y activa lectura por voz"
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                    workshopMode
                      ? "border-amber-400/60 bg-amber-500/20 text-amber-200 shadow shadow-amber-500/20"
                      : "border-[#222936] bg-[#0e1116] text-slate-300 hover:border-amber-500/50 hover:text-white"
                  }`}
                >
                  <Sun className={`h-4 w-4 ${workshopMode ? "text-amber-300" : "text-slate-400"}`} />
                  <span>{workshopMode ? "Modo Taller ACTIVO" : "Modo Taller"}</span>
                </button>
              </div>

              {vehicles.length > 1 && (
                <select
                  value={activeVehicle.id}
                  onChange={(e) => {
                    setActiveTab("checklist");
                    setSelectedVehicleId(e.target.value);
                  }}
                  className="rounded-xl border border-[#222936] bg-[#0e1116] px-3 py-2 text-xs font-medium text-slate-200 focus:border-orange-500 focus:outline-none"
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

            {/* Vehicle Telemetry Header Card */}
            <section className="relative overflow-hidden rounded-3xl border border-[#222936] bg-gradient-to-br from-[#141821] via-[#0e1116] to-[#090b0f] p-5 sm:p-6">
              {activeVehicle.photo_url && (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={activeVehicle.photo_url}
                    alt={`${activeVehicle.make} ${activeVehicle.model}`}
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0e1116] via-[#0e1116]/85 to-[#0e1116]/55" />
                </>
              )}
              <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${
                        activeVehicle.type === "motorcycle"
                          ? "border-cyan-500/40 bg-cyan-500/15 text-cyan-300"
                          : "border-orange-500/40 bg-orange-500/15 text-orange-300"
                      }`}
                    >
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
                      <span className="rounded-md bg-[#1a202c] px-2 py-0.5 text-xs text-slate-300">
                        {activeVehicle.trim_engine}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-300">
                      <Gauge className="h-3.5 w-3.5 text-orange-400" />
                      {activeVehicle.mileage.toLocaleString("es-ES")} km
                    </span>
                  </div>

                  <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                    {activeVehicle.make} {activeVehicle.model}
                  </h2>
                  {activeVehicle.notes && (
                    <p className="mt-1 text-sm text-slate-400">
                      {activeVehicle.notes}
                    </p>
                  )}
                </div>

                {/* Primary Actions — Touch-optimized 2-col primary + 3-col secondary on mobile */}
                <div className="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
                  <div className="grid grid-cols-2 gap-2 sm:flex">
                    <button
                      onClick={() => setAiOpen(true)}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-3.5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-orange-600/25 transition hover:brightness-110 sm:py-2 sm:text-sm"
                    >
                      <Sparkles className="h-4 w-4" />
                      Asistente IA
                    </button>
                    <button
                      onClick={() => {
                        setEditingTask(null);
                        setAddTaskOpen(true);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#2a3344] bg-[#151a24] px-3.5 py-2.5 text-xs font-medium text-white transition hover:border-orange-500/60 hover:bg-[#1b2230] sm:py-2 sm:text-sm"
                    >
                      <Plus className="h-4 w-4" />
                      Nueva tarea
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap">
                    <button
                      onClick={() => setEditingVehicle(activeVehicle)}
                      title="Editar datos del vehículo"
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#2a3344] bg-[#11151d] px-2.5 py-2 text-[11px] font-medium text-slate-200 transition hover:border-orange-500/60 hover:text-white sm:text-xs"
                    >
                      <Edit3 className="h-3.5 w-3.5 text-orange-400" />
                      <span>Editar</span>
                    </button>
                    <button
                      onClick={() => setInvoiceOpen(true)}
                      title="Escanear factura o ticket con IA"
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#2a3344] bg-[#11151d] px-2.5 py-2 text-[11px] font-medium text-slate-200 transition hover:border-orange-500/60 hover:text-white sm:text-xs"
                    >
                      <Receipt className="h-3.5 w-3.5 text-orange-400" />
                      <span>Factura IA</span>
                    </button>
                    <label
                      title="Subir o cambiar foto del vehículo"
                      className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#2a3344] bg-[#11151d] px-2.5 py-2 text-[11px] font-medium text-slate-200 transition hover:border-amber-500/60 hover:text-white sm:text-xs"
                    >
                      <Camera className="h-3.5 w-3.5 text-amber-400" />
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
                      title="Exportar Dossier técnico y de mantenimiento en PDF"
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#2a3344] bg-[#11151d] px-2.5 py-2 text-[11px] font-medium text-slate-200 transition hover:border-emerald-500/60 hover:text-white sm:text-xs"
                    >
                      <FileDown className="h-3.5 w-3.5 text-emerald-400" />
                      <span>PDF</span>
                    </button>
                    <button
                      onClick={() => setShareOpen(true)}
                      title="Compartir vehículo (enlace público o colaborador)"
                      className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#2a3344] bg-[#11151d] px-2.5 py-2 text-[11px] font-medium text-slate-200 transition hover:border-cyan-500/60 hover:text-white sm:col-span-1 sm:text-xs"
                    >
                      <Share2 className="h-3.5 w-3.5 text-cyan-400" />
                      <span>Compartir</span>
                    </button>
                  </div>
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
              <nav className="no-scrollbar flex snap-x gap-1.5 overflow-x-auto rounded-2xl border border-[#1f2638] bg-[#0e1116] p-1.5">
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
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                        active
                          ? "bg-orange-500 text-white shadow shadow-orange-500/20"
                          : "text-slate-400 hover:bg-[#171d29] hover:text-slate-100"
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

      {/* Mobile Bottom Navigation Bar */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-[#1d232f] bg-[#0a0c10]/95 backdrop-blur-lg md:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5 items-center px-2 pt-1.5">
          <button
            type="button"
            onClick={() => setSelectedVehicleId(null)}
            className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium transition ${
              !activeVehicle ? "text-orange-400" : "text-slate-400"
            }`}
          >
            <Car className="h-5 w-5" />
            <span>Garaje</span>
          </button>

          <button
            type="button"
            onClick={() => setInventoryOpen(true)}
            className="flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium text-slate-400 active:text-cyan-400"
          >
            <Boxes className="h-5 w-5" />
            <span>Inventario</span>
          </button>

          <button
            type="button"
            onClick={() => setAddVehicleOpen(true)}
            className="flex flex-col items-center justify-center"
            aria-label="Añadir vehículo"
          >
            <span className="flex h-11 w-11 -translate-y-2 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 text-white shadow-lg shadow-orange-600/35 ring-4 ring-[#0a0c10]">
              <Plus className="h-6 w-6" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            className="flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium text-slate-400 active:text-white"
          >
            <User className="h-5 w-5" />
            <span>Perfil</span>
          </button>

          {user.role === "admin" ? (
            <button
              type="button"
              onClick={() => setAdminOpen(true)}
              className="flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium text-amber-300"
            >
              <Shield className="h-5 w-5" />
              <span>Admin</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleLogout}
              className="flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium text-slate-400"
            >
              <LogOut className="h-5 w-5" />
              <span>Salir</span>
            </button>
          )}
        </div>
      </nav>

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
