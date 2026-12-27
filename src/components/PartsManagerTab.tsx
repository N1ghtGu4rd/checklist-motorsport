"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  ExternalLink,
  Loader2,
  Package,
  Plus,
  Trash2,
} from "lucide-react";
import { PART_STATUS_META, PartItem, PartStatus } from "@/types/garage";
import {
  saveVehicleModulesCache,
  sendOrQueueMutation,
} from "@/lib/offline-modules";

interface PartsManagerTabProps {
  vehicleId: string;
  parts: PartItem[];
  loading: boolean;
  onPartsChanged: (parts: PartItem[]) => void;
}

export function PartsManagerTab({
  vehicleId,
  parts,
  loading,
  onPartsChanged,
}: PartsManagerTabProps) {
  const [name, setName] = useState("");
  const [oemRef, setOemRef] = useState("");
  const [supplier, setSupplier] = useState("");
  const [buyUrl, setBuyUrl] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [estimatedCost, setEstimatedCost] = useState(0);
  const [actualCost, setActualCost] = useState(0);
  const [adding, setAdding] = useState(false);

  const summary = useMemo(() => {
    const est = parts.reduce((s, p) => s + (Number(p.estimated_cost) || 0), 0);
    const real = parts.reduce((s, p) => s + (Number(p.actual_cost) || 0), 0);
    const pending = parts.filter(
      (p) => p.status === "to_find" || p.status === "ordered"
    ).length;
    const ready = parts.filter((p) => p.status === "in_garage").length;
    return { est, real, pending, ready };
  }, [parts]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setAdding(true);
    try {
      const payload = {
        name: name.trim(),
        oem_ref: oemRef.trim(),
        supplier: supplier.trim(),
        buy_url: buyUrl.trim(),
        quantity,
        estimated_cost: estimatedCost,
        actual_cost: actualCost,
        status: "to_find" as PartStatus,
      };
      const tempPart: PartItem = {
        ...payload,
        id: `offline-part-${crypto.randomUUID()}`,
        vehicle_id: vehicleId,
        notes: "",
        created_at: new Date().toISOString(),
      };
      const res = await sendOrQueueMutation<{ part?: PartItem }>(
        `/api/vehicles/${vehicleId}/parts`,
        "POST",
        payload
      );
      if (res.ok) {
        const created = res.data?.part ?? tempPart;
        const nextList = [created, ...parts];
        onPartsChanged(nextList);
        saveVehicleModulesCache(vehicleId, { parts: nextList });
        setName("");
        setOemRef("");
        setSupplier("");
        setBuyUrl("");
        setQuantity(1);
        setEstimatedCost(0);
        setActualCost(0);
      }
    } finally {
      setAdding(false);
    }
  }

  async function handleAdvance(part: PartItem) {
    const nextStatus: PartStatus = PART_STATUS_META[part.status].next ?? "to_find";
    const nextList = parts.map((p) =>
      p.id === part.id ? { ...p, status: nextStatus } : p
    );
    onPartsChanged(nextList);
    saveVehicleModulesCache(vehicleId, { parts: nextList });
    if (!part.id.startsWith("offline-")) {
      await sendOrQueueMutation(`/api/vehicles/${vehicleId}/parts`, "PATCH", {
        partId: part.id,
        status: nextStatus,
      });
    }
  }

  async function handleDelete(partId: string) {
    const nextList = parts.filter((p) => p.id !== partId);
    onPartsChanged(nextList);
    saveVehicleModulesCache(vehicleId, { parts: nextList });
    if (!partId.startsWith("offline-")) {
      await sendOrQueueMutation(
        `/api/vehicles/${vehicleId}/parts?partId=${partId}`,
        "DELETE"
      );
    }
  }

  return (
    <div className="space-y-4">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#1f2638] bg-[#10141f] p-3">
          <p className="text-[11px] uppercase text-slate-400">Por pedir / Pedidas</p>
          <p className="mt-1 font-mono text-lg font-bold text-amber-300">
            {summary.pending}
          </p>
        </div>
        <div className="rounded-xl border border-[#1f2638] bg-[#10141f] p-3">
          <p className="text-[11px] uppercase text-slate-400">En garaje</p>
          <p className="mt-1 font-mono text-lg font-bold text-sky-300">
            {summary.ready}
          </p>
        </div>
        <div className="rounded-xl border border-[#1f2638] bg-[#10141f] p-3">
          <p className="text-[11px] uppercase text-slate-400">Estimado</p>
          <p className="mt-1 font-mono text-lg font-bold text-slate-200">
            {summary.est.toLocaleString("es-ES")} €
          </p>
        </div>
        <div className="rounded-xl border border-[#1f2638] bg-[#10141f] p-3">
          <p className="text-[11px] uppercase text-slate-400">Gastado real</p>
          <p className="mt-1 font-mono text-lg font-bold text-emerald-400">
            {summary.real.toLocaleString("es-ES")} €
          </p>
        </div>
      </div>

      {/* Add Part Form */}
      <form
        onSubmit={handleAdd}
        className="rounded-2xl border border-[#22293d] bg-[#10141f] p-4"
      >
        <h3 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
          <Package className="h-4 w-4 text-rose-400" />
          Añadir recambio / pieza
        </h3>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nombre pieza * (ej. Pastillas Brembo)"
            className="rounded-lg border border-[#252c40] bg-[#0a0d14] px-3 py-2 text-xs text-white placeholder-slate-500 sm:col-span-2"
          />
          <input
            type="text"
            value={oemRef}
            onChange={(e) => setOemRef(e.target.value)}
            placeholder="Ref. OEM (ej. 34116761244)"
            className="rounded-lg border border-[#252c40] bg-[#0a0d14] px-3 py-2 text-xs text-white placeholder-slate-500"
          />
          <input
            type="text"
            value={supplier}
            onChange={(e) => setSupplier(e.target.value)}
            placeholder="Tienda (Autodoc, Motocard...)"
            className="rounded-lg border border-[#252c40] bg-[#0a0d14] px-3 py-2 text-xs text-white placeholder-slate-500"
          />
          <input
            type="url"
            value={buyUrl}
            onChange={(e) => setBuyUrl(e.target.value)}
            placeholder="Enlace de compra (https://...)"
            className="rounded-lg border border-[#252c40] bg-[#0a0d14] px-3 py-2 text-xs text-white placeholder-slate-500 sm:col-span-2"
          />
          <div className="grid grid-cols-3 gap-2 sm:col-span-2">
            <input
              type="number"
              min={1}
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              placeholder="Cant."
              title="Cantidad"
              className="rounded-lg border border-[#252c40] bg-[#0a0d14] px-2.5 py-2 text-xs text-white"
            />
            <input
              type="number"
              step="0.01"
              min={0}
              value={estimatedCost}
              onChange={(e) => setEstimatedCost(Number(e.target.value))}
              placeholder="Est. €"
              title="Coste estimado €"
              className="rounded-lg border border-[#252c40] bg-[#0a0d14] px-2.5 py-2 text-xs text-white"
            />
            <input
              type="number"
              step="0.01"
              min={0}
              value={actualCost}
              onChange={(e) => setActualCost(Number(e.target.value))}
              placeholder="Real €"
              title="Coste real €"
              className="rounded-lg border border-[#252c40] bg-[#0a0d14] px-2.5 py-2 text-xs text-white"
            />
          </div>
        </div>
        <div className="mt-3 flex justify-end">
          <button
            type="submit"
            disabled={adding || !name.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
          >
            {adding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            Añadir recambio
          </button>
        </div>
      </form>

      {/* Parts List */}
      {loading ? (
        <div className="py-10 text-center text-xs text-slate-400">
          Cargando recambios...
        </div>
      ) : parts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#273047] bg-[#10141f] py-12 text-center text-xs text-slate-400">
          No hay recambios en la lista de compra todavía.
        </div>
      ) : (
        <div className="space-y-2.5">
          {parts.map((part) => {
            const meta = PART_STATUS_META[part.status];
            return (
              <div
                key={part.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#21283b] bg-[#111623] p-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${meta.badge}`}
                    >
                      {meta.label}
                    </span>
                    {part.oem_ref && (
                      <span className="rounded bg-[#0a0d14] px-2 py-0.5 font-mono text-[11px] text-slate-300">
                        OEM: {part.oem_ref}
                      </span>
                    )}
                    {part.supplier && (
                      <span className="text-xs text-slate-400">
                        {part.supplier}
                      </span>
                    )}
                  </div>
                  <h4 className="mt-1.5 text-sm font-semibold text-white">
                    {part.quantity > 1 ? `${part.quantity}× ` : ""}
                    {part.name}
                  </h4>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                    <span>
                      Est.: <strong className="font-mono text-slate-200">{part.estimated_cost} €</strong>
                    </span>
                    {part.actual_cost > 0 && (
                      <span>
                        Real: <strong className="font-mono text-emerald-400">{part.actual_cost} €</strong>
                      </span>
                    )}
                    {part.buy_url && (
                      <a
                        href={part.buy_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-sky-400 hover:underline"
                      >
                        Ver tienda <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleAdvance(part)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#2a334b] bg-[#161c2c] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-rose-500/60 hover:text-white"
                  >
                    <span>{meta.nextLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(part.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
