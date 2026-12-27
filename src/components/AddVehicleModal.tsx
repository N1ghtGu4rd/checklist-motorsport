"use client";

import { useEffect, useState } from "react";
import { Bike, Camera, Car, Check, Loader2, Search, X } from "lucide-react";
import { compressImageFile } from "@/lib/image-utils";
import { Vehicle, VehicleType } from "@/types/garage";

interface AddVehicleModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (vehicle: Omit<Vehicle, "id" | "created_at">) => Promise<void>;
}

export function AddVehicleModal({
  open,
  onClose,
  onCreate,
}: AddVehicleModalProps) {
  const [type, setType] = useState<VehicleType>("car");
  const [makeQuery, setMakeQuery] = useState("");
  const [selectedMake, setSelectedMake] = useState("");
  const [makes, setMakes] = useState<string[]>([]);
  const [makesTotal, setMakesTotal] = useState(0);
  const [makesSource, setMakesSource] = useState("");
  const [loadingMakes, setLoadingMakes] = useState(false);

  const [modelQuery, setModelQuery] = useState("");
  const [selectedModel, setSelectedModel] = useState("");
  const [models, setModels] = useState<string[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);

  const [year, setYear] = useState(new Date().getFullYear() - 5);
  const [trimEngine, setTrimEngine] = useState("");
  const [mileage, setMileage] = useState(0);
  const [nickname, setNickname] = useState("");
  const [notes, setNotes] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 840, 0.78);
      setPhotoUrl(compressed.dataUrl);
    } catch {
      // ignore invalid image
    }
  }

  // Fetch makes whenever type or query changes
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setLoadingMakes(true);

    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ type });
        if (makeQuery.trim()) params.set("q", makeQuery.trim());
        const res = await fetch(`/api/vehicles/makes?${params.toString()}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = await res.json();
          setMakes(data.makes ?? []);
          setMakesTotal(data.total ?? 0);
          setMakesSource(data.source ?? "");
        }
      } catch {
        // ignore abort
      } finally {
        setLoadingMakes(false);
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, type, makeQuery]);

  // Fetch models whenever make, type, year, or modelQuery changes
  useEffect(() => {
    if (!open || !selectedMake) {
      setModels([]);
      return;
    }
    const controller = new AbortController();
    setLoadingModels(true);

    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          type,
          make: selectedMake,
          year: String(year),
        });
        if (modelQuery.trim()) params.set("q", modelQuery.trim());
        const res = await fetch(`/api/vehicles/models?${params.toString()}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = await res.json();
          setModels(data.models ?? []);
        }
      } catch {
        // ignore abort
      } finally {
        setLoadingModels(false);
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, type, selectedMake, year, modelQuery]);

  if (!open) return null;

  const finalMake = selectedMake || makeQuery.trim();
  const finalModel = selectedModel || modelQuery.trim();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!finalMake || !finalModel) return;
    setSubmitting(true);
    try {
      await onCreate({
        type,
        make: finalMake,
        model: finalModel,
        year: Number(year) || new Date().getFullYear(),
        trim_engine: trimEngine.trim(),
        mileage: Math.max(0, Number(mileage) || 0),
        nickname: nickname.trim() || `${finalMake} ${finalModel}`,
        notes: notes.trim(),
        photo_url: photoUrl,
      });
      // reset
      setMakeQuery("");
      setSelectedMake("");
      setModelQuery("");
      setSelectedModel("");
      setTrimEngine("");
      setMileage(0);
      setNickname("");
      setNotes("");
      setPhotoUrl("");
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-x-0 top-0 bottom-[62px] z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4 md:bottom-0">
      <div className="relative flex max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[#232b38] bg-[#0e1116] shadow-2xl sm:rounded-2xl md:max-h-[92dvh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#232a3d] px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Añadir vehículo al garaje
            </h2>
            <p className="text-xs text-slate-400">
              Catálogo global de coches y motos (NHTSA + modelos europeos)
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5">
          {/* Type Switcher */}
          <div>
            <label className="mb-2 block text-xs font-medium uppercase tracking-wider text-slate-400">
              Tipo de vehículo
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setType("car");
                  setSelectedMake("");
                  setMakeQuery("");
                  setSelectedModel("");
                  setModelQuery("");
                }}
                className={`flex items-center justify-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium transition ${
                  type === "car"
                    ? "border-rose-500 bg-rose-500/15 text-rose-200 shadow-inner"
                    : "border-[#252c40] bg-[#161b29] text-slate-400 hover:border-slate-600 hover:text-slate-200"
                }`}
              >
                <Car className="h-5 w-5" />
                Coche
              </button>
              <button
                type="button"
                onClick={() => {
                  setType("motorcycle");
                  setSelectedMake("");
                  setMakeQuery("");
                  setSelectedModel("");
                  setModelQuery("");
                }}
                className={`flex items-center justify-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium transition ${
                  type === "motorcycle"
                    ? "border-rose-500 bg-rose-500/15 text-rose-200 shadow-inner"
                    : "border-[#252c40] bg-[#161b29] text-slate-400 hover:border-slate-600 hover:text-slate-200"
                }`}
              >
                <Bike className="h-5 w-5" />
                Moto
              </button>
            </div>
          </div>

          {/* Make & Model Grid */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Make Selector */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Marca *
                </label>
                <span className="text-[11px] text-slate-500">
                  {loadingMakes
                    ? "Cargando..."
                    : `${makesTotal} marcas ${makesSource === "nhtsa+curated" ? "· Online" : ""}`}
                </span>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  type="text"
                  value={selectedMake || makeQuery}
                  onChange={(e) => {
                    setSelectedMake("");
                    setSelectedModel("");
                    setModelQuery("");
                    setMakeQuery(e.target.value);
                  }}
                  placeholder={
                    type === "car"
                      ? "Buscar marca (BMW, SEAT, Audi...)"
                      : "Buscar marca (Yamaha, Ducati, KTM...)"
                  }
                  className="w-full rounded-xl border border-[#252c40] bg-[#0d1018] py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
                />
              </div>
              <div className="mt-2 max-h-36 overflow-y-auto rounded-xl border border-[#1f2536] bg-[#0b0e15] p-1">
                {loadingMakes && makes.length === 0 ? (
                  <div className="flex items-center justify-center py-4 text-xs text-slate-400">
                    <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                    Consultando catálogo...
                  </div>
                ) : makes.length === 0 ? (
                  <div className="px-3 py-2 text-xs text-slate-400">
                    No aparece en la lista. Se usará &quot;{makeQuery}&quot; como marca personalizada.
                  </div>
                ) : (
                  makes.slice(0, 80).map((m) => {
                    const active = selectedMake === m;
                    return (
                      <button
                        type="button"
                        key={m}
                        onClick={() => {
                          setSelectedMake(m);
                          setMakeQuery(m);
                          setSelectedModel("");
                          setModelQuery("");
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                          active
                            ? "bg-rose-500/20 font-medium text-rose-200"
                            : "text-slate-300 hover:bg-[#171c2b]"
                        }`}
                      >
                        <span>{m}</span>
                        {active && <Check className="h-3.5 w-3.5 text-rose-400" />}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Model Selector */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Modelo *
                </label>
                <span className="text-[11px] text-slate-500">
                  {loadingModels
                    ? "Buscando modelos..."
                    : selectedMake
                      ? `${models.length} modelos`
                      : "Elige una marca"}
                </span>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  type="text"
                  value={selectedModel || modelQuery}
                  onChange={(e) => {
                    setSelectedModel("");
                    setModelQuery(e.target.value);
                  }}
                  placeholder={
                    type === "car"
                      ? "Buscar o escribir modelo (Golf GTI, E46...)"
                      : "Buscar o escribir modelo (MT-07, CBR600RR...)"
                  }
                  className="w-full rounded-xl border border-[#252c40] bg-[#0d1018] py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
                />
              </div>
              <div className="mt-2 max-h-36 overflow-y-auto rounded-xl border border-[#1f2536] bg-[#0b0e15] p-1">
                {!selectedMake ? (
                  <div className="px-3 py-4 text-center text-xs text-slate-500">
                    Selecciona primero una marca o escribe tu modelo manualmente.
                  </div>
                ) : loadingModels && models.length === 0 ? (
                  <div className="flex items-center justify-center py-4 text-xs text-slate-400">
                    <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                    Cargando modelos de {selectedMake}...
                  </div>
                ) : models.length === 0 ? (
                  <div className="px-3 py-2 text-xs text-slate-400">
                    Escribe el modelo exacto arriba (ej. versión o código de chasis).
                  </div>
                ) : (
                  models.slice(0, 80).map((mod) => {
                    const active = selectedModel === mod;
                    return (
                      <button
                        type="button"
                        key={mod}
                        onClick={() => {
                          setSelectedModel(mod);
                          setModelQuery(mod);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                          active
                            ? "bg-rose-500/20 font-medium text-rose-200"
                            : "text-slate-300 hover:bg-[#171c2b]"
                        }`}
                      >
                        <span>{mod}</span>
                        {active && <Check className="h-3.5 w-3.5 text-rose-400" />}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Year, Engine, Mileage */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
                Año
              </label>
              <input
                type="number"
                min={1950}
                max={2027}
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="w-full rounded-xl border border-[#252c40] bg-[#0d1018] px-3 py-2 text-sm text-white focus:border-rose-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
                Motor / Cilindrada
              </label>
              <input
                type="text"
                value={trimEngine}
                onChange={(e) => setTrimEngine(e.target.value)}
                placeholder={type === "car" ? "2.0 TDI / M54B30" : "689cc / 1000cc"}
                className="w-full rounded-xl border border-[#252c40] bg-[#0d1018] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
                Kilometraje (km)
              </label>
              <input
                type="number"
                step="any"
                min={0}
                value={mileage}
                onChange={(e) => setMileage(Number(e.target.value))}
                className="w-full rounded-xl border border-[#252c40] bg-[#0d1018] px-3 py-2 text-sm text-white focus:border-rose-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Nickname & Notes */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
                Nombre del proyecto (opcional)
              </label>
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Ej. Proyecto Circuito, Moto Restauración"
                className="w-full rounded-xl border border-[#252c40] bg-[#0d1018] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
                Objetivo / Notas iniciales
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ej. Puesta a punto tras 2 años parado"
                className="w-full rounded-xl border border-[#252c40] bg-[#0d1018] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Optional Vehicle Photo */}
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
              Foto del vehículo (opcional)
            </label>
            <div className="flex items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#252c40] bg-[#0d1018] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-orange-500/60">
                <Camera className="h-4 w-4 text-orange-400" />
                <span>{photoUrl ? "Cambiar foto" : "Subir foto de tu coche/moto"}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
              {photoUrl && (
                <div className="flex items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photoUrl}
                    alt="Vista previa vehículo"
                    className="h-11 w-16 rounded-lg border border-[#252c40] object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setPhotoUrl("")}
                    className="text-xs text-slate-400 hover:text-red-400"
                  >
                    Quitar
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-3 border-t border-[#232a3d] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#252c40] px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!finalMake || !finalModel || submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Guardar en el garaje
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
