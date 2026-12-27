"use client";

import { useState } from "react";
import { Flag, Loader2, Plus, Sliders, Trash2 } from "lucide-react";
import { VehicleSetup } from "@/types/garage";
import {
  saveVehicleModulesCache,
  sendOrQueueMutation,
} from "@/lib/offline-modules";

interface SetupsTabProps {
  vehicleId: string;
  setups: VehicleSetup[];
  loading: boolean;
  onSetupsChanged: (setups: VehicleSetup[]) => void;
}

export function SetupsTab({
  vehicleId,
  setups,
  loading,
  onSetupsChanged,
}: SetupsTabProps) {
  const [name, setName] = useState("");
  const [conditions, setConditions] = useState("Seco / Circuito");
  const [tireCompound, setTireCompound] = useState("");
  const [frontCold, setFrontCold] = useState("");
  const [rearCold, setRearCold] = useState("");
  const [frontHot, setFrontHot] = useState("");
  const [rearHot, setRearHot] = useState("");
  const [frontSusp, setFrontSusp] = useState("");
  const [rearSusp, setRearSusp] = useState("");
  const [lapTime, setLapTime] = useState("");
  const [notes, setNotes] = useState("");
  const [adding, setAdding] = useState(false);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setAdding(true);
    try {
      const payload = {
        name: name.trim(),
        conditions,
        tire_compound: tireCompound.trim(),
        front_pressure_cold: frontCold.trim(),
        rear_pressure_cold: rearCold.trim(),
        front_pressure_hot: frontHot.trim(),
        rear_pressure_hot: rearHot.trim(),
        front_suspension: frontSusp.trim(),
        rear_suspension: rearSusp.trim(),
        lap_time: lapTime.trim(),
        notes: notes.trim(),
      };
      const tempSetup: VehicleSetup = {
        ...payload,
        id: `offline-setup-${crypto.randomUUID()}`,
        vehicle_id: vehicleId,
        created_at: new Date().toISOString(),
      };
      const res = await sendOrQueueMutation<{ setup?: VehicleSetup }>(
        `/api/vehicles/${vehicleId}/setups`,
        "POST",
        payload
      );
      if (res.ok) {
        const nextSetups = [res.data?.setup ?? tempSetup, ...setups];
        onSetupsChanged(nextSetups);
        saveVehicleModulesCache(vehicleId, { setups: nextSetups });
        setName("");
        setTireCompound("");
        setFrontCold("");
        setRearCold("");
        setFrontHot("");
        setRearHot("");
        setFrontSusp("");
        setRearSusp("");
        setLapTime("");
        setNotes("");
      }
    } finally {
      setAdding(false);
    }
  }

  async function handleDelete(id: string) {
    const nextSetups = setups.filter((s) => s.id !== id);
    onSetupsChanged(nextSetups);
    saveVehicleModulesCache(vehicleId, { setups: nextSetups });
    if (!id.startsWith("offline-")) {
      await sendOrQueueMutation(
        `/api/vehicles/${vehicleId}/setups?setupId=${id}`,
        "DELETE"
      );
    }
  }

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleAdd}
        className="rounded-2xl border border-[#22293d] bg-[#10141f] p-4 space-y-3"
      >
        <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
          <Sliders className="h-4 w-4 text-purple-400" />
          Guardar Setup (Circuito / Puerto de Montaña / Calle)
        </h3>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nombre * (ej. Circuito Jarama / Ruta Sierra)"
            className="rounded-lg border border-[#252c40] bg-[#0a0d14] px-3 py-2 text-xs text-white placeholder-slate-500"
          />
          <select
            value={conditions}
            onChange={(e) => setConditions(e.target.value)}
            className="rounded-lg border border-[#252c40] bg-[#0a0d14] px-3 py-2 text-xs text-white"
          >
            <option value="Seco / Circuito">Seco / Circuito</option>
            <option value="Lluvia / Mojado">Lluvia / Mojado</option>
            <option value="Ruta de Montaña">Ruta de Montaña</option>
            <option value="Calle / Diario">Calle / Diario</option>
          </select>
          <input
            type="text"
            value={tireCompound}
            onChange={(e) => setTireCompound(e.target.value)}
            placeholder="Neumáticos (ej. Supercorsa SP / Cup 2)"
            className="rounded-lg border border-[#252c40] bg-[#0a0d14] px-3 py-2 text-xs text-white placeholder-slate-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <input
            type="text"
            value={frontCold}
            onChange={(e) => setFrontCold(e.target.value)}
            placeholder="Del. Frío (ej. 2.1 bar)"
            className="rounded-lg border border-[#252c40] bg-[#0a0d14] px-3 py-2 text-xs text-white placeholder-slate-500"
          />
          <input
            type="text"
            value={rearCold}
            onChange={(e) => setRearCold(e.target.value)}
            placeholder="Tras. Frío (ej. 1.9 bar)"
            className="rounded-lg border border-[#252c40] bg-[#0a0d14] px-3 py-2 text-xs text-white placeholder-slate-500"
          />
          <input
            type="text"
            value={frontHot}
            onChange={(e) => setFrontHot(e.target.value)}
            placeholder="Del. Caliente (ej. 2.3 bar)"
            className="rounded-lg border border-[#252c40] bg-[#0a0d14] px-3 py-2 text-xs text-white placeholder-slate-500"
          />
          <input
            type="text"
            value={rearHot}
            onChange={(e) => setRearHot(e.target.value)}
            placeholder="Tras. Caliente (ej. 2.1 bar)"
            className="rounded-lg border border-[#252c40] bg-[#0a0d14] px-3 py-2 text-xs text-white placeholder-slate-500"
          />
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <input
            type="text"
            value={frontSusp}
            onChange={(e) => setFrontSusp(e.target.value)}
            placeholder="Suspensión Del. (precarga / comp / rebote)"
            className="rounded-lg border border-[#252c40] bg-[#0a0d14] px-3 py-2 text-xs text-white placeholder-slate-500"
          />
          <input
            type="text"
            value={rearSusp}
            onChange={(e) => setRearSusp(e.target.value)}
            placeholder="Suspensión Tras. (precarga / comp / rebote)"
            className="rounded-lg border border-[#252c40] bg-[#0a0d14] px-3 py-2 text-xs text-white placeholder-slate-500"
          />
          <input
            type="text"
            value={lapTime}
            onChange={(e) => setLapTime(e.target.value)}
            placeholder="Mejor tiempo (ej. 1:48.3)"
            className="rounded-lg border border-[#252c40] bg-[#0a0d14] px-3 py-2 text-xs text-white placeholder-slate-500"
          />
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Sensaciones en frenada, tracción, temperatura de pista..."
            className="flex-1 rounded-lg border border-[#252c40] bg-[#0a0d14] px-3 py-2 text-xs text-white placeholder-slate-500"
          />
          <button
            type="submit"
            disabled={adding || !name.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-purple-600 px-4 py-2 text-xs font-semibold text-white hover:bg-purple-500 disabled:opacity-50"
          >
            {adding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            Guardar setup
          </button>
        </div>
      </form>

      {loading ? (
        <div className="py-10 text-center text-xs text-slate-400">
          Cargando setups...
        </div>
      ) : setups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#273047] bg-[#10141f] py-12 text-center text-xs text-slate-400">
          Guarda aquí tus presiones en frío/caliente y clicks de suspensión por circuito o ruta.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {setups.map((s) => (
            <div
              key={s.id}
              className="rounded-2xl border border-[#21283b] bg-[#111623] p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Flag className="h-4 w-4 text-purple-400" />
                    <h4 className="text-sm font-semibold text-white">{s.name}</h4>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {s.conditions}
                    {s.tire_compound ? ` · ${s.tire_compound}` : ""}
                    {s.lap_time ? ` · ⏱ ${s.lap_time}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(s.id)}
                  className="rounded-lg p-1 text-slate-500 hover:bg-rose-500/20 hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-[#0b0e16] p-3 text-[11px]">
                <div>
                  <p className="text-slate-500">Presiones Frío</p>
                  <p className="font-mono text-slate-200">
                    Del: {s.front_pressure_cold || "-"} · Tras: {s.rear_pressure_cold || "-"}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Presiones Caliente</p>
                  <p className="font-mono text-amber-300">
                    Del: {s.front_pressure_hot || "-"} · Tras: {s.rear_pressure_hot || "-"}
                  </p>
                </div>
                {(s.front_suspension || s.rear_suspension) && (
                  <div className="col-span-2 border-t border-[#1c2335] pt-2">
                    <p className="text-slate-500">Suspensiones</p>
                    <p className="text-slate-200">
                      Del: {s.front_suspension || "-"} | Tras: {s.rear_suspension || "-"}
                    </p>
                  </div>
                )}
              </div>

              {s.notes && (
                <p className="mt-2.5 text-xs text-slate-400">{s.notes}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
