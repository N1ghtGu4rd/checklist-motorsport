"use client";

import { useMemo } from "react";
import { BarChart3, Receipt, TrendingUp, Wallet } from "lucide-react";
import {
  CATEGORY_META,
  ChecklistItem,
  MaintenanceLog,
  PartItem,
  TaskCategory,
  Vehicle,
} from "@/types/garage";

interface ExpensesDashboardTabProps {
  vehicle: Vehicle;
  tasks: ChecklistItem[];
  parts: PartItem[];
  logs: MaintenanceLog[];
  onOpenInvoiceScanner: () => void;
}

export function ExpensesDashboardTab({
  vehicle,
  tasks,
  parts,
  logs,
  onOpenInvoiceScanner,
}: ExpensesDashboardTabProps) {
  const analytics = useMemo(() => {
    const logsTotal = logs.reduce((s, l) => s + (Number(l.cost) || 0), 0);
    const partsActual = parts.reduce(
      (s, p) => s + (Number(p.actual_cost) || 0),
      0
    );
    const totalReal = logsTotal + partsActual;

    const pendingTasksEst = tasks
      .filter((t) => t.status !== "done")
      .reduce((s, t) => s + (Number(t.estimated_cost) || 0), 0);
    const pendingPartsEst = parts
      .filter((p) => p.status === "to_find" || p.status === "ordered")
      .reduce((s, p) => s + (Number(p.estimated_cost) || 0), 0);
    const totalPendingEst = pendingTasksEst + pendingPartsEst;

    // Spend by category (combining maintenance logs + completed tasks estimate fallback)
    const catMap = new Map<TaskCategory, { real: number; est: number }>();
    for (const l of logs) {
      const curr = catMap.get(l.category) ?? { real: 0, est: 0 };
      curr.real += Number(l.cost) || 0;
      catMap.set(l.category, curr);
    }
    for (const t of tasks) {
      const curr = catMap.get(t.category) ?? { real: 0, est: 0 };
      curr.est += Number(t.estimated_cost) || 0;
      catMap.set(t.category, curr);
    }

    const byCategory = Array.from(catMap.entries())
      .map(([cat, vals]) => ({
        category: cat,
        label: (CATEGORY_META[cat] ?? CATEGORY_META.otros).label,
        real: vals.real,
        est: vals.est,
        total: Math.max(vals.real, vals.est),
      }))
      .filter((c) => c.real > 0 || c.est > 0)
      .sort((a, b) => b.real - a.real || b.est - a.est);

    const maxCat = Math.max(1, ...byCategory.map((c) => Math.max(c.real, c.est)));

    // Monthly spend (YYYY-MM) from maintenance logs
    const monthMap = new Map<string, number>();
    for (const l of logs) {
      const ym = (l.service_date || l.created_at || "").slice(0, 7);
      if (ym) {
        monthMap.set(ym, (monthMap.get(ym) ?? 0) + (Number(l.cost) || 0));
      }
    }
    const byMonth = Array.from(monthMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-8)
      .map(([month, amount]) => ({ month, amount }));

    const maxMonth = Math.max(1, ...byMonth.map((m) => m.amount));

    // Top expenses
    const topExpenses = [
      ...logs.map((l) => ({
        id: l.id,
        title: l.title,
        date: l.service_date,
        source: "Revisión",
        amount: Number(l.cost) || 0,
      })),
      ...parts
        .filter((p) => Number(p.actual_cost) > 0)
        .map((p) => ({
          id: p.id,
          title: p.name,
          date: p.created_at.slice(0, 10),
          source: "Recambio",
          amount: Number(p.actual_cost) || 0,
        })),
    ]
      .filter((x) => x.amount > 0)
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6);

    const avgPerLog = logs.length > 0 ? Math.round(logsTotal / logs.length) : 0;

    return {
      logsTotal,
      partsActual,
      totalReal,
      totalPendingEst,
      byCategory,
      maxCat,
      byMonth,
      maxMonth,
      topExpenses,
      avgPerLog,
    };
  }, [tasks, parts, logs]);

  return (
    <div className="space-y-5">
      {/* Header + Scan Invoice CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#222936] bg-[#0e1116] p-4">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
            <BarChart3 className="h-4 w-4 text-orange-400" />
            Telemetría Financiera — {vehicle.make} {vehicle.model}
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Control real de inversión en revisiones, recambios y presupuesto pendiente
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenInvoiceScanner}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-3.5 py-2 text-xs font-semibold text-white shadow hover:brightness-110"
        >
          <Receipt className="h-3.5 w-3.5" />
          Escanear factura con IA
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-[#202733] bg-[#0e1116] p-4">
          <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            <Wallet className="h-3.5 w-3.5 text-emerald-400" />
            Invertido real
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-emerald-400">
            {analytics.totalReal.toLocaleString("es-ES")} €
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {analytics.logsTotal} € rev. · {analytics.partsActual} € piezas
          </p>
        </div>

        <div className="rounded-2xl border border-[#202733] bg-[#0e1116] p-4">
          <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            <TrendingUp className="h-3.5 w-3.5 text-orange-400" />
            Pendiente est.
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-orange-400">
            {analytics.totalPendingEst.toLocaleString("es-ES")} €
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Tareas y recambios por cerrar
          </p>
        </div>

        <div className="rounded-2xl border border-[#202733] bg-[#0e1116] p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Media por revisión
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-white">
            {analytics.avgPerLog.toLocaleString("es-ES")} €
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {logs.length} intervenciones
          </p>
        </div>

        <div className="rounded-2xl border border-[#202733] bg-[#0e1116] p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Proyección total
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-cyan-400">
            {(analytics.totalReal + analytics.totalPendingEst).toLocaleString("es-ES")} €
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Real + pendiente estimado
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Category Bar Chart */}
        <div className="rounded-2xl border border-[#202733] bg-[#0e1116] p-5">
          <div className="mb-4 flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Gasto por categoría (Real vs. Estimado)
            </h4>
            <div className="flex items-center gap-3 text-[10px] text-slate-400">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-400" /> Real
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-orange-500/80" /> Est.
              </span>
            </div>
          </div>

          {analytics.byCategory.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">
              Añade costes en tus tareas, recambios o revisiones para ver la gráfica.
            </p>
          ) : (
            <div className="space-y-3">
              {analytics.byCategory.map((c) => {
                const realPct = Math.round((c.real / analytics.maxCat) * 100);
                const estPct = Math.round((c.est / analytics.maxCat) * 100);
                return (
                  <div key={c.category} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-200">{c.label}</span>
                      <span className="font-mono text-[11px] text-slate-400">
                        <strong className="text-emerald-400">{c.real} €</strong> /{" "}
                        {c.est} €
                      </span>
                    </div>
                    <div className="space-y-1">
                      {c.real > 0 && (
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[#090b0f]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400"
                            style={{ width: `${Math.max(4, realPct)}%` }}
                          />
                        </div>
                      )}
                      {c.est > 0 && (
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#090b0f]">
                          <div
                            className="h-full rounded-full bg-orange-500/70"
                            style={{ width: `${Math.max(4, estPct)}%` }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Monthly Evolution Bar Chart */}
        <div className="rounded-2xl border border-[#202733] bg-[#0e1116] p-5">
          <h4 className="mb-4 text-xs font-semibold uppercase tracking-wider text-slate-300">
            Evolución mensual de revisiones (€)
          </h4>

          {analytics.byMonth.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">
              Registra revisiones en el Libro de Mantenimiento o escanea una factura para ver la evolución mensual.
            </p>
          ) : (
            <div className="flex h-48 items-end gap-3 pt-4">
              {analytics.byMonth.map((m) => {
                const hPct = Math.max(
                  10,
                  Math.round((m.amount / analytics.maxMonth) * 100)
                );
                return (
                  <div
                    key={m.month}
                    className="flex flex-1 flex-col items-center justify-end gap-1.5"
                  >
                    <span className="font-mono text-[10px] font-semibold text-slate-300">
                      {m.amount}€
                    </span>
                    <div className="flex h-36 w-full items-end rounded-lg bg-[#090b0f] p-1">
                      <div
                        className="w-full rounded-md bg-gradient-to-t from-orange-600 to-cyan-400 transition-all"
                        style={{ height: `${hPct}%` }}
                      />
                    </div>
                    <span className="font-mono text-[10px] text-slate-500">
                      {m.month.slice(2)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Top Expenses List */}
      {analytics.topExpenses.length > 0 && (
        <div className="rounded-2xl border border-[#202733] bg-[#0e1116] p-5">
          <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-300">
            Mayores gastos registrados
          </h4>
          <div className="space-y-2">
            {analytics.topExpenses.map((item) => (
              <div
                key={`${item.source}-${item.id}`}
                className="flex items-center justify-between rounded-xl border border-[#1d2430] bg-[#090b0f] px-3.5 py-2.5 text-xs"
              >
                <div>
                  <span className="mr-2 rounded bg-[#161c26] px-1.5 py-0.5 text-[10px] text-slate-400">
                    {item.source}
                  </span>
                  <span className="font-semibold text-white">{item.title}</span>
                  <span className="ml-2 font-mono text-[11px] text-slate-500">
                    {item.date}
                  </span>
                </div>
                <span className="font-mono text-sm font-bold text-emerald-400">
                  {item.amount.toLocaleString("es-ES")} €
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
