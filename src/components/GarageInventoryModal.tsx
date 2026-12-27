"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bike,
  Boxes,
  Car,
  Check,
  ExternalLink,
  FileSpreadsheet,
  Loader2,
  MapPin,
  Minus,
  PackageCheck,
  Plus,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { exportInventoryToExcel } from "@/lib/export-excel";
import {
  loadInventoryCache,
  saveInventoryCache,
  sendOrQueueMutation,
} from "@/lib/offline-modules";
import {
  INVENTORY_CATEGORY_META,
  InventoryCategory,
  InventoryItem,
  PartItem,
  VehicleType,
} from "@/types/garage";

interface InventoryVehiclePart extends PartItem {
  vehicle_make: string;
  vehicle_model: string;
  vehicle_year: number;
  vehicle_type: VehicleType;
}

interface GarageInventoryModalProps {
  open: boolean;
  onClose: () => void;
}

type ViewFilter = "all" | "consumables" | "in_garage" | "ordered";

export function GarageInventoryModal({
  open,
  onClose,
}: GarageInventoryModalProps) {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [vehicleParts, setVehicleParts] = useState<InventoryVehiclePart[]>([]);
  const [loading, setLoading] = useState(false);
  const [viewFilter, setViewFilter] = useState<ViewFilter>("all");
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
    // Immediately hydrate from local cache so offline opening is instant
    const cached = loadInventoryCache();
    if (cached) {
      setItems(cached.items ?? []);
      setVehicleParts(cached.vehicleParts ?? []);
    }

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setLoading(false);
      return;
    }

    if (!cached) setLoading(true);
    try {
      const res = await fetch("/api/inventory");
      if (res.ok) {
        const data = await res.json();
        const nextItems = data.items ?? [];
        const nextParts = data.vehicleParts ?? [];
        setItems(nextItems);
        setVehicleParts(nextParts);
        saveInventoryCache({ items: nextItems, vehicleParts: nextParts });
      }
    } catch {
      // Keep cached values if offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) loadInventory();
  }, [open, loadInventory]);

  const inGarageParts = useMemo(
    () => vehicleParts.filter((p) => p.status === "in_garage"),
    [vehicleParts]
  );

  const orderedParts = useMemo(
    () => vehicleParts.filter((p) => p.status === "ordered"),
    [vehicleParts]
  );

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
      const payload = {
        name: name.trim(),
        category,
        quantity: Number(quantity) || 0,
        unit,
        min_quantity: Number(minQuantity) || 0,
        location: location.trim(),
        notes: notes.trim(),
      };
      const tempItem: InventoryItem = {
        ...payload,
        id: `offline-inv-${crypto.randomUUID()}`,
        updated_at: new Date().toISOString(),
      };
      const res = await sendOrQueueMutation<{ item?: InventoryItem }>(
        "/api/inventory",
        "POST",
        payload
      );
      if (res.ok) {
        const finalItem = res.data?.item ?? tempItem;
        const nextItems = [finalItem, ...items];
        setItems(nextItems);
        saveInventoryCache({ items: nextItems, vehicleParts });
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
    const nextItems = items.map((x) =>
      x.id === item.id ? { ...x, quantity: nextQty } : x
    );
    setItems(nextItems);
    saveInventoryCache({ items: nextItems, vehicleParts });

    if (!item.id.startsWith("offline-")) {
      await sendOrQueueMutation("/api/inventory", "PATCH", {
        itemId: item.id,
        quantity: nextQty,
      });
    }
  }

  async function handleDelete(itemId: string) {
    const nextItems = items.filter((x) => x.id !== itemId);
    setItems(nextItems);
    saveInventoryCache({ items: nextItems, vehicleParts });

    if (!itemId.startsWith("offline-")) {
      await sendOrQueueMutation(`/api/inventory?itemId=${itemId}`, "DELETE");
    }
  }

  async function handleUpdatePartStatus(
    part: InventoryVehiclePart,
    nextStatus: "in_garage" | "installed"
  ) {
    const nextParts =
      nextStatus === "installed"
        ? vehicleParts.filter((p) => p.id !== part.id)
        : vehicleParts.map((p) =>
            p.id === part.id ? { ...p, status: nextStatus } : p
          );
    setVehicleParts(nextParts);
    saveInventoryCache({ items, vehicleParts: nextParts });

    if (!part.id.startsWith("offline-")) {
      await sendOrQueueMutation(`/api/vehicles/${part.vehicle_id}/parts`, "PATCH", {
        partId: part.id,
        status: nextStatus,
      });
    }
  }

  const showInGarage = viewFilter === "all" || viewFilter === "in_garage";
  const showOrdered = viewFilter === "all" || viewFilter === "ordered";
  const showConsumables = viewFilter === "all" || viewFilter === "consumables";

  return (
    <div className="fixed inset-x-0 top-0 bottom-[62px] z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4 md:bottom-0">
      <div className="flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-[#232b38] bg-[#0e1116] shadow-2xl sm:rounded-2xl md:max-h-[92dvh]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#202733] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-400">
              <Boxes className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                Inventario del Garaje ({items.length + vehicleParts.length})
              </h2>
              <p className="text-xs text-slate-400">
                Consumibles, herramientas y recambios en garaje o pedidos de todos tus vehículos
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

        {/* Section Filter Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-[#1d2430] bg-[#0a0c10] px-6 py-2.5">
          {[
            {
              id: "all" as const,
              label: `Todo (${items.length + vehicleParts.length})`,
            },
            {
              id: "in_garage" as const,
              label: `Recambios en garaje (${inGarageParts.length})`,
            },
            {
              id: "ordered" as const,
              label: `Pedidos / En camino (${orderedParts.length})`,
            },
            {
              id: "consumables" as const,
              label: `Consumibles y herramientas (${items.length})`,
            },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewFilter(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewFilter === tab.id
                  ? "bg-orange-500 text-white"
                  : "bg-[#12161f] text-slate-400 hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {loading ? (
            <div className="py-10 text-center text-xs text-slate-400">
              Cargando inventario y recambios...
            </div>
          ) : (
            <>
              {/* 1. RECAMBIOS YA EN GARAJE */}
              {showInGarage && (
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
                      <PackageCheck className="h-4 w-4 text-amber-400" />
                      Recambios en garaje — listos para montar ({inGarageParts.length})
                    </h3>
                  </div>

                  {inGarageParts.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-[#232b38] px-4 py-4 text-xs text-slate-500">
                      No tienes recambios marcados como &quot;En garaje&quot; ahora mismo.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {inGarageParts.map((part) => (
                        <div
                          key={part.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/5 px-4 py-3"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-200">
                                <PackageCheck className="h-3 w-3" />
                                En garaje
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-md bg-[#161c26] px-2 py-0.5 text-[10px] font-medium text-slate-200">
                                {part.vehicle_type === "motorcycle" ? (
                                  <Bike className="h-3 w-3 text-cyan-400" />
                                ) : (
                                  <Car className="h-3 w-3 text-orange-400" />
                                )}
                                {part.vehicle_make} {part.vehicle_model}
                              </span>
                              {part.oem_ref && (
                                <span className="font-mono text-[10px] text-slate-400">
                                  OEM: {part.oem_ref}
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-sm font-semibold text-white">
                              {part.quantity > 1 ? `${part.quantity}× ` : ""}
                              {part.name}
                            </p>
                            {part.supplier && (
                              <p className="text-[11px] text-slate-400">
                                Proveedor: {part.supplier}
                              </p>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleUpdatePartStatus(part, "installed")}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Marcar Montado
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* 2. RECAMBIOS PEDIDOS / EN CAMINO */}
              {showOrdered && (
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-300">
                      <Truck className="h-4 w-4 text-sky-400" />
                      Recambios pedidos — en camino ({orderedParts.length})
                    </h3>
                  </div>

                  {orderedParts.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-[#232b38] px-4 py-4 text-xs text-slate-500">
                      No tienes recambios pedidos pendientes de llegar.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {orderedParts.map((part) => (
                        <div
                          key={part.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-500/35 bg-sky-500/5 px-4 py-3"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 rounded-md border border-sky-500/40 bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-sky-200">
                                <Truck className="h-3 w-3" />
                                Pedido · En camino
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-md bg-[#161c26] px-2 py-0.5 text-[10px] font-medium text-slate-200">
                                {part.vehicle_type === "motorcycle" ? (
                                  <Bike className="h-3 w-3 text-cyan-400" />
                                ) : (
                                  <Car className="h-3 w-3 text-orange-400" />
                                )}
                                {part.vehicle_make} {part.vehicle_model}
                              </span>
                              {part.oem_ref && (
                                <span className="font-mono text-[10px] text-slate-400">
                                  OEM: {part.oem_ref}
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-sm font-semibold text-white">
                              {part.quantity > 1 ? `${part.quantity}× ` : ""}
                              {part.name}
                            </p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                              {part.supplier && <span>Tienda: {part.supplier}</span>}
                              {part.buy_url && (
                                <a
                                  href={part.buy_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-sky-400 hover:underline"
                                >
                                  Ver pedido <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleUpdatePartStatus(part, "in_garage")}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
                          >
                            <PackageCheck className="h-3.5 w-3.5" />
                            Recibido → En garaje
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* 3. CONSUMIBLES Y HERRAMIENTAS DEL GARAJE */}
              {showConsumables && (
                <section className="space-y-4 border-t border-[#1d2430] pt-4">
                  <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
                    <Boxes className="h-4 w-4 text-cyan-400" />
                    Consumibles y herramientas del garaje ({items.length})
                  </h3>

                  {/* Add Form */}
                  <form
                    onSubmit={handleAdd}
                    className="space-y-2.5 rounded-xl border border-[#222936] bg-[#090b0f] p-4"
                  >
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
                        onChange={(e) =>
                          setCategory(e.target.value as InventoryCategory)
                        }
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

                  {/* Consumables Filters */}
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

                  {/* Consumables List */}
                  {visibleItems.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#232b38] py-8 text-center text-xs text-slate-500">
                      No hay consumibles ni herramientas en esta vista.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {visibleItems.map((item) => {
                        const isLow =
                          item.min_quantity > 0 &&
                          item.quantity <= item.min_quantity;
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
                                <p className="text-[11px] text-slate-400">
                                  {item.notes}
                                </p>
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
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
