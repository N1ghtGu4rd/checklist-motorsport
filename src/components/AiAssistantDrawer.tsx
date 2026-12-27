"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Camera,
  Check,
  CheckSquare,
  ExternalLink,
  Globe,
  Loader2,
  Plus,
  Send,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import { compressImageFile, CompressedImage } from "@/lib/image-utils";
import {
  AiMechanicResponse,
  AiSuggestedTask,
  CATEGORY_META,
  ChecklistItem,
  PRIORITY_META,
  Vehicle,
} from "@/types/garage";

interface AiAssistantDrawerProps {
  open: boolean;
  vehicle: Vehicle | null;
  existingTasks: ChecklistItem[];
  onClose: () => void;
  onAddTasks: (
    tasks: Omit<ChecklistItem, "id" | "created_at">[]
  ) => Promise<void>;
}

const QUICK_PROMPTS = [
  "Fallos comunes y puntos débiles de este modelo exacto",
  "Checklist completa de puesta a punto según kilometraje",
  "Lleva tiempo parado, ¿qué debo revisar y cambiar antes de usarlo?",
  "Preparación completa para pasar la ITV sin fallos",
  "Plan de restauración mecánica paso a paso",
];

export function AiAssistantDrawer({
  open,
  vehicle,
  existingTasks,
  onClose,
  onAddTasks,
}: AiAssistantDrawerProps) {
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AiMechanicResponse | null>(null);
  const [selectedIndexes, setSelectedIndexes] = useState<Set<number>>(new Set());
  const [adding, setAdding] = useState(false);
  const [addedBanner, setAddedBanner] = useState<string | null>(null);
  const [attachedPhoto, setAttachedPhoto] = useState<CompressedImage | null>(null);

  if (!open || !vehicle) return null;

  async function handlePhotoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 1024, 0.8);
      setAttachedPhoto(compressed);
      setError(null);
    } catch {
      setError("No se pudo procesar la foto.");
    }
  }

  async function runQuery(queryText: string) {
    if ((!queryText.trim() && !attachedPhoto) || !vehicle) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setError(
        "Sin cobertura: el Asistente IA necesita conexión a internet para buscar datos técnicos. Puedes seguir usando tu checklist offline y se sincronizará al recuperar señal."
      );
      return;
    }
    setPrompt(queryText);
    setLoading(true);
    setError(null);
    setAddedBanner(null);

    try {
      const res = await fetch("/api/ai/checklist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vehicle,
          prompt: queryText.trim(),
          existingTitles: existingTasks.map((t) => t.title),
          ...(attachedPhoto
            ? {
                imageBase64: attachedPhoto.base64,
                imageMimeType: attachedPhoto.mimeType,
              }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Error consultando la IA.");
        return;
      }
      const typed = data as AiMechanicResponse;
      setResult(typed);
      setSelectedIndexes(new Set(typed.tasks.map((_, i) => i)));
    } catch {
      setError("Error de conexión con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  function toggleIndex(index: number) {
    setSelectedIndexes((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  async function handleAddSelected() {
    if (!result || !vehicle || selectedIndexes.size === 0) return;
    setAdding(true);
    try {
      const chosen: AiSuggestedTask[] = result.tasks.filter((_, i) =>
        selectedIndexes.has(i)
      );
      await onAddTasks(
        chosen.map((t) => ({
          vehicle_id: vehicle.id,
          title: t.title,
          description: t.description,
          category: t.category,
          priority: t.priority,
          status: "todo",
          estimated_cost: t.estimated_cost,
          parts_needed: t.parts_needed,
          ai_generated: true,
          sources: result.sources,
        }))
      );
      setAddedBanner(
        `Se han añadido ${chosen.length} tareas a la checklist de ${vehicle.make} ${vehicle.model}.`
      );
      setSelectedIndexes(new Set());
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="fixed inset-x-0 top-0 bottom-[62px] z-50 flex justify-end bg-black/70 backdrop-blur-sm md:bottom-0">
      <div className="flex h-full w-full max-w-xl flex-col border-l border-[#252c40] bg-[#0e121b] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#232a3d] bg-[#111623] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-amber-500 text-white shadow-lg shadow-rose-500/20">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                Asistente IA de Taller
              </h2>
              <p className="text-xs text-slate-400">
                {vehicle.make} {vehicle.model} ({vehicle.year}) ·{" "}
                {vehicle.mileage.toLocaleString("es-ES")} km
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Quick Prompts */}
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-400">
              Consultas rápidas con búsqueda en internet
            </p>
            <div className="flex flex-wrap gap-2">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={loading}
                  onClick={() => runQuery(q)}
                  className="rounded-lg border border-[#262e44] bg-[#141926] px-3 py-1.5 text-left text-xs text-slate-300 transition hover:border-rose-500/60 hover:bg-rose-500/10 hover:text-white disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Custom Prompt + Vision Photo Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runQuery(prompt);
            }}
            className="space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <label className="block text-xs font-medium uppercase tracking-wider text-slate-400">
                Describe un síntoma o sube una foto (Gemini Vision)
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-orange-500/40 bg-orange-500/10 px-2.5 py-1 text-[11px] font-semibold text-orange-300 hover:bg-orange-500/20">
                <Camera className="h-3.5 w-3.5" />
                <span>{attachedPhoto ? "Cambiar foto" : "Adjuntar foto"}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoSelect}
                  className="hidden"
                />
              </label>
            </div>

            {attachedPhoto && (
              <div className="relative inline-flex items-center gap-2.5 rounded-xl border border-orange-500/40 bg-[#0b0e15] p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={attachedPhoto.dataUrl}
                  alt="Foto de diagnóstico"
                  className="h-14 w-14 rounded-lg object-cover"
                />
                <div className="pr-6 text-xs">
                  <p className="font-semibold text-white">Foto lista para diagnóstico IA</p>
                  <p className="text-[11px] text-slate-400">
                    Bujía, fuga, disco, neumático o testigo
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAttachedPhoto(null)}
                  className="absolute right-1.5 top-1.5 rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <div className="flex gap-2">
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={
                  attachedPhoto
                    ? "Opcional: añade contexto sobre la foto..."
                    : "Ej. Vibra al frenar a 100 km/h o adjunta una foto..."
                }
                className="flex-1 rounded-xl border border-[#252c40] bg-[#0a0d14] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || (!prompt.trim() && !attachedPhoto)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-500 disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </div>
          </form>

          {/* Loading State */}
          {loading && (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-[#232a3d] bg-[#121724] py-10 text-center">
              <Loader2 className="mb-3 h-7 w-7 animate-spin text-rose-500" />
              <p className="text-sm font-medium text-white">
                Buscando datos técnicos en internet...
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Analizando fallos conocidos y mantenimiento de tu {vehicle.make}{" "}
                {vehicle.model}
              </p>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {/* Added Success Banner */}
          {addedBanner && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-xs text-emerald-200">
              <Check className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>{addedBanner}</span>
            </div>
          )}

          {/* Results */}
          {!loading && result && (
            <div className="space-y-4">
              {result.mode === "demo" && result.warning && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <span>{result.warning}</span>
                </div>
              )}

              {/* Technical Summary */}
              <div className="rounded-2xl border border-[#252c40] bg-[#131826] p-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-rose-400">
                    <Globe className="h-3.5 w-3.5" />
                    {result.mode === "gemini-live"
                      ? "Diagnóstico IA + Google Search"
                      : "Diagnóstico Base (Modo Demo)"}
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-slate-200">
                  {result.summary}
                </p>

                {/* Grounding Sources */}
                {result.sources && result.sources.length > 0 && (
                  <div className="mt-3 border-t border-[#232a3d] pt-3">
                    <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      Fuentes consultadas en internet
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {result.sources.map((src) => (
                        <a
                          key={src.url}
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md border border-[#2a334b] bg-[#0c1018] px-2 py-1 text-[11px] text-sky-300 hover:border-sky-400 hover:text-sky-200"
                        >
                          <span className="max-w-[180px] truncate">
                            {src.title}
                          </span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Suggested Checklist Items */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Tareas sugeridas ({result.tasks.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedIndexes.size === result.tasks.length) {
                        setSelectedIndexes(new Set());
                      } else {
                        setSelectedIndexes(
                          new Set(result.tasks.map((_, i) => i))
                        );
                      }
                    }}
                    className="text-xs text-rose-400 hover:text-rose-300"
                  >
                    {selectedIndexes.size === result.tasks.length
                      ? "Desmarcar todas"
                      : "Marcar todas"}
                  </button>
                </div>

                <div className="space-y-2.5">
                  {result.tasks.map((task, idx) => {
                    const checked = selectedIndexes.has(idx);
                    const cat = CATEGORY_META[task.category] ?? CATEGORY_META.otros;
                    const prio = PRIORITY_META[task.priority] ?? PRIORITY_META.medium;
                    return (
                      <div
                        key={idx}
                        onClick={() => toggleIndex(idx)}
                        className={`cursor-pointer rounded-xl border p-3.5 transition ${
                          checked
                            ? "border-rose-500/60 bg-rose-500/10"
                            : "border-[#232a3d] bg-[#121724] hover:border-slate-600"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div className="mt-0.5 text-rose-400">
                            {checked ? (
                              <CheckSquare className="h-4 w-4" />
                            ) : (
                              <Square className="h-4 w-4 text-slate-500" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${cat.bg} ${cat.color}`}
                              >
                                {cat.label}
                              </span>
                              <span
                                className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${prio.badge}`}
                              >
                                {prio.label}
                              </span>
                              {task.estimated_cost > 0 && (
                                <span className="font-mono text-[11px] text-slate-400">
                                  ~{task.estimated_cost} €
                                </span>
                              )}
                            </div>
                            <h4 className="mt-1.5 text-sm font-medium text-white">
                              {task.title}
                            </h4>
                            {task.description && (
                              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                                {task.description}
                              </p>
                            )}
                            {task.parts_needed && (
                              <p className="mt-1.5 text-[11px] text-slate-300">
                                <span className="text-slate-500">Repuestos: </span>
                                {task.parts_needed}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer CTA */}
        {result && result.tasks.length > 0 && (
          <div className="border-t border-[#232a3d] bg-[#111623] p-4">
            <button
              type="button"
              disabled={selectedIndexes.size === 0 || adding}
              onClick={handleAddSelected}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-rose-600/20 transition hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {adding ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              Añadir {selectedIndexes.size} tarea
              {selectedIndexes.size === 1 ? "" : "s"} a mi checklist
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
