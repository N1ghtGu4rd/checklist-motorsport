"use client";

import { useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";
import {
  CATEGORY_META,
  ChecklistItem,
  PRIORITY_META,
  STATUS_META,
  TaskCategory,
  TaskPriority,
  TaskStatus,
} from "@/types/garage";

interface AddTaskModalProps {
  open: boolean;
  vehicleId: string;
  editingTask?: ChecklistItem | null;
  onClose: () => void;
  onSave: (
    data: Omit<ChecklistItem, "id" | "created_at">,
    existingId?: string
  ) => Promise<void>;
}

export function AddTaskModal({
  open,
  vehicleId,
  editingTask,
  onClose,
  onSave,
}: AddTaskModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<TaskCategory>("motor");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [status, setStatus] = useState<TaskStatus>("todo");
  const [estimatedCost, setEstimatedCost] = useState(0);
  const [partsNeeded, setPartsNeeded] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description);
      setCategory(editingTask.category);
      setPriority(editingTask.priority);
      setStatus(editingTask.status);
      setEstimatedCost(editingTask.estimated_cost || 0);
      setPartsNeeded(editingTask.parts_needed || "");
    } else {
      setTitle("");
      setDescription("");
      setCategory("motor");
      setPriority("medium");
      setStatus("todo");
      setEstimatedCost(0);
      setPartsNeeded("");
    }
  }, [editingTask, open]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      await onSave(
        {
          vehicle_id: vehicleId,
          title: title.trim(),
          description: description.trim(),
          category,
          priority,
          status,
          estimated_cost: Math.max(0, Number(estimatedCost) || 0),
          parts_needed: partsNeeded.trim(),
          ai_generated: editingTask?.ai_generated ?? false,
          sources: editingTask?.sources,
          completed_at:
            status === "done"
              ? editingTask?.completed_at ?? new Date().toISOString()
              : null,
        },
        editingTask?.id
      );
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-x-0 top-0 bottom-[62px] z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4 md:bottom-0">
      <div className="flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-[#232b38] bg-[#0e1116] shadow-2xl sm:rounded-2xl md:max-h-[92dvh]">
        <div className="flex items-center justify-between border-b border-[#232a3d] px-6 py-4">
          <h2 className="text-base font-semibold text-white">
            {editingTask ? "Editar tarea de taller" : "Nueva tarea en la checklist"}
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto p-6">
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
              Título de la tarea *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Cambiar pastillas delanteras y purgar DOT 4"
              className="w-full rounded-xl border border-[#252c40] bg-[#0d1018] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
              Notas técnicas / Descripción
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Síntomas, pares de apriete, pasos a seguir..."
              className="w-full rounded-xl border border-[#252c40] bg-[#0d1018] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
                Categoría
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TaskCategory)}
                className="w-full rounded-xl border border-[#252c40] bg-[#0d1018] px-3 py-2 text-sm text-white focus:border-rose-500 focus:outline-none"
              >
                {Object.entries(CATEGORY_META).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
                Prioridad
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full rounded-xl border border-[#252c40] bg-[#0d1018] px-3 py-2 text-sm text-white focus:border-rose-500 focus:outline-none"
              >
                {Object.entries(PRIORITY_META).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
                Estado
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full rounded-xl border border-[#252c40] bg-[#0d1018] px-3 py-2 text-sm text-white focus:border-rose-500 focus:outline-none"
              >
                {Object.entries(STATUS_META).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
                Coste estimado (€)
              </label>
              <input
                type="number"
                step="0.01"
                min={0}
                value={estimatedCost}
                onChange={(e) => setEstimatedCost(Number(e.target.value))}
                className="w-full rounded-xl border border-[#252c40] bg-[#0d1018] px-3 py-2 text-sm text-white focus:border-rose-500 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
                Repuestos / Referencias
              </label>
              <input
                type="text"
                value={partsNeeded}
                onChange={(e) => setPartsNeeded(e.target.value)}
                placeholder="Ej. Pastillas Brembo, aceite Motul 7100..."
                className="w-full rounded-xl border border-[#252c40] bg-[#0d1018] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-[#232a3d] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#252c40] px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!title.trim() || submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2 text-sm font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingTask ? "Guardar cambios" : "Añadir tarea"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
