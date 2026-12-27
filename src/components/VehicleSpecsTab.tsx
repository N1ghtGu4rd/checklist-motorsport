"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Globe,
  Loader2,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  SpecEntry,
  Vehicle,
  VehicleSpecsRecord,
} from "@/types/garage";
import {
  saveVehicleModulesCache,
  sendOrQueueMutation,
} from "@/lib/offline-modules";

interface VehicleSpecsTabProps {
  vehicle: Vehicle;
  specs: VehicleSpecsRecord | null;
  loading: boolean;
  onSpecsUpdated: (specs: VehicleSpecsRecord) => void;
}

export function VehicleSpecsTab({
  vehicle,
  specs,
  loading,
  onSpecsUpdated,
}: VehicleSpecsTabProps) {
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draftEntries, setDraftEntries] = useState<SpecEntry[]>([]);

  async function handleGenerate() {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setError("Necesitas conexión a internet para verificar la ficha técnica oficial.");
      return;
    }
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch(`/api/vehicles/${vehicle.id}/specs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vehicle }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo verificar la ficha técnica.");
        return;
      }
      onSpecsUpdated(data.specs);
      setEditing(false);
    } catch {
      setError("Error de conexión al consultar Google Search.");
    } finally {
      setGenerating(false);
    }
  }

  function startEdit() {
    setDraftEntries(
      specs?.entries?.length
        ? specs.entries.map((e) => ({ ...e }))
        : [
            {
              key: "engine_oil",
              label: "Aceite de motor",
              value: "",
              notes: "",
              confidence: "owner_verified",
            },
          ]
    );
    setEditing(true);
  }

  async function handleSaveEdits() {
    setSaving(true);
    setError(null);
    try {
      const clean = draftEntries.filter((e) => e.label.trim());
      const payload = {
        entries: clean,
        sources: specs?.sources ?? [],
      };
      const optimistic: VehicleSpecsRecord = {
        vehicle_id: vehicle.id,
        entries: clean,
        sources: payload.sources,
        updated_at: new Date().toISOString(),
      };
      const res = await sendOrQueueMutation<{ specs?: VehicleSpecsRecord }>(
        `/api/vehicles/${vehicle.id}/specs`,
        "PUT",
        payload
      );
      if (!res.ok) {
        setError("No se pudieron guardar los cambios.");
        return;
      }
      const saved = res.data?.specs ?? optimistic;
      onSpecsUpdated(saved);
      saveVehicleModulesCache(vehicle.id, { specs: saved });
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  async function markOwnerVerified(idx: number) {
    if (!specs) return;
    const next = specs.entries.map((e, i) =>
      i === idx ? { ...e, confidence: "owner_verified" as const } : e
    );
    const optimistic: VehicleSpecsRecord = {
      ...specs,
      entries: next,
      updated_at: new Date().toISOString(),
    };
    onSpecsUpdated(optimistic);
    saveVehicleModulesCache(vehicle.id, { specs: optimistic });
    await sendOrQueueMutation(`/api/vehicles/${vehicle.id}/specs`, "PUT", {
      entries: next,
      sources: specs.sources,
    });
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#1f2638] bg-[#10141f] py-14 text-center text-xs text-slate-400">
        Cargando ficha técnica...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#22293d] bg-[#10141f] p-4 sm:flex-row sm:items-center">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            Ficha Técnica y Pares de Apriete
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Verificada con búsqueda web (regla cero alucinaciones: si un dato no está confirmado en fuentes oficiales se marca para comprobar en manual).
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={generating}
            onClick={handleGenerate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
          >
            {generating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {specs ? "Re-verificar con IA" : "Buscar ficha oficial (IA)"}
          </button>

          {!editing ? (
            <button
              type="button"
              onClick={startEdit}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2a334b] bg-[#161c2c] px-3 py-2 text-xs font-medium text-slate-200 hover:border-slate-500"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Editar manual
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveEdits}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Guardar cambios
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {editing ? (
        <div className="space-y-2.5 rounded-2xl border border-[#22293d] bg-[#10141f] p-4">
          {draftEntries.map((entry, idx) => (
            <div
              key={`${entry.key}-${idx}`}
              className="grid grid-cols-1 gap-2 rounded-xl border border-[#1f2638] bg-[#0b0e16] p-3 sm:grid-cols-12"
            >
              <input
                type="text"
                value={entry.label}
                onChange={(e) => {
                  const next = [...draftEntries];
                  next[idx] = { ...next[idx], label: e.target.value };
                  setDraftEntries(next);
                }}
                placeholder="Especificación"
                className="rounded-lg border border-[#252c40] bg-[#111623] px-2.5 py-1.5 text-xs text-white sm:col-span-4"
              />
              <input
                type="text"
                value={entry.value}
                onChange={(e) => {
                  const next = [...draftEntries];
                  next[idx] = {
                    ...next[idx],
                    value: e.target.value,
                    confidence: "owner_verified",
                  };
                  setDraftEntries(next);
                }}
                placeholder="Valor exacto (ej. 5W-40 · 6.5 L · 25 Nm)"
                className="rounded-lg border border-[#252c40] bg-[#111623] px-2.5 py-1.5 text-xs text-white sm:col-span-4"
              />
              <input
                type="text"
                value={entry.notes}
                onChange={(e) => {
                  const next = [...draftEntries];
                  next[idx] = { ...next[idx], notes: e.target.value };
                  setDraftEntries(next);
                }}
                placeholder="Notas / Norma"
                className="rounded-lg border border-[#252c40] bg-[#111623] px-2.5 py-1.5 text-xs text-white sm:col-span-3"
              />
              <button
                type="button"
                onClick={() =>
                  setDraftEntries(draftEntries.filter((_, i) => i !== idx))
                }
                className="flex items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/20 hover:text-rose-400 sm:col-span-1"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}

          <div className="flex justify-between pt-2">
            <button
              type="button"
              onClick={() =>
                setDraftEntries([
                  ...draftEntries,
                  {
                    key: `custom_${Date.now()}`,
                    label: "",
                    value: "",
                    notes: "",
                    confidence: "owner_verified",
                  },
                ])
              }
              className="inline-flex items-center gap-1 rounded-lg border border-[#2a334b] px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Añadir campo
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-lg px-3 py-1.5 text-xs text-slate-400 hover:text-white"
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : !specs || specs.entries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#273047] bg-[#10141f] py-14 text-center">
          <Globe className="mx-auto mb-2.5 h-8 w-8 text-rose-500" />
          <p className="text-sm font-medium text-white">
            Aún no hay ficha técnica guardada para tu {vehicle.make}{" "}
            {vehicle.model}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Pulsa &quot;Buscar ficha oficial (IA)&quot; para consultar aceites,
            bujías, presiones y pares de apriete verificados en internet.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {specs.entries.map((entry, idx) => {
              const isUnverified = entry.confidence === "unverified";
              const isOwner = entry.confidence === "owner_verified";
              return (
                <div
                  key={`${entry.key}-${idx}`}
                  className={`rounded-xl border p-4 ${
                    isUnverified
                      ? "border-amber-500/35 bg-amber-500/5"
                      : "border-[#21283b] bg-[#111623]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-medium text-slate-400">
                      {entry.label}
                    </p>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${
                        isOwner
                          ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                          : isUnverified
                            ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                            : "border-sky-500/40 bg-sky-500/15 text-sky-300"
                      }`}
                    >
                      {isUnverified ? (
                        <AlertTriangle className="h-3 w-3" />
                      ) : (
                        <CheckCircle2 className="h-3 w-3" />
                      )}
                      {isOwner
                        ? "Manual verificado"
                        : isUnverified
                          ? "Comprobar manual"
                          : "Verificado web"}
                    </span>
                  </div>
                  <p className="mt-1.5 font-mono text-sm font-semibold text-white">
                    {entry.value}
                  </p>
                  {entry.notes && (
                    <p className="mt-1 text-xs text-slate-400">{entry.notes}</p>
                  )}
                  {!isOwner && !isUnverified && (
                    <button
                      type="button"
                      onClick={() => markOwnerVerified(idx)}
                      className="mt-2 text-[11px] text-emerald-400 hover:underline"
                    >
                      ✓ Confirmar con mi manual físico
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {specs.sources && specs.sources.length > 0 && (
            <div className="rounded-xl border border-[#1f2638] bg-[#0e121b] p-4">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Fuentes web consultadas para verificar los datos
              </p>
              <div className="flex flex-wrap gap-2">
                {specs.sources.map((src) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#2a334b] bg-[#121724] px-2.5 py-1 text-xs text-sky-300 hover:border-sky-400"
                  >
                    <span className="max-w-[220px] truncate">{src.title}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
