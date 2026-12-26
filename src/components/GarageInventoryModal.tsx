"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  FileSpreadsheet,
  Loader2,
  MapPin,
  Minus,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { exportInventoryToExcel } from "@/lib/export-excel";
import {
  INVENTORY_CATEGORY_META,
  InventoryCategory,
  InventoryItem,
} from "@/types/garage";

interface GarageInventoryModalProps {
  open: boolean;
  onClose: () => void;
}

export function GarageInventoryModal({
  open,
  onClose,
}: GarageInventoryModalProps) {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [catFilter, setCatFilter] = useState<"all" | InventoryCategory>("all");
  const [onlyLowStock, setOnlyLowStock] = useState(false);

  // Add form
  const [name, setName] = useState("");
  const [category, setCategory] = useState<InventoryCategory>("fluidos");
  const [quantity, setQuantity] = useState("1");
  const [unit, setUnit] = useState("L");
  const [minQuantity, setMinQuantity] = useState("1");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [adding, setAdding] = useState(false);

  const loadInventory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/inventory");
      if (res.ok) {
        const data = await res.json();
        setItems(data.items ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) loadInventory();
  }, [open, loadInventory]);

  const lowStockCount = useMemo(
    () =>
      items.filter((i) => i.min_quantity > 0 && i.quantity <= i.min_quantity)
        .length,
    [items]
  );

  const visibleItems = useMemo(() => {
    return items.filter((i) => {
      if (catFilter !== "all" && i.category !== catFilter) return false;
      if (onlyLowStock && !(i.min_quantity > 0 && i.quantity <= i.min_quantity)) {
        return false;
      }
      return true;
    });
  }, [items, catFilter, onlyLowStock]);

  if (!open) return null;

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setAdding(true);
    try {
      const res = await fetch("/api/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          category,
          quantity: Number(quantity) || 0,
          unit,
          min_quantity: Number(minQuantity) || 0,
          location,
          notes,
        }),
      });
      if (res.ok) {
        const { item } = (await res.json()) as { item: InventoryItem };
        setItems((prev) => [item, ...prev]);
        setName("");
        setQuantity("1");
        setLocation("");
        setNotes("");
      }
    } finally {
      setAdding(false);
    }
  }

  async function adjustQuantity(item: InventoryItem, delta: number) {
    const step = item.unit === "L" || item.unit === "kg" ? delta * 0.5 : delta;
    const nextQty = Math.max(0, Math.round((item.quantity + step) * 100) / 100);
    setItems((prev) =>
      prev.map((x) => (x.id === item.id ? { ...x, quantity: nextQty } : x))
    );
    await fetch("/api/inventory", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId: item.id, quantity: nextQty }),
    });
  }

  async function handleDelete(itemId: string) {
    setItems((prev) => prev.filter((x) => x.id !== itemId));
    await fetch(`/api/inventory?itemId=${itemId}`, { method: "DELETE" });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#232b38] bg-[#0e1116] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#202733] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-400">
              <Boxes className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                Inventario del Garaje ({items.length})
              </h2>
              <p className="text-xs text-slate-400">
                Aceites, líquidos, filtros, sprays y herramientas compartidos entre tus vehículos
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={items.length === 0}
              onClick={() => exportInventoryToExcel(items)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Excel
            </button>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* Add Form */}
          <form
            onSubmit={handleAdd}
            className="space-y-2.5 rounded-xl border border-[#222936] bg-[#090b0f] p-4"
          >
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Añadir consumible o herramienta
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Castrol Edge 5W-30 / Dinamométrica"
                className="rounded-lg border border-[#252c40] bg-[#11151d] px-3 py-2 text-xs text-white placeholder-slate-500 sm:col-span-2"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as InventoryCategory)}
                className="rounded-lg border border-[#252c40] bg-[#11151d] px-3 py-2 text-xs text-white"
              >
                {Object.entries(INVENTORY_CATEGORY_META).map(([k, m]) => (
                  <option key={k} value={k}>
                    {m.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Ubicación (Estantería, Maletero...)"
                className="rounded-lg border border-[#252c40] bg-[#11151d] px-3 py-2 text-xs text-white placeholder-slate-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
              <input
                type="number"
                step="0.1"
                min="0"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="Stock"
                title="Cantidad actual"
                className="rounded-lg border border-[#252c40] bg-[#11151d] px-2.5 py-2 text-xs text-white"
              />
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="rounded-lg border border-[#252c40] bg-[#11151d] px-2.5 py-2 text-xs text-white"
              >
                <option value="L">Litros (L)</option>
                <option value="ml">ml</option>
                <option value="uds">Unidades</option>
                <option value="botes">Botes</option>
                <option value="kits">Kits</option>
                <option value="kg">kg</option>
              </select>
              <input
                type="number"
                step="0.1"
                min="0"
                value={minQuantity}
                onChange={(e) => setMinQuantity(e.target.value)}
                placeholder="Mínimo"
                title="Alerta si baja de esta cantidad"
                className="rounded-lg border border-[#252c40] bg-[#11151d] px-2.5 py-2 text-xs text-white"
              />
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Notas (ej. VW 504/507)"
                className="rounded-lg border border-[#252c40] bg-[#11151d] px-3 py-2 text-xs text-white placeholder-slate-500 sm:col-span-2"
              />
              <button
                type="submit"
                disabled={adding || !name.trim()}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-orange-600 px-3 py-2 text-xs font-semibold text-white hover:bg-orange-500 disabled:opacity-50"
              >
                {adding ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                Añadir
              </button>
            </div>
          </form>

          {/* Filters */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <select
              value={catFilter}
              onChange={(e) =>
                setCatFilter(e.target.value as "all" | InventoryCategory)
              }
              className="rounded-xl border border-[#232b38] bg-[#090b0f] px-3 py-1.5 text-xs text-slate-200"
            >
              <option value="all">Todas las categorías</option>
              {Object.entries(INVENTORY_CATEGORY_META).map(([k, m]) => (
                <option key={k} value={k}>
                  {m.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setOnlyLowStock((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                onlyLowStock
                  ? "border-amber-500/50 bg-amber-500/20 text-amber-200"
                  : "border-[#232b38] bg-[#090b0f] text-slate-400 hover:text-white"
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
              Stock bajo ({lowStockCount})
            </button>
          </div>

          {/* Items List */}
          {loading ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Cargando inventario...
            </div>
          ) : visibleItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#232b38] py-10 text-center text-xs text-slate-500">
              No hay artículos en esta vista.
            </div>
          ) : (
            <div className="space-y-2">
              {visibleItems.map((item) => {
                const isLow =
                  item.min_quantity > 0 && item.quantity <= item.min_quantity;
                const meta =
                  INVENTORY_CATEGORY_META[item.category] ??
                  INVENTORY_CATEGORY_META.otros;
                return (
                  <div
                    key={item.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
                      isLow
                        ? "border-amber-500/40 bg-amber-500/5"
                        : "border-[#202733] bg-[#12161f]"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${meta.badge}`}
                        >
                          {meta.label}
                        </span>
                        {isLow && (
                          <span className="inline-flex items-center gap-1 rounded border border-red-500/40 bg-red-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-red-300">
                            <AlertTriangle className="h-3 w-3" /> Stock bajo
                          </span>
                        )}
                        {item.location && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                            <MapPin className="h-3 w-3" /> {item.location}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm font-semibold text-white">
                        {item.name}
                      </p>
                      {item.notes && (
                        <p className="text-[11px] text-slate-400">{item.notes}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1 rounded-xl border border-[#232b38] bg-[#090b0f] p-1">
                        <button
                          type="button"
                          onClick={() => adjustQuantity(item, -1)}
                          className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
                          title="Restar stock"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-[64px] text-center font-mono text-xs font-bold text-white">
                          {item.quantity} {item.unit}
                        </span>
                        <button
                          type="button"
                          onClick={() => adjustQuantity(item, 1)}
                          className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
                          title="Sumar stock"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-red-500/20 hover:text-red-400"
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
      </div>
    </div>
  );
}
