import { notFound } from "next/navigation";
import { getPublicSharedVehicle } from "@/lib/db-modules";
import {
  CATEGORY_META,
  PART_STATUS_META,
  STATUS_META,
} from "@/types/garage";

export const dynamic = "force-dynamic";

export default async function PublicSharePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const data = await getPublicSharedVehicle(token);
  if (!data) {
    notFound();
  }

  const { vehicle, tasks, specs, parts, logs, setups } = data;
  const doneCount = tasks.filter((t) => t.status === "done").length;
  const progress =
    tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0;
  const totalLogsCost = logs.reduce((s, l) => s + (Number(l.cost) || 0), 0);
  const totalPartsCost = parts.reduce(
    (s, p) => s + (Number(p.actual_cost) || Number(p.estimated_cost) || 0),
    0
  );

  return (
    <div className="min-h-screen bg-[#090b10] px-4 py-8 text-slate-100 sm:px-6">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Header */}
        <header className="rounded-2xl border border-[#232a3d] bg-gradient-to-br from-[#141a2b] to-[#0d1018] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-md border border-rose-500/30 bg-rose-500/15 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider text-rose-300">
              PitCheck Motorsport · Dossier Compartido (Solo lectura)
            </span>
            {vehicle.owner_username && (
              <span className="font-mono text-xs text-slate-400">
                Propietario: @{vehicle.owner_username}
              </span>
            )}
          </div>
          <h1 className="mt-3 text-3xl font-bold text-white">
            {vehicle.make} {vehicle.model}{" "}
            <span className="font-mono text-xl text-slate-400">
              ({vehicle.year})
            </span>
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            {vehicle.type === "motorcycle" ? "Motocicleta" : "Coche"}
            {vehicle.trim_engine ? ` · ${vehicle.trim_engine}` : ""} ·{" "}
            {vehicle.mileage.toLocaleString("es-ES")} km
          </p>
          {vehicle.notes && (
            <p className="mt-2 text-sm text-slate-400">{vehicle.notes}</p>
          )}

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[#22293d] bg-[#0a0d15] p-3">
              <p className="text-[11px] uppercase text-slate-400">Checklist</p>
              <p className="mt-1 font-mono text-lg font-bold text-emerald-400">
                {progress}% ({doneCount}/{tasks.length})
              </p>
            </div>
            <div className="rounded-xl border border-[#22293d] bg-[#0a0d15] p-3">
              <p className="text-[11px] uppercase text-slate-400">Revisiones</p>
              <p className="mt-1 font-mono text-lg font-bold text-white">
                {logs.length}
              </p>
            </div>
            <div className="rounded-xl border border-[#22293d] bg-[#0a0d15] p-3">
              <p className="text-[11px] uppercase text-slate-400">Recambios</p>
              <p className="mt-1 font-mono text-lg font-bold text-white">
                {parts.length}
              </p>
            </div>
            <div className="rounded-xl border border-[#22293d] bg-[#0a0d15] p-3">
              <p className="text-[11px] uppercase text-slate-400">Invertido</p>
              <p className="mt-1 font-mono text-lg font-bold text-amber-300">
                {(totalLogsCost + totalPartsCost).toLocaleString("es-ES")} €
              </p>
            </div>
          </div>
        </header>

        {/* Technical Specs */}
        {specs && specs.entries.length > 0 && (
          <section className="rounded-2xl border border-[#232a3d] bg-[#10141f] p-5">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-rose-400">
              Ficha Técnica Verificada
            </h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {specs.entries.map((entry) => (
                <div
                  key={entry.key}
                  className="rounded-xl border border-[#1f2638] bg-[#0b0e16] p-3"
                >
                  <p className="text-[11px] text-slate-400">{entry.label}</p>
                  <p className="mt-0.5 text-sm font-semibold text-white">
                    {entry.value}
                  </p>
                  {entry.notes && (
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {entry.notes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Maintenance Book */}
        {logs.length > 0 && (
          <section className="rounded-2xl border border-[#232a3d] bg-[#10141f] p-5">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-emerald-400">
              Libro de Mantenimiento ({logs.length})
            </h2>
            <div className="space-y-2">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1f2638] bg-[#0b0e16] px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {log.title}
                    </p>
                    <p className="text-xs text-slate-400">
                      {log.service_date} · {log.mileage.toLocaleString("es-ES")} km
                      {log.workshop ? ` · ${log.workshop}` : ""}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-semibold text-slate-200">
                    {log.cost.toLocaleString("es-ES")} €
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Checklist */}
        {tasks.length > 0 && (
          <section className="rounded-2xl border border-[#232a3d] bg-[#10141f] p-5">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-sky-400">
              Checklist de Proyecto ({tasks.length})
            </h2>
            <div className="space-y-2">
              {tasks.map((t) => {
                const cat = CATEGORY_META[t.category] ?? CATEGORY_META.otros;
                const st = STATUS_META[t.status];
                return (
                  <div
                    key={t.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1f2638] bg-[#0b0e16] px-4 py-2.5"
                  >
                    <div>
                      <span
                        className={`mr-2 rounded border px-1.5 py-0.5 text-[10px] ${cat.bg} ${cat.color}`}
                      >
                        {cat.label}
                      </span>
                      <span
                        className={`text-sm font-medium ${
                          t.status === "done"
                            ? "text-slate-400 line-through"
                            : "text-white"
                        }`}
                      >
                        {t.title}
                      </span>
                    </div>
                    <span
                      className={`rounded border px-2 py-0.5 text-[10px] font-medium ${st.badge}`}
                    >
                      {st.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Parts */}
        {parts.length > 0 && (
          <section className="rounded-2xl border border-[#232a3d] bg-[#10141f] p-5">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-amber-400">
              Recambios ({parts.length})
            </h2>
            <div className="space-y-2">
              {parts.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1f2638] bg-[#0b0e16] px-4 py-2.5"
                >
                  <div>
                    <p className="text-sm font-medium text-white">
                      {p.quantity > 1 ? `${p.quantity}× ` : ""}
                      {p.name}
                    </p>
                    <p className="text-xs text-slate-400">
                      {p.oem_ref ? `Ref: ${p.oem_ref}` : ""}
                      {p.supplier ? ` · ${p.supplier}` : ""}
                    </p>
                  </div>
                  <span
                    className={`rounded border px-2 py-0.5 text-[10px] font-medium ${PART_STATUS_META[p.status].badge}`}
                  >
                    {PART_STATUS_META[p.status].label}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Setups */}
        {setups.length > 0 && (
          <section className="rounded-2xl border border-[#232a3d] bg-[#10141f] p-5">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-purple-400">
              Setups de Circuito / Ruta ({setups.length})
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {setups.map((s) => (
                <div
                  key={s.id}
                  className="rounded-xl border border-[#1f2638] bg-[#0b0e16] p-3.5 text-xs"
                >
                  <p className="text-sm font-semibold text-white">
                    {s.name}{" "}
                    <span className="font-normal text-slate-400">
                      ({s.conditions})
                    </span>
                  </p>
                  {s.tire_compound && (
                    <p className="mt-1 text-slate-300">
                      Neumáticos: {s.tire_compound}
                    </p>
                  )}
                  <p className="mt-1 text-slate-400">
                    Frío: {s.front_pressure_cold || "-"} / {s.rear_pressure_cold || "-"} · Caliente:{" "}
                    {s.front_pressure_hot || "-"} / {s.rear_pressure_hot || "-"}
                  </p>
                  {(s.front_suspension || s.rear_suspension) && (
                    <p className="mt-1 text-slate-400">
                      Suspensión Del: {s.front_suspension || "-"} · Tras:{" "}
                      {s.rear_suspension || "-"}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
