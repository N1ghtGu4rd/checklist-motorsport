"use client";

import { useMemo, useState } from "react";
import {
  Camera,
  FileSpreadsheet,
  Fuel,
  Gauge,
  Loader2,
  Plus,
  Trash2,
  TrendingDown,
} from "lucide-react";
import { compressImageFile } from "@/lib/image-utils";
import { exportFuelLogsToExcel } from "@/lib/export-excel";
import {
  saveVehicleModulesCache,
  sendOrQueueMutation,
} from "@/lib/offline-modules";
import { FuelLog, Vehicle } from "@/types/garage";

interface FuelConsumptionTabProps {
  vehicle: Vehicle;
  logs: FuelLog[];
  loading: boolean;
  onLogsChanged: (logs: FuelLog[]) => void;
}

export function FuelConsumptionTab({
  vehicle,
  logs,
  loading,
  onLogsChanged,
}: FuelConsumptionTabProps) {
  const [fillDate, setFillDate] = useState(new Date().toISOString().slice(0, 10));
  const [tripKm, setTripKm] = useState("");
  const [odometerKm, setOdometerKm] = useState("");
  const [liters, setLiters] = useState("");
  const [pricePerLiter, setPricePerLiter] = useState("");
  const [totalCost, setTotalCost] = useState("");
  const [fuelType, setFuelType] = useState(
    vehicle.type === "motorcycle" ? "Gasolina 95" : "Diésel"
  );
  const [station, setStation] = useState("");
  const [notes, setNotes] = useState("");
  const [adding, setAdding] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanMsg, setScanMsg] = useState<string | null>(null);

  // Live preview of current form calculation
  const liveCalc = useMemo(() => {
    const km = Number(tripKm) || 0;
    const l = Number(liters) || 0;
    const p = Number(pricePerLiter) || 0;
    const tot = Number(totalCost) || (l > 0 && p > 0 ? l * p : 0);
    const l100 = km > 0 && l > 0 ? (l / km) * 100 : 0;
    const eur100 = km > 0 && tot > 0 ? (tot / km) * 100 : 0;
    return { l100, eur100, tot };
  }, [tripKm, liters, pricePerLiter, totalCost]);

  // Global vehicle fuel stats
  const stats = useMemo(() => {
    const totalKm = logs.reduce((s, x) => s + (Number(x.trip_km) || 0), 0);
    const totalLiters = logs.reduce((s, x) => s + (Number(x.liters) || 0), 0);
    const totalSpent = logs.reduce((s, x) => s + (Number(x.total_cost) || 0), 0);
    const avgL100 = totalKm > 0 ? (totalLiters / totalKm) * 100 : 0;
    const avgEur100 = totalKm > 0 ? (totalSpent / totalKm) * 100 : 0;

    const series = [...logs]
      .filter((x) => x.trip_km > 0 && x.liters > 0)
      .sort((a, b) => a.fill_date.localeCompare(b.fill_date))
      .slice(-10)
      .map((x) => ({
        id: x.id,
        date: x.fill_date.slice(5),
        l100: Number(((x.liters / x.trip_km) * 100).toFixed(2)),
      }));

    const maxL100 = Math.max(1, ...series.map((s) => s.l100));
    const bestL100 =
      series.length > 0 ? Math.min(...series.map((s) => s.l100)) : 0;

    return {
      totalKm,
      totalLiters,
      totalSpent,
      avgL100,
      avgEur100,
      bestL100,
      series,
      maxL100,
    };
  }, [logs]);

  function handleLitersChange(val: string) {
    setLiters(val);
    const l = Number(val);
    const p = Number(pricePerLiter);
    if (l > 0 && p > 0) {
      setTotalCost((l * p).toFixed(2));
    }
  }

  function handlePriceChange(val: string) {
    setPricePerLiter(val);
    const l = Number(liters);
    const p = Number(val);
    if (l > 0 && p > 0) {
      setTotalCost((l * p).toFixed(2));
    }
  }

  function handleTotalChange(val: string) {
    setTotalCost(val);
    const l = Number(liters);
    const t = Number(val);
    if (l > 0 && t > 0) {
      setPricePerLiter((t / l).toFixed(3));
    }
  }

  async function handlePhotoScan(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanning(true);
    setScanMsg(null);
    try {
      const compressed = await compressImageFile(file, 1100, 0.82);
      const res = await fetch("/api/ai/scan-fuel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: compressed.base64,
          imageMimeType: compressed.mimeType,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setScanMsg(data.error || "No se pudo leer la foto.");
        return;
      }
      const d = data.detected;
      if (d?.trip_km) setTripKm(String(d.trip_km));
      if (d?.odometer_km) setOdometerKm(String(d.odometer_km));
      if (d?.liters) setLiters(String(d.liters));
      if (d?.price_per_liter) setPricePerLiter(String(d.price_per_liter));
      if (d?.total_cost) setTotalCost(String(d.total_cost));
      if (d?.fuel_type) setFuelType(d.fuel_type);
      if (d?.station) setStation(d.station);
      setScanMsg("Datos leídos de la foto. Revisa y pulsa Guardar repostaje.");
    } catch {
      setScanMsg("Error de conexión leyendo la foto.");
    } finally {
      setScanning(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!(Number(tripKm) > 0) || !(Number(liters) > 0)) return;
    setAdding(true);
    try {
      const l = Number(liters);
      const p = Number(pricePerLiter) || 0;
      const tot = Number(totalCost) || (l > 0 && p > 0 ? Math.round(l * p * 100) / 100 : 0);
      const payload = {
        fill_date: fillDate,
        trip_km: Number(tripKm),
        odometer_km: Number(odometerKm) || 0,
        liters: l,
        price_per_liter: p > 0 ? p : tot > 0 ? Math.round((tot / l) * 1000) / 1000 : 0,
        total_cost: tot,
        fuel_type: fuelType,
        station: station.trim(),
        notes: notes.trim(),
      };
      const tempLog: FuelLog = {
        ...payload,
        id: `offline-fuel-${crypto.randomUUID()}`,
        vehicle_id: vehicle.id,
        full_tank: true,
        created_at: new Date().toISOString(),
      };
      const res = await sendOrQueueMutation<{ log?: FuelLog }>(
        `/api/vehicles/${vehicle.id}/fuel`,
        "POST",
        payload
      );
      if (res.ok) {
        const nextLogs = [res.data?.log ?? tempLog, ...logs];
        onLogsChanged(nextLogs);
        saveVehicleModulesCache(vehicle.id, { fuelLogs: nextLogs });
        setTripKm("");
        setLiters("");
        setTotalCost("");
        setNotes("");
        setScanMsg(null);
      }
    } finally {
      setAdding(false);
    }
  }

  async function handleDelete(logId: string) {
    const nextLogs = logs.filter((l) => l.id !== logId);
    onLogsChanged(nextLogs);
    saveVehicleModulesCache(vehicle.id, { fuelLogs: nextLogs });
    if (!logId.startsWith("offline-")) {
      await sendOrQueueMutation(
        `/api/vehicles/${vehicle.id}/fuel?logId=${logId}`,
        "DELETE"
      );
    }
  }

  return (
    <div className="space-y-5">
      {/* Header + Export Excel */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#222936] bg-[#0e1116] p-4">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
            <Fuel className="h-4 w-4 text-orange-400" />
            Calculadora y Registro de Consumos — {vehicle.make} {vehicle.model}
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Apunta tus kilómetros parciales (o haz foto al marcador/ticket con IA) y exporta el histórico a Excel con fórmulas
          </p>
        </div>

        <button
          type="button"
          disabled={logs.length === 0}
          onClick={() => exportFuelLogsToExcel(vehicle, logs)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <FileSpreadsheet className="h-4 w-4" />
          Exportar Excel (.xls)
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-[#202733] bg-[#0e1116] p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Consumo medio
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-orange-400">
            {stats.avgL100 > 0 ? stats.avgL100.toFixed(2) : "—"}
            <span className="ml-1 text-xs font-normal text-slate-400">
              L/100
            </span>
          </p>
          {stats.bestL100 > 0 && (
            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-emerald-400">
              <TrendingDown className="h-3 w-3" /> Mínimo: {stats.bestL100} L/100
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-[#202733] bg-[#0e1116] p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Coste / 100 km
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-cyan-400">
            {stats.avgEur100 > 0 ? `${stats.avgEur100.toFixed(2)} €` : "—"}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Media histórica</p>
        </div>

        <div className="rounded-2xl border border-[#202733] bg-[#0e1116] p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Km registrados
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-white">
            {Math.round(stats.totalKm).toLocaleString("es-ES")}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {stats.totalLiters.toFixed(1)} L totales
          </p>
        </div>

        <div className="rounded-2xl border border-[#202733] bg-[#0e1116] p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Gasto combustible
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-400">
            {stats.totalSpent.toFixed(2)} €
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {logs.length} repostajes
          </p>
        </div>
      </div>

      {/* Add Fuel Log + Photo AI Reader */}
      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-2xl border border-[#222936] bg-[#0e1116] p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Nuevo repostaje / cálculo
          </h4>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-orange-500/40 bg-orange-500/10 px-3 py-1.5 text-xs font-semibold text-orange-300 hover:bg-orange-500/20">
            {scanning ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Camera className="h-3.5 w-3.5" />
            )}
            <span>{scanning ? "Leyendo foto..." : "Leer foto del parcial / ticket (IA)"}</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoScan}
              className="hidden"
            />
          </label>
        </div>

        {scanMsg && (
          <p className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-200">
            {scanMsg}
          </p>
        )}

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          <div>
            <label className="mb-1 block text-[10px] uppercase text-slate-400">
              Fecha
            </label>
            <input
              type="date"
              value={fillDate}
              onChange={(e) => setFillDate(e.target.value)}
              className="w-full rounded-lg border border-[#252c40] bg-[#090b0f] px-2.5 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] uppercase text-slate-400">
              Km parciales *
            </label>
            <input
              type="number"
              step="0.1"
              min="0"
              required
              value={tripKm}
              onChange={(e) => setTripKm(e.target.value)}
              placeholder="Ej. 842.5"
              className="w-full rounded-lg border border-[#252c40] bg-[#090b0f] px-2.5 py-2 text-xs text-white placeholder-slate-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] uppercase text-slate-400">
              Litros *
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={liters}
              onChange={(e) => handleLitersChange(e.target.value)}
              placeholder="Ej. 52.40"
              className="w-full rounded-lg border border-[#252c40] bg-[#090b0f] px-2.5 py-2 text-xs text-white placeholder-slate-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] uppercase text-slate-400">
              Precio €/L
            </label>
            <input
              type="number"
              step="0.001"
              min="0"
              value={pricePerLiter}
              onChange={(e) => handlePriceChange(e.target.value)}
              placeholder="Ej. 1.489"
              className="w-full rounded-lg border border-[#252c40] bg-[#090b0f] px-2.5 py-2 text-xs text-white placeholder-slate-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] uppercase text-slate-400">
              Total €
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={totalCost}
              onChange={(e) => handleTotalChange(e.target.value)}
              placeholder="Ej. 78.02"
              className="w-full rounded-lg border border-[#252c40] bg-[#090b0f] px-2.5 py-2 text-xs text-white placeholder-slate-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] uppercase text-slate-400">
              Combustible
            </label>
            <select
              value={fuelType}
              onChange={(e) => setFuelType(e.target.value)}
              className="w-full rounded-lg border border-[#252c40] bg-[#090b0f] px-2.5 py-2 text-xs text-white"
            >
              <option value="Diésel">Diésel</option>
              <option value="Diésel+">Diésel+</option>
              <option value="Gasolina 95">Gasolina 95</option>
              <option value="Gasolina 98">Gasolina 98</option>
              <option value="GLP">GLP</option>
              <option value="Eléctrico">Eléctrico</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <input
            type="number"
            step="any"
            min="0"
            value={odometerKm}
            onChange={(e) => setOdometerKm(e.target.value)}
            placeholder="Odómetro total opcional (actualiza km del vehículo)"
            className="rounded-lg border border-[#252c40] bg-[#090b0f] px-3 py-2 text-xs text-white placeholder-slate-500"
          />
          <input
            type="text"
            value={station}
            onChange={(e) => setStation(e.target.value)}
            placeholder="Gasolinera (Repsol, Plenoil, Shell...)"
            className="rounded-lg border border-[#252c40] bg-[#090b0f] px-3 py-2 text-xs text-white placeholder-slate-500"
          />
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notas (ej. 80% autovía con clima)"
            className="rounded-lg border border-[#252c40] bg-[#090b0f] px-3 py-2 text-xs text-white placeholder-slate-500"
          />
        </div>

        {/* Live Calculation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1f2633] bg-[#090b0f] px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-400">
              <Gauge className="h-4 w-4 text-orange-400" />
              Consumo calculado:{" "}
              <strong className="font-mono text-sm text-orange-400">
                {liveCalc.l100 > 0 ? `${liveCalc.l100.toFixed(2)} L/100km` : "—"}
              </strong>
            </span>
            {liveCalc.eur100 > 0 && (
              <span className="text-slate-400">
                Coste:{" "}
                <strong className="font-mono text-sm text-cyan-400">
                  {liveCalc.eur100.toFixed(2)} €/100km
                </strong>
              </span>
            )}
          </div>

          <button
            type="submit"
            disabled={adding || !(Number(tripKm) > 0) || !(Number(liters) > 0)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
          >
            {adding ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            Guardar repostaje
          </button>
        </div>
      </form>

      {/* Consumption Evolution Chart */}
      {stats.series.length > 1 && (
        <div className="rounded-2xl border border-[#202733] bg-[#0e1116] p-5">
          <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-300">
            Evolución de consumo (L/100 km)
          </h4>
          <div className="flex h-40 items-end gap-2.5 pt-4">
            {stats.series.map((pt) => {
              const hPct = Math.max(
                14,
                Math.round((pt.l100 / stats.maxL100) * 100)
              );
              return (
                <div
                  key={pt.id}
                  className="flex flex-1 flex-col items-center justify-end gap-1"
                >
                  <span className="font-mono text-[10px] font-bold text-orange-300">
                    {pt.l100}
                  </span>
                  <div className="flex h-28 w-full items-end rounded-lg bg-[#090b0f] p-1">
                    <div
                      className="w-full rounded-md bg-gradient-to-t from-orange-600 to-cyan-400"
                      style={{ height: `${hPct}%` }}
                    />
                  </div>
                  <span className="font-mono text-[10px] text-slate-500">
                    {pt.date}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* History List */}
      {loading ? (
        <div className="py-10 text-center text-xs text-slate-400">
          Cargando historial de consumos...
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#232b38] bg-[#0e1116] py-12 text-center text-xs text-slate-400">
          Registra tu primer depósito para empezar a calcular consumos medios y exportar a Excel.
        </div>
      ) : (
        <div className="space-y-2">
          {logs.map((l) => {
            const l100 = l.trip_km > 0 ? (l.liters / l.trip_km) * 100 : 0;
            const eur100 = l.trip_km > 0 ? (l.total_cost / l.trip_km) * 100 : 0;
            return (
              <div
                key={l.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#202733] bg-[#0e1116] px-4 py-3"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-white">
                      {l.fill_date}
                    </span>
                    <span className="rounded bg-[#171d29] px-2 py-0.5 text-[10px] text-slate-300">
                      {l.fuel_type}
                    </span>
                    {l.station && (
                      <span className="text-xs text-slate-400">{l.station}</span>
                    )}
                  </div>
                  <p className="mt-1 font-mono text-xs text-slate-300">
                    {l.trip_km} km · {l.liters} L
                    {l.price_per_liter > 0 ? ` · ${l.price_per_liter} €/L` : ""}
                    {l.total_cost > 0 ? ` · ${l.total_cost.toFixed(2)} €` : ""}
                  </p>
                  {l.notes && (
                    <p className="mt-0.5 text-[11px] text-slate-500">{l.notes}</p>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="font-mono text-sm font-bold text-orange-400">
                      {l100.toFixed(2)} L/100
                    </p>
                    {eur100 > 0 && (
                      <p className="font-mono text-[11px] text-cyan-400">
                        {eur100.toFixed(2)} €/100km
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(l.id)}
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
  );
}
