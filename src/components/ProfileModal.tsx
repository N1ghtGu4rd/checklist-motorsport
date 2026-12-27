"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  KeyRound,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Trash2,
  User,
  X,
} from "lucide-react";
import { AuthenticatedUser } from "./LoginScreen";

interface ProfileModalProps {
  open: boolean;
  user: AuthenticatedUser;
  onClose: () => void;
  onUpdated: (user: AuthenticatedUser) => void;
  onAccountDeleted: () => Promise<void>;
}

export function ProfileModal({
  open,
  user,
  onClose,
  onUpdated,
  onAccountDeleted,
}: ProfileModalProps) {
  const [username, setUsername] = useState(user.username);
  const [displayName, setDisplayName] = useState(user.displayName);
  const [email, setEmail] = useState(user.email ?? "");
  const [phone, setPhone] = useState(user.phone ?? "");
  const [location, setLocation] = useState(user.location ?? "");
  const [bio, setBio] = useState(user.bio ?? "");

  // Optional password change
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // LOPD-GDD / RGPD Account Deletion state
  const [showDeleteZone, setShowDeleteZone] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setUsername(user.username);
      setDisplayName(user.displayName);
      setEmail(user.email ?? "");
      setPhone(user.phone ?? "");
      setLocation(user.location ?? "");
      setBio(user.bio ?? "");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setError(null);
      setSuccess(null);
      setShowDeleteZone(false);
      setDeleteConfirmText("");
      setDeletePassword("");
      setDeleteError(null);
    }
  }, [open, user]);

  async function handleDeleteAccount() {
    setDeleteError(null);
    if (deleteConfirmText.trim().toUpperCase() !== "ELIMINAR") {
      setDeleteError("Escribe ELIMINAR en mayúsculas para confirmar.");
      return;
    }
    if (!deletePassword) {
      setDeleteError("Introduce tu contraseña actual para verificar tu identidad.");
      return;
    }

    setDeleting(true);
    try {
      const res = await fetch("/api/profile", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirmation: deleteConfirmText.trim(),
          password: deletePassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDeleteError(data.error || "No se pudo eliminar la cuenta.");
        return;
      }
      await onAccountDeleted();
      onClose();
    } catch {
      setDeleteError("Error de conexión. Necesitas cobertura para suprimir tu cuenta del servidor.");
    } finally {
      setDeleting(false);
    }
  }

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (newPassword && newPassword !== confirmPassword) {
      setError("Las contraseñas nuevas no coinciden.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          displayName,
          email,
          phone,
          location,
          bio,
          ...(newPassword
            ? { currentPassword, newPassword }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo guardar el perfil.");
        return;
      }

      onUpdated(data.user);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccess("Perfil actualizado correctamente.");
    } catch {
      setError("Error de conexión con el servidor.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-x-0 top-0 bottom-[62px] z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4 md:bottom-0">
      <div className="flex max-h-full w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-[#232b38] bg-[#0e1116] shadow-2xl sm:rounded-2xl md:max-h-[92dvh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#232a3d] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-600/20 text-rose-400">
              <User className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Mi Perfil</h2>
              <p className="text-xs text-slate-400">
                Gestiona tus datos de cuenta y contraseña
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

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex-1 space-y-5 overflow-y-auto p-6">
          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}
          {success && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200">
              <Check className="h-4 w-4 text-emerald-400" />
              <span>{success}</span>
            </div>
          )}

          {/* Account & Personal Data */}
          <div className="space-y-3.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Datos del perfil
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  Usuario *
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-xl border border-[#252c40] bg-[#0a0d14] px-3 py-2 text-sm text-white focus:border-rose-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  Nombre visible *
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-xl border border-[#252c40] bg-[#0a0d14] px-3 py-2 text-sm text-white focus:border-rose-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  Correo electrónico
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="piloto@ejemplo.com"
                    className="w-full rounded-xl border border-[#252c40] bg-[#0a0d14] py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  Teléfono
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+34 600 000 000"
                    className="w-full rounded-xl border border-[#252c40] bg-[#0a0d14] py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-400">
                Ciudad / Taller / Circuito habitual
              </label>
              <div className="relative">
                <MapPin className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Ej. Madrid · Garaje propio"
                  className="w-full rounded-xl border border-[#252c40] bg-[#0a0d14] py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-400">
                Notas / Especialidad / Bio
              </label>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Ej. Restauración de clásicos BMW y mantenimiento de motos naked"
                className="w-full rounded-xl border border-[#252c40] bg-[#0a0d14] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Optional Password Change */}
          <div className="space-y-3 rounded-xl border border-[#22293d] bg-[#0c1018] p-4">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <KeyRound className="h-3.5 w-3.5 text-amber-400" />
              Cambiar contraseña (opcional)
            </h3>
            <p className="text-[11px] text-slate-500">
              Déjalo vacío si solo quieres actualizar tus datos de perfil.
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Contraseña actual"
                autoComplete="current-password"
                className="rounded-lg border border-[#252c40] bg-[#111623] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
              />
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Nueva (mín. 6)"
                autoComplete="new-password"
                className="rounded-lg border border-[#252c40] bg-[#111623] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
              />
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirmar nueva"
                autoComplete="new-password"
                className="rounded-lg border border-[#252c40] bg-[#111623] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-[#232a3d] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#252c40] px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              Cerrar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-5 py-2 text-sm font-semibold text-white hover:bg-orange-500 disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Guardar perfil
            </button>
          </div>

          {/* LOPD-GDD / RGPD Right to Erasure Section */}
          <div className="rounded-xl border border-red-500/30 bg-red-950/15 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-red-400" />
                <span className="text-xs font-semibold uppercase tracking-wider text-red-300">
                  Derecho de Supresión (LOPD-GDD / RGPD)
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowDeleteZone((prev) => !prev);
                  setDeleteError(null);
                }}
                className="text-xs font-medium text-red-400 hover:text-red-300 hover:underline"
              >
                {showDeleteZone ? "Ocultar" : "Eliminar mi cuenta y datos"}
              </button>
            </div>

            {showDeleteZone && (
              <div className="mt-3 space-y-3 border-t border-red-500/20 pt-3">
                <p className="text-xs leading-relaxed text-slate-300">
                  Conforme al <strong>Art. 17 del RGPD y la LOPD-GDD</strong>,
                  puedes solicitar la supresión definitiva e irreversible de tu
                  perfil. Se eliminarán permanentemente tus datos personales
                  (usuario, email, teléfono, ubicación, bio), todos tus
                  vehículos, checklists, fichas técnicas, recambios, libro de
                  mantenimiento, setups y la caché local de este dispositivo.
                </p>

                {deleteError && (
                  <div className="rounded-lg border border-red-500/40 bg-red-500/15 p-2.5 text-xs text-red-200">
                    {deleteError}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">
                      Escribe <code className="text-red-300">ELIMINAR</code> para confirmar
                    </label>
                    <input
                      type="text"
                      value={deleteConfirmText}
                      onChange={(e) => setDeleteConfirmText(e.target.value)}
                      placeholder="ELIMINAR"
                      className="w-full rounded-lg border border-red-500/30 bg-[#0b0d12] px-3 py-2 text-xs text-white placeholder-slate-600 focus:border-red-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">
                      Tu contraseña actual
                    </label>
                    <input
                      type="password"
                      value={deletePassword}
                      onChange={(e) => setDeletePassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-lg border border-red-500/30 bg-[#0b0d12] px-3 py-2 text-xs text-white placeholder-slate-600 focus:border-red-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={handleDeleteAccount}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-50"
                  >
                    {deleting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                    Suprimir cuenta definitivamente
                  </button>
                </div>
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
