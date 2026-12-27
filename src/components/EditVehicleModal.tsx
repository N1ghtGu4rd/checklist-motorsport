"use client";

import { useEffect, useState } from "react";
import { Bike, Camera, Car, Loader2, Save, X } from "lucide-react";
import { compressImageFile } from "@/lib/image-utils";
import { Vehicle, VehicleType } from "@/types/garage";

interface EditVehicleModalProps {
  open: boolean;
  vehicle: Vehicle | null;
  onClose: () => void;
  onSave: (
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
  ) => Promise<void>;
}

export function EditVehicleModal({
  open,
  vehicle,
  onClose,
  onSave,
}: EditVehicleModalProps) {
  const [type, setType] = useState<VehicleType>("car");
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [year, setYear] = useState(new Date().getFullYear());
  const [trimEngine, setTrimEngine] = useState("");
  const [mileage, setMileage] = useState(0);
  const [nickname, setNickname] = useState("");
  const [notes, setNotes] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && vehicle) {
      setType(vehicle.type);
      setMake(vehicle.make);
      setModel(vehicle.model);
      setYear(vehicle.year);
      setTrimEngine(vehicle.trim_engine || "");
      setMileage(vehicle.mileage || 0);
      setNickname(vehicle.nickname || "");
      setNotes(vehicle.notes || "");
      setPhotoUrl(vehicle.photo_url || "");
    }
  }, [open, vehicle]);

  if (!open || !vehicle) return null;

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 900, 0.8);
      setPhotoUrl(compressed.dataUrl);
    } catch {
      // ignore invalid image
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!vehicle || !make.trim() || !model.trim()) return;
    setSaving(true);
    try {
      await onSave(vehicle.id, {
        type,
        make: make.trim(),
        model: model.trim(),
        year: Number(year) || vehicle.year,
        trim_engine: trimEngine.trim(),
        mileage: Math.max(0, Number(mileage) || 0),
        nickname: nickname.trim(),
        notes: notes.trim(),
        photo_url: photoUrl,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-x-0 top-0 bottom-[62px] z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4 md:bottom-0">
      <div className="flex max-h-full w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-[#232b38] bg-[#0e1116] shadow-2xl sm:rounded-2xl md:max-h-[92dvh]">
        <div className="flex items-center justify-between border-b border-[#202733] px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-white">
              Editar vehículo
            </h2>
            <p className="text-xs text-slate-400">
              Modifica cualquier dato de {vehicle.make} {vehicle.model}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto p-6">
          {/* Type Switcher */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setType("car")}
              className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition ${
                type === "car"
                  ? "border-orange-500 bg-orange-500/15 text-orange-200"
                  : "border-[#232b38] bg-[#12161f] text-slate-400 hover:text-white"
              }`}
            >
              <Car className="h-4 w-4" /> Coche
            </button>
            <button
              type="button"
              onClick={() => setType("motorcycle")}
              className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition ${
                type === "motorcycle"
                  ? "border-cyan-500 bg-cyan-500/15 text-cyan-200"
                  : "border-[#232b38] bg-[#12161f] text-slate-400 hover:text-white"
              }`}
            >
              <Bike className="h-4 w-4" /> Moto
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Marca *</label>
              <input
                type="text"
                required
                value={make}
                onChange={(e) => setMake(e.target.value)}
                className="w-full rounded-xl border border-[#252c40] bg-[#090b0f] px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Modelo *</label>
              <input
                type="text"
                required
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full rounded-xl border border-[#252c40] bg-[#090b0f] px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Año</label>
              <input
                type="number"
                min={1950}
                max={2028}
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="w-full rounded-xl border border-[#252c40] bg-[#090b0f] px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">
                Motor / Versión
              </label>
              <input
                type="text"
                value={trimEngine}
                onChange={(e) => setTrimEngine(e.target.value)}
                placeholder="Ej. 2.0 TDI 150cv"
                className="w-full rounded-xl border border-[#252c40] bg-[#090b0f] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">
                Kilometraje (km)
              </label>
              <input
                type="number"
                step="any"
                min={0}
                value={mileage}
                onChange={(e) => setMileage(Number(e.target.value))}
                className="w-full rounded-xl border border-[#252c40] bg-[#090b0f] px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">
              Nombre del proyecto / Apodo
            </label>
            <input
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              className="w-full rounded-xl border border-[#252c40] bg-[#090b0f] px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">
              Notas / Objetivo
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-[#252c40] bg-[#090b0f] px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
            />
          </div>

          {/* Photo */}
          <div>
            <label className="mb-1.5 block text-xs text-slate-400">
              Foto del vehículo
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#252c40] bg-[#090b0f] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-orange-500/60">
                <Camera className="h-4 w-4 text-orange-400" />
                <span>{photoUrl ? "Cambiar foto" : "Subir foto"}</span>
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
                    alt="Foto actual"
                    className="h-12 w-18 rounded-lg border border-[#252c40] object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setPhotoUrl("")}
                    className="text-xs text-slate-400 hover:text-red-400"
                  >
                    Quitar foto
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-[#202733] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#252c40] px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || !make.trim() || !model.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 px-5 py-2 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Guardar cambios
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
