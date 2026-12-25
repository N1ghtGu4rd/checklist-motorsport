import {
  CATEGORY_META,
  ChecklistItem,
  MaintenanceLog,
  PART_STATUS_META,
  PartItem,
  STATUS_META,
  Vehicle,
  VehicleSetup,
  VehicleSpecsRecord,
} from "@/types/garage";

function esc(value: string | number | null | undefined): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function exportVehicleDossierPdf(params: {
  vehicle: Vehicle;
  tasks: ChecklistItem[];
  specs: VehicleSpecsRecord | null;
  parts: PartItem[];
  logs: MaintenanceLog[];
  setups: VehicleSetup[];
}) {
  const { vehicle, tasks, specs, parts, logs, setups } = params;
  const doneCount = tasks.filter((t) => t.status === "done").length;
  const progress =
    tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0;
  const logsCost = logs.reduce((s, l) => s + (Number(l.cost) || 0), 0);
  const partsActualCost = parts.reduce(
    (s, p) => s + (Number(p.actual_cost) || 0),
    0
  );
  const totalInvested = logsCost + partsActualCost;
  const today = new Date().toLocaleDateString("es-ES", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Dossier ${esc(vehicle.make)} ${esc(vehicle.model)} (${vehicle.year})</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 32px;
      background: #ffffff;
      font-size: 12px;
      line-height: 1.45;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 3px solid #e11d48;
      padding-bottom: 16px;
      margin-bottom: 20px;
    }
    .brand { font-size: 11px; text-transform: uppercase; letter-spacing: 0.12em; color: #e11d48; font-weight: 700; }
    h1 { margin: 4px 0 4px; font-size: 24px; color: #0f172a; }
    .meta { color: #475569; font-size: 12px; }
    .kpis {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      margin-bottom: 22px;
    }
    .kpi {
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 10px 12px;
      background: #f8fafc;
    }
    .kpi-label { font-size: 10px; text-transform: uppercase; color: #64748b; }
    .kpi-val { font-size: 16px; font-weight: 700; margin-top: 2px; color: #0f172a; }
    h2 {
      font-size: 13px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #e11d48;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 5px;
      margin: 22px 0 10px;
    }
    table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
    th, td {
      border: 1px solid #e2e8f0;
      padding: 6px 8px;
      text-align: left;
      vertical-align: top;
    }
    th { background: #f1f5f9; font-size: 10px; text-transform: uppercase; color: #334155; }
    .badge {
      display: inline-block;
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 10px;
      font-weight: 600;
      background: #f1f5f9;
      color: #334155;
    }
    .verified { background: #dcfce7; color: #166534; }
    .unverified { background: #fef3c7; color: #92400e; }
    .footer {
      margin-top: 28px;
      border-top: 1px solid #e2e8f0;
      padding-top: 10px;
      font-size: 10px;
      color: #64748b;
      display: flex;
      justify-content: space-between;
    }
    @media print {
      body { padding: 14px; }
      h2 { page-break-after: avoid; }
      tr { page-break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">PitCheck Motorsport · Dossier Técnico y de Mantenimiento</div>
      <h1>${esc(vehicle.make)} ${esc(vehicle.model)} (${vehicle.year})</h1>
      <div class="meta">
        ${vehicle.type === "motorcycle" ? "Motocicleta" : "Coche"}
        ${vehicle.trim_engine ? ` · ${esc(vehicle.trim_engine)}` : ""}
        · ${vehicle.mileage.toLocaleString("es-ES")} km
      </div>
      ${vehicle.notes ? `<div class="meta" style="margin-top:4px;">${esc(vehicle.notes)}</div>` : ""}
    </div>
    <div style="text-align:right; color:#64748b; font-size:11px;">
      Emitido el ${esc(today)}
    </div>
  </div>

  <div class="kpis">
    <div class="kpi">
      <div class="kpi-label">Checklist completada</div>
      <div class="kpi-val">${progress}% (${doneCount}/${tasks.length})</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Revisiones registradas</div>
      <div class="kpi-val">${logs.length}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Recambios listados</div>
      <div class="kpi-val">${parts.length}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Inversión registrada</div>
      <div class="kpi-val">${totalInvested.toLocaleString("es-ES")} €</div>
    </div>
  </div>

  ${
    specs && specs.entries.length > 0
      ? `<h2>Ficha Técnica y Pares de Apriete</h2>
      <table>
        <thead><tr><th>Especificación</th><th>Valor</th><th>Notas</th><th>Estado</th></tr></thead>
        <tbody>
          ${specs.entries
            .map(
              (s) => `<tr>
                <td><strong>${esc(s.label)}</strong></td>
                <td>${esc(s.value)}</td>
                <td>${esc(s.notes)}</td>
                <td><span class="badge ${s.confidence === "unverified" ? "unverified" : "verified"}">${
                  s.confidence === "owner_verified"
                    ? "Verificado manual"
                    : s.confidence === "verified"
                      ? "Verificado web"
                      : "Comprobar manual"
                }</span></td>
              </tr>`
            )
            .join("")}
        </tbody>
      </table>`
      : ""
  }

  ${
    logs.length > 0
      ? `<h2>Libro de Mantenimiento</h2>
      <table>
        <thead><tr><th>Fecha</th><th>Kilómetros</th><th>Intervención</th><th>Taller</th><th>Coste</th></tr></thead>
        <tbody>
          ${logs
            .map(
              (l) => `<tr>
                <td>${esc(l.service_date)}</td>
                <td>${l.mileage.toLocaleString("es-ES")} km</td>
                <td><strong>${esc(l.title)}</strong>${l.notes ? `<br/><span style="color:#64748b">${esc(l.notes)}</span>` : ""}</td>
                <td>${esc(l.workshop || "Propio")}</td>
                <td>${l.cost.toLocaleString("es-ES")} €</td>
              </tr>`
            )
            .join("")}
        </tbody>
      </table>`
      : ""
  }

  ${
    parts.length > 0
      ? `<h2>Recambios y Piezas</h2>
      <table>
        <thead><tr><th>Pieza</th><th>Ref. OEM</th><th>Proveedor</th><th>Estado</th><th>Real / Est.</th></tr></thead>
        <tbody>
          ${parts
            .map(
              (p) => `<tr>
                <td>${p.quantity > 1 ? `${p.quantity}× ` : ""}<strong>${esc(p.name)}</strong></td>
                <td>${esc(p.oem_ref || "-")}</td>
                <td>${esc(p.supplier || "-")}</td>
                <td><span class="badge">${esc(PART_STATUS_META[p.status].label)}</span></td>
                <td>${p.actual_cost > 0 ? `${p.actual_cost} €` : "-"} / ${p.estimated_cost} €</td>
              </tr>`
            )
            .join("")}
        </tbody>
      </table>`
      : ""
  }

  ${
    tasks.length > 0
      ? `<h2>Checklist de Proyecto</h2>
      <table>
        <thead><tr><th>Categoría</th><th>Tarea</th><th>Estado</th><th>Est.</th></tr></thead>
        <tbody>
          ${tasks
            .map(
              (t) => `<tr>
                <td>${esc((CATEGORY_META[t.category] ?? CATEGORY_META.otros).label)}</td>
                <td><strong>${esc(t.title)}</strong>${t.description ? `<br/><span style="color:#64748b">${esc(t.description)}</span>` : ""}</td>
                <td><span class="badge">${esc(STATUS_META[t.status].label)}</span></td>
                <td>${t.estimated_cost > 0 ? `${t.estimated_cost} €` : "-"}</td>
              </tr>`
            )
            .join("")}
        </tbody>
      </table>`
      : ""
  }

  ${
    setups.length > 0
      ? `<h2>Setups de Circuito / Ruta</h2>
      <table>
        <thead><tr><th>Setup</th><th>Neumáticos</th><th>Presiones Frío / Caliente</th><th>Suspensiones</th><th>Tiempo / Notas</th></tr></thead>
        <tbody>
          ${setups
            .map(
              (s) => `<tr>
                <td><strong>${esc(s.name)}</strong><br/>${esc(s.conditions)}</td>
                <td>${esc(s.tire_compound || "-")}</td>
                <td>Frío: ${esc(s.front_pressure_cold || "-")} / ${esc(s.rear_pressure_cold || "-")}<br/>Cal: ${esc(s.front_pressure_hot || "-")} / ${esc(s.rear_pressure_hot || "-")}</td>
                <td>Del: ${esc(s.front_suspension || "-")}<br/>Tras: ${esc(s.rear_suspension || "-")}</td>
                <td>${esc(s.lap_time || "")} ${esc(s.notes || "")}</td>
              </tr>`
            )
            .join("")}
        </tbody>
      </table>`
      : ""
  }

  <div class="footer">
    <span>Generado con PitCheck Motorsport</span>
    <span>${esc(vehicle.make)} ${esc(vehicle.model)} (${vehicle.year})</span>
  </div>

  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 250);
    };
  </script>
</body>
</html>`;

  const win = window.open("", "_blank");
  if (!win) {
    window.alert("Permite las ventanas emergentes para generar el Dossier PDF.");
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}
