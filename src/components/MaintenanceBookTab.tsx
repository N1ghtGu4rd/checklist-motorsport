"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  Circle,
  Gauge,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import {
  CATEGORY_META,
  MaintenanceLog,
  MaintenanceReminder,
  TaskCategory,
  Vehicle,
} from "@/types/garage";
import {
  saveVehicleModulesCache,
  sendOrQueueMutation,
} from "@/lib/offline-modules";

interface MaintenanceBookTabProps {
  vehicle: Vehicle;
  logs: MaintenanceLog[];
  reminders: MaintenanceReminder[];
  loading: boolean;
  onChanged: (logs: MaintenanceLog[], reminders: MaintenanceReminder[]) => void;
}

function getReminderSeverity(
  r: MaintenanceReminder,
  currentMileage: number
): "done" | "overdue" | "soon" | "ok" {
  if (r.completed) return "done";
  const today = new Date();
  if (r.due_date) {
    const due = new Date(r.due_date);
    const diffDays = Math.ceil((due.getTime() - today.getTime()) / 86400000);
    if (diffDays < 0) return "overdue";
    if (diffDays <= 30) return "soon";
  }
  if (r.due_mileage && r.due_mileage > 0) {
    const diffKm = r.due_mileage - currentMileage;
    if (diffKm <= 0) return "overdue";
    if (diffKm <= 1000) return "soon";
  }
  return "ok";
}

export function MaintenanceBookTab({
  vehicle,
  logs,
  reminders,
  loading,
  onChanged,
}: MaintenanceBookTabProps) {
  // Reminder form
  const [remTitle, setRemTitle] = useState("");
  const [remDate, setRemDate] = useState("");
  const [remKm, setRemKm] = useState("");
  const [addingRem, setAddingRem] = useState(false);

  // Log form
  const [logTitle, setLogTitle] = useState("");
  const [logCategory, setLogCategory] = useState<TaskCategory>("fluidos");
  const [logDate, setLogDate] = useState(new Date().toISOString().slice(0, 10));
  const [logKm, setLogKm] = useState(vehicle.mileage);
  const [logCost, setLogCost] = useState(0);
  const [logWorkshop, setLogWorkshop] = useState("");
  const [logNotes, setLogNotes] = useState("");
  const [addingLog, setAddingLog] = useState(false);

  const totalSpent = logs.reduce((s, l) => s + (Number(l.cost) || 0), 0);

  async function handleAddReminder(e: React.FormEvent) {
    e.preventDefault();
    if (!remTitle.trim()) return;
    setAddingRem(true);
    try {
      const payload = {
        kind: "reminder",
        title: remTitle.trim(),
        due_date: remDate || null,
        due_mileage: remKm ? Number(remKm) : null,
      };
      const tempRem: MaintenanceReminder = {
        id: `offline-rem-${crypto.randomUUID()}`,
        vehicle_id: vehicle.id,
        title: payload.title,
        due_date: payload.due_date,
        due_mileage: payload.due_mileage,
        notes: "",
        completed: false,
        created_at: new Date().toISOString(),
      };
      const res = await sendOrQueueMutation<{ reminder?: MaintenanceReminder }>(
        `/api/vehicles/${vehicle.id}/maintenance`,
        "POST",
        payload
      );
      if (res.ok) {
        const nextReminders = [res.data?.reminder ?? tempRem, ...reminders];
        onChanged(logs, nextReminders);
        saveVehicleModulesCache(vehicle.id, { reminders: nextReminders });
        setRemTitle("");
        setRemDate("");
        setRemKm("");
      }
    } finally {
      setAddingRem(false);
    }
  }

  async function handleToggleReminder(r: MaintenanceReminder) {
    const nextCompleted = !r.completed;
    const nextReminders = reminders.map((x) =>
      x.id === r.id ? { ...x, completed: nextCompleted } : x
    );
    onChanged(logs, nextReminders);
    saveVehicleModulesCache(vehicle.id, { reminders: nextReminders });
    if (!r.id.startsWith("offline-")) {
      await sendOrQueueMutation(
        `/api/vehicles/${vehicle.id}/maintenance`,
        "PATCH",
        { reminderId: r.id, completed: nextCompleted }
      );
    }
  }

  async function handleDeleteReminder(id: string) {
    const nextReminders = reminders.filter((x) => x.id !== id);
    onChanged(logs, nextReminders);
    saveVehicleModulesCache(vehicle.id, { reminders: nextReminders });
    if (!id.startsWith("offline-")) {
      await sendOrQueueMutation(
        `/api/vehicles/${vehicle.id}/maintenance?kind=reminder&itemId=${id}`,
        "DELETE"
      );
    }
  }

  async function handleAddLog(e: React.FormEvent) {
    e.preventDefault();
    if (!logTitle.trim()) return;
    setAddingLog(true);
    try {
      const payload = {
        kind: "log",
        title: logTitle.trim(),
        category: logCategory,
        service_date: logDate,
        mileage: logKm,
        cost: logCost,
        workshop: logWorkshop.trim(),
        notes: logNotes.trim(),
      };
      const tempLog: MaintenanceLog = {
        id: `offline-log-${crypto.randomUUID()}`,
        vehicle_id: vehicle.id,
        title: payload.title,
        category: payload.category,
        service_date: payload.service_date,
        mileage: payload.mileage,
        cost: payload.cost,
        workshop: payload.workshop,
        notes: payload.notes,
        created_at: new Date().toISOString(),
      };
      const res = await sendOrQueueMutation<{ log?: MaintenanceLog }>(
        `/api/vehicles/${vehicle.id}/maintenance`,
        "POST",
        payload
      );
      if (res.ok) {
        const nextLogs = [res.data?.log ?? tempLog, ...logs];
        onChanged(nextLogs, reminders);
        saveVehicleModulesCache(vehicle.id, { logs: nextLogs });
        setLogTitle("");
        setLogCost(0);
        setLogWorkshop("");
        setLogNotes("");
      }
    } finally {
      setAddingLog(false);
    }
  }

  async function handleDeleteLog(id: string) {
    const nextLogs = logs.filter((x) => x.id !== id);
    onChanged(nextLogs, reminders);
    saveVehicleModulesCache(vehicle.id, { logs: nextLogs });
    if (!id.startsWith("offline-")) {
      await sendOrQueueMutation(
        `/api/vehicles/${vehicle.id}/maintenance?kind=log&itemId=${id}`,
        "DELETE"
      );
    }
  }

  if (loading) {
    return (
      <div className="py-12 text-center text-xs text-slate-400">
        Cargando libro de mantenimiento...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* REMINDERS SECTION */}
      <section className="rounded-2xl border border-[#22293d] bg-[#10141f] p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
            <Bell className="h-4 w-4 text-amber-400" />
            Alertas y Recordatorios (ITV, Seguro, Aceite, Frenos)
          </h3>
        </div>

        <form
          onSubmit={handleAddReminder}
          className="grid grid-cols-1 gap-2.5 sm:grid-cols-12"
        >
          <input
            type="text"
            required
            value={remTitle}
            onChange={(e) => setRemTitle(e.target.value)}
            placeholder="Ej. Pasar ITV / Cambio aceite 10.000 km / Seguro"
            className="rounded-lg border border-[#252c40] bg-[#0a0d14] px-3 py-2 text-xs text-white placeholder-slate-500 sm:col-span-5"
          />
          <input
            type="date"
            value={remDate}
            onChange={(e) => setRemDate(e.target.value)}
            title="Fecha límite"
            className="rounded-lg border border-[#252c40] bg-[#0a0d14] px-3 py-2 text-xs text-white sm:col-span-3"
          />
          <input
            type="number"
            step="any"
            min={0}
            value={remKm}
            onChange={(e) => setRemKm(e.target.value)}
            placeholder="Objetivo km (ej. 195000)"
            className="rounded-lg border border-[#252c40] bg-[#0a0d14] px-3 py-2 text-xs text-white placeholder-slate-500 sm:col-span-2"
          />
          <button
            type="submit"
            disabled={addingRem || !remTitle.trim()}
            className="inline-flex items-center justify-center gap-1 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-50 sm:col-span-2"
          >
            {addingRem ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            Añadir
          </button>
        </form>

        {reminders.length === 0 ? (
          <p className="text-xs text-slate-500">
            No tienes alertas creadas. Añade tu próxima ITV o cambio de aceite.
          </p>
        ) : (
          <div className="space-y-2">
            {reminders.map((r) => {
              const sev = getReminderSeverity(r, vehicle.mileage);
              const badgeStyle =
                sev === "overdue"
                  ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
                  : sev === "soon"
                    ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                    : sev === "done"
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                      : "border-slate-600/40 bg-slate-800 text-slate-300";
              return (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1f2638] bg-[#0b0e16] px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleToggleReminder(r)}
                      className="text-slate-400 hover:text-emerald-400"
                    >
                      {r.completed ? (
                        <CheckCircle2 className="h-4.5 w-4.5 text-emerald-400" />
                      ) : (
                        <Circle className="h-4.5 w-4.5" />
                      )}
                    </button>
                    <div>
                      <p
                        className={`text-xs font-semibold ${
                          r.completed
                            ? "text-slate-500 line-through"
                            : "text-white"
                        }`}
                      >
                        {r.title}
                      </p>
                      <div className="mt-0.5 flex flex-wrap gap-3 text-[11px] text-slate-400">
                        {r.due_date && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3" /> {r.due_date}
                          </span>
                        )}
                        {r.due_mileage && (
                          <span className="inline-flex items-center gap-1 font-mono">
                            <Gauge className="h-3 w-3" />{" "}
                            {r.due_mileage.toLocaleString("es-ES")} km
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold ${badgeStyle}`}
                    >
                      {sev === "overdue" && <AlertTriangle className="h-3 w-3" />}
                      {sev === "overdue"
                        ? "Vencido"
                        : sev === "soon"
                          ? "Próximo"
                          : sev === "done"
                            ? "Hecho"
                            : "Al día"}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteReminder(r.id)}
                      className="text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* MAINTENANCE BOOK LOGS */}
      <section className="rounded-2xl border border-[#22293d] bg-[#10141f] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
            <BookOpen className="h-4 w-4 text-emerald-400" />
            Libro de Revisiones e Intervenciones ({logs.length})
          </h3>
          <span className="font-mono text-xs text-emerald-400">
            Total registrado: {totalSpent.toLocaleString("es-ES")} €
          </span>
        </div>

        <form
          onSubmit={handleAddLog}
          className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4"
        >
          <input
            type="text"
            required
            value={logTitle}
            onChange={(e) => setLogTitle(e.target.value)}
            placeholder="Intervención * (ej. Cambio aceite + filtro)"
            className="rounded-lg border border-[#252c40] bg-[#0a0d14] px-3 py-2 text-xs text-white placeholder-slate-500 sm:col-span-2"
          />
          <select
            value={logCategory}
            onChange={(e) => setLogCategory(e.target.value as TaskCategory)}
            className="rounded-lg border border-[#252c40] bg-[#0a0d14] px-3 py-2 text-xs text-white"
          >
            {Object.entries(CATEGORY_META).map(([k, m]) => (
              <option key={k} value={k}>
                {m.label}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={logDate}
            onChange={(e) => setLogDate(e.target.value)}
            className="rounded-lg border border-[#252c40] bg-[#0a0d14] px-3 py-2 text-xs text-white"
          />
          <input
            type="number"
            step="any"
            min={0}
            value={logKm}
            onChange={(e) => setLogKm(Number(e.target.value))}
            placeholder="Kilómetros"
            className="rounded-lg border border-[#252c40] bg-[#0a0d14] px-3 py-2 text-xs text-white"
          />
          <input
            type="number"
            step="0.01"
            min={0}
            value={logCost}
            onChange={(e) => setLogCost(Number(e.target.value))}
            placeholder="Coste €"
            className="rounded-lg border border-[#252c40] bg-[#0a0d14] px-3 py-2 text-xs text-white"
          />
          <input
            type="text"
            value={logWorkshop}
            onChange={(e) => setLogWorkshop(e.target.value)}
            placeholder="Taller / Hecho en casa"
            className="rounded-lg border border-[#252c40] bg-[#0a0d14] px-3 py-2 text-xs text-white placeholder-slate-500"
          />
          <button
            type="submit"
            disabled={addingLog || !logTitle.trim()}
            className="inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            {addingLog ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            Registrar revisión
          </button>
          <input
            type="text"
            value={logNotes}
            onChange={(e) => setLogNotes(e.target.value)}
            placeholder="Notas adicionales (marca aceite, factura, etc.)"
            className="rounded-lg border border-[#252c40] bg-[#0a0d14] px-3 py-2 text-xs text-white placeholder-slate-500 sm:col-span-2 lg:col-span-4"
          />
        </form>

        {logs.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            Aún no hay revisiones en el libro de mantenimiento.
          </p>
        ) : (
          <div className="space-y-2">
            {logs.map((l) => {
              const cat = CATEGORY_META[l.category] ?? CATEGORY_META.otros;
              return (
                <div
                  key={l.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1f2638] bg-[#0b0e16] px-4 py-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${cat.bg} ${cat.color}`}
                      >
                        {cat.label}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">
                        {l.service_date} · {l.mileage.toLocaleString("es-ES")} km
                      </span>
                      {l.workshop && (
                        <span className="text-[11px] text-slate-400">
                          · {l.workshop}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm font-semibold text-white">
                      {l.title}
                    </p>
                    {l.notes && (
                      <p className="mt-0.5 text-xs text-slate-400">{l.notes}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm font-semibold text-emerald-400">
                      {l.cost.toLocaleString("es-ES")} €
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteLog(l.id)}
                      className="text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
