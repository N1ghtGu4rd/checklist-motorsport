"use client";

import { useState } from "react";
import {
  Camera,
  Check,
  FileText,
  Loader2,
  Receipt,
  Sparkles,
  X,
} from "lucide-react";
import { compressImageFile } from "@/lib/image-utils";
import {
  CATEGORY_META,
  MaintenanceLog,
  PartItem,
  TaskCategory,
  Vehicle,
} from "@/types/garage";

interface ScannedPart {
  name: string;
  oem_ref: string;
  quantity: number;
  actual_cost: number;
}

interface ScannedInvoice {
  workshop: string;
  service_date: string;
  total_cost: number;
  log_title: string;
  category: TaskCategory;
  notes: string;
  parts: ScannedPart[];
}

interface InvoiceScannerModalProps {
  open: boolean;
  vehicle: Vehicle | null;
  onClose: () => void;
  onImported: (result: { log?: MaintenanceLog; parts?: PartItem[] }) => void;
}

export function InvoiceScannerModal({
  open,
  vehicle,
  onClose,
  onImported,
}: InvoiceScannerModalProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [invoice, setInvoice] = useState<ScannedInvoice | null>(null);
  const [saveToLog, setSaveToLog] = useState(true);
  const [saveToParts, setSaveToParts] = useState(true);

  if (!open || !vehicle) return null;

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !vehicle) return;
    setError(null);
    setInvoice(null);
    setScanning(true);

    try {
      const compressed = await compressImageFile(file, 1280, 0.82);
      setPreviewUrl(compressed.dataUrl);

      const res = await fetch("/api/ai/scan-invoice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: compressed.base64,
          imageMimeType: compressed.mimeType,
          vehicleLabel: `${vehicle.make} ${vehicle.model} (${vehicle.year})`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo escanear la factura.");
        return;
      }
      setInvoice(data.invoice);
      setSaveToParts((data.invoice?.parts?.length ?? 0) > 0);
    } catch {
      setError("Error procesando la imagen. Comprueba tu conexión.");
    } finally {
      setScanning(false);
    }
  }

  async function handleConfirmImport() {
    if (!invoice || !vehicle) return;
    setSaving(true);
    setError(null);
    try {
      let createdLog: MaintenanceLog | undefined;
      const createdParts: PartItem[] = [];

      if (saveToLog) {
        const res = await fetch(`/api/vehicles/${vehicle.id}/maintenance`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "log",
            title: invoice.log_title,
            category: invoice.category,
            service_date: invoice.service_date,
            mileage: vehicle.mileage,
            cost: invoice.total_cost,
            workshop: invoice.workshop,
            notes: invoice.notes,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          createdLog = data.log;
        }
      }

      if (saveToParts && invoice.parts.length > 0) {
        for (const p of invoice.parts) {
          const res = await fetch(`/api/vehicles/${vehicle.id}/parts`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: p.name,
              oem_ref: p.oem_ref,
              supplier: invoice.workshop,
              quantity: p.quantity,
              estimated_cost: p.actual_cost,
              actual_cost: p.actual_cost,
              status: "in_garage",
              notes: `Escaneado de factura (${invoice.service_date})`,
            }),
          });
          if (res.ok) {
            const data = await res.json();
            if (data.part) createdParts.push(data.part);
          }
        }
      }

      onImported({
        log: createdLog,
        parts: createdParts.length > 0 ? createdParts : undefined,
      });
      setPreviewUrl(null);
      setInvoice(null);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-x-0 top-0 bottom-[62px] z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4 md:bottom-0">
      <div className="flex max-h-full w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-[#232b38] bg-[#0e1116] shadow-2xl sm:rounded-2xl md:max-h-[92dvh]">
        <div className="flex items-center justify-between border-b border-[#202733] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-500/20 text-orange-400">
              <Receipt className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                Escáner de Facturas y Tickets (IA)
              </h2>
              <p className="text-xs text-slate-400">
                Haz foto a una factura del taller o tienda y extrae piezas y costes
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          {/* Upload / Camera Trigger */}
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#273042] bg-[#090b0f] p-6 text-center transition hover:border-orange-500/60 hover:bg-[#11151d]">
            <Camera className="mb-2 h-8 w-8 text-orange-400" />
            <span className="text-sm font-semibold text-white">
              {previewUrl ? "Cambiar foto de factura" : "Hacer foto o subir factura / ticket"}
            </span>
            <span className="mt-1 text-xs text-slate-500">
              Autodoc, Oscaro, Motocard, taller mecánico, ITV...
            </span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileSelect}
              className="hidden"
            />
          </label>

          {previewUrl && (
            <div className="overflow-hidden rounded-xl border border-[#222936] bg-[#080a0d]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Vista previa factura"
                className="max-h-44 w-full object-contain"
              />
            </div>
          )}

          {scanning && (
            <div className="flex items-center justify-center gap-2.5 rounded-xl border border-orange-500/30 bg-orange-500/10 py-6 text-xs text-orange-200">
              <Loader2 className="h-5 w-5 animate-spin text-orange-400" />
              <span>Leyendo factura con Gemini Vision...</span>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200">
              {error}
            </div>
          )}

          {invoice && !scanning && (
            <div className="space-y-4 rounded-2xl border border-[#222936] bg-[#12161f] p-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-400">
                <Sparkles className="h-3.5 w-3.5" />
                Datos extraídos automáticamente
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="text-slate-500">Taller / Proveedor</p>
                  <p className="font-semibold text-white">
                    {invoice.workshop || "No indicado"}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Fecha e Importe</p>
                  <p className="font-mono font-semibold text-emerald-400">
                    {invoice.service_date} · {invoice.total_cost.toLocaleString("es-ES")} €
                  </p>
                </div>
                <div className="col-span-2">
                  <p className="text-slate-500">Intervención detectada</p>
                  <p className="font-semibold text-white">
                    {invoice.log_title}{" "}
                    <span className="ml-1 rounded bg-[#1b2230] px-1.5 py-0.5 text-[10px] text-slate-300">
                      {(CATEGORY_META[invoice.category] ?? CATEGORY_META.otros).label}
                    </span>
                  </p>
                </div>
              </div>

              {invoice.parts.length > 0 && (
                <div className="border-t border-[#222936] pt-3">
                  <p className="mb-2 flex items-center gap-1 text-[11px] font-semibold uppercase text-slate-400">
                    <FileText className="h-3.5 w-3.5" />
                    Piezas detectadas ({invoice.parts.length})
                  </p>
                  <div className="space-y-1.5">
                    {invoice.parts.map((p, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between rounded-lg bg-[#090b0f] px-3 py-1.5 text-xs"
                      >
                        <span className="truncate text-slate-200">
                          {p.quantity > 1 ? `${p.quantity}× ` : ""}
                          {p.name}
                          {p.oem_ref ? ` (${p.oem_ref})` : ""}
                        </span>
                        <span className="ml-2 shrink-0 font-mono text-emerald-400">
                          {p.actual_cost} €
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Import destinations */}
              <div className="space-y-2 border-t border-[#222936] pt-3 text-xs">
                <label className="flex cursor-pointer items-center gap-2 text-slate-200">
                  <input
                    type="checkbox"
                    checked={saveToLog}
                    onChange={(e) => setSaveToLog(e.target.checked)}
                    className="accent-orange-500"
                  />
                  Guardar en el <strong>Libro de Mantenimiento</strong>
                </label>
                {invoice.parts.length > 0 && (
                  <label className="flex cursor-pointer items-center gap-2 text-slate-200">
                    <input
                      type="checkbox"
                      checked={saveToParts}
                      onChange={(e) => setSaveToParts(e.target.checked)}
                      className="accent-orange-500"
                    />
                    Añadir {invoice.parts.length} piezas a{" "}
                    <strong>Recambios</strong> (En garaje)
                  </label>
                )}
              </div>

              <button
                type="button"
                disabled={saving || (!saveToLog && !saveToParts)}
                onClick={handleConfirmImport}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 py-2.5 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Check className="h-4 w-4" />
                )}
                Importar factura al proyecto
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
