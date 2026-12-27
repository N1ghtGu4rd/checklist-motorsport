"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  Share2,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { Vehicle, VehicleCollaborator } from "@/types/garage";

interface ShareVehicleModalProps {
  open: boolean;
  vehicle: Vehicle | null;
  onClose: () => void;
}

export function ShareVehicleModal({
  open,
  vehicle,
  onClose,
}: ShareVehicleModalProps) {
  const [loading, setLoading] = useState(false);
  const [shareToken, setShareToken] = useState<string | null>(null);
  const [collaborators, setCollaborators] = useState<VehicleCollaborator[]>([]);
  const [isOwner, setIsOwner] = useState(true);
  const [username, setUsername] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadShare = useCallback(async () => {
    if (!vehicle) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/vehicles/${vehicle.id}/share`);
      if (res.ok) {
        const data = await res.json();
        setShareToken(data.shareToken ?? null);
        setCollaborators(data.collaborators ?? []);
        setIsOwner(Boolean(data.isOwner));
      }
    } finally {
      setLoading(false);
    }
  }, [vehicle]);

  useEffect(() => {
    if (open && vehicle) {
      loadShare();
    }
  }, [open, vehicle, loadShare]);

  if (!open || !vehicle) return null;

  const publicUrl =
    shareToken && typeof window !== "undefined"
      ? `${window.location.origin}/share/${shareToken}`
      : "";

  async function togglePublicLink(enable: boolean) {
    if (!vehicle) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/vehicles/${vehicle.id}/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: enable ? "enable_link" : "disable_link",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Error cambiando enlace.");
        return;
      }
      setShareToken(data.shareToken ?? null);
    } finally {
      setBusy(false);
    }
  }

  async function handleAddCollaborator(e: React.FormEvent) {
    e.preventDefault();
    if (!vehicle || !username.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/vehicles/${vehicle.id}/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_collaborator",
          username: username.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo añadir colaborador.");
        return;
      }
      setUsername("");
      await loadShare();
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveCollaborator(userId: string) {
    if (!vehicle) return;
    await fetch(`/api/vehicles/${vehicle.id}/share?userId=${userId}`, {
      method: "DELETE",
    });
    setCollaborators((prev) => prev.filter((c) => c.user_id !== userId));
  }

  async function copyLink() {
    if (!publicUrl) return;
    await navigator.clipboard.writeText(publicUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="fixed inset-x-0 top-0 bottom-[62px] z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4 md:bottom-0">
      <div className="flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-[#232b38] bg-[#0e1116] shadow-2xl sm:rounded-2xl md:max-h-[92dvh]">
        <div className="flex items-center justify-between border-b border-[#232a3d] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Share2 className="h-5 w-5 text-rose-400" />
            <div>
              <h2 className="text-base font-semibold text-white">
                Compartir {vehicle.make} {vehicle.model}
              </h2>
              <p className="text-xs text-slate-400">
                Enlace público de solo lectura o acceso colaborador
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

        <div className="space-y-5 overflow-y-auto p-6">
          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Cargando configuración de compartidos...
            </div>
          ) : (
            <>
              {/* Public Read-Only Link */}
              <div className="rounded-xl border border-[#232a3d] bg-[#0b0e16] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Link2 className="h-4 w-4 text-sky-400" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                      Enlace público (solo lectura)
                    </span>
                  </div>
                  {isOwner && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => togglePublicLink(!shareToken)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                        shareToken
                          ? "bg-rose-500/15 text-rose-300 hover:bg-rose-500/25"
                          : "bg-emerald-600 text-white hover:bg-emerald-500"
                      }`}
                    >
                      {shareToken ? "Desactivar enlace" : "Activar enlace"}
                    </button>
                  )}
                </div>

                <p className="text-xs text-slate-400">
                  Ideal para enviar a tu mecánico o a un comprador con todo el
                  historial, ficha técnica y checklist sin necesidad de cuenta.
                </p>

                {shareToken && publicUrl && (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={publicUrl}
                      className="flex-1 rounded-lg border border-[#252c40] bg-[#111623] px-3 py-1.5 font-mono text-xs text-sky-300"
                    />
                    <button
                      type="button"
                      onClick={copyLink}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#1c2438] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#26314c]"
                    >
                      {copied ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copied ? "Copiado" : "Copiar"}
                    </button>
                    <a
                      href={publicUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg border border-[#252c40] p-1.5 text-slate-300 hover:text-white"
                      title="Abrir dossier público"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                )}
              </div>

              {/* Collaborators */}
              <div className="space-y-3">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
                  <UserPlus className="h-3.5 w-3.5 text-amber-400" />
                  Colaboradores en PitCheck ({collaborators.length})
                </h3>

                {isOwner && (
                  <form onSubmit={handleAddCollaborator} className="flex gap-2">
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Nombre de usuario (ej. mecanico)"
                      className="flex-1 rounded-xl border border-[#252c40] bg-[#0a0d14] px-3 py-2 text-xs text-white placeholder-slate-500"
                    />
                    <button
                      type="submit"
                      disabled={busy || !username.trim()}
                      className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                    >
                      {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Invitar
                    </button>
                  </form>
                )}

                {collaborators.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Aún no has compartido este vehículo con otros usuarios.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {collaborators.map((c) => (
                      <div
                        key={c.user_id}
                        className="flex items-center justify-between rounded-xl border border-[#21283b] bg-[#141928] px-3.5 py-2.5"
                      >
                        <div>
                          <p className="text-xs font-semibold text-white">
                            {c.display_name}
                          </p>
                          <p className="font-mono text-[11px] text-slate-400">
                            @{c.username}
                          </p>
                        </div>
                        {isOwner && (
                          <button
                            type="button"
                            onClick={() => handleRemoveCollaborator(c.user_id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
