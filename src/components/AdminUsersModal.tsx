"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Check,
  Database,
  Edit3,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { AuthenticatedUser } from "./LoginScreen";

interface AdminUserRow {
  id: string;
  username: string;
  displayName: string;
  email: string;
  phone: string;
  location: string;
  bio: string;
  role: "admin" | "user";
  createdAt: string;
  vehicleCount?: number;
  taskCount?: number;
}

interface AdminUsersModalProps {
  open: boolean;
  currentUserId: string;
  storageMode: string;
  onClose: () => void;
  onSelfUpdated?: (user: AuthenticatedUser) => void;
}

export function AdminUsersModal({
  open,
  currentUserId,
  storageMode,
  onClose,
  onSelfUpdated,
}: AdminUsersModalProps) {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Create user form
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [location, setLocation] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"user" | "admin">("user");
  const [creating, setCreating] = useState(false);

  // Full inline edit state for any user
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editUsername, setEditUsername] = useState("");
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editLocation, setEditLocation] = useState("");
  const [editBio, setEditBio] = useState("");
  const [editRole, setEditRole] = useState<"user" | "admin">("user");
  const [editPassword, setEditPassword] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/users");
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudieron cargar los usuarios.");
      } else {
        setUsers(data.users ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      loadUsers();
      setSuccess(null);
      setEditingId(null);
    }
  }, [open, loadUsers]);

  if (!open) return null;

  function startEdit(u: AdminUserRow) {
    setEditingId(u.id);
    setEditUsername(u.username);
    setEditDisplayName(u.displayName);
    setEditEmail(u.email ?? "");
    setEditPhone(u.phone ?? "");
    setEditLocation(u.location ?? "");
    setEditBio(u.bio ?? "");
    setEditRole(u.role);
    setEditPassword("");
    setError(null);
    setSuccess(null);
  }

  async function handleSaveEdit(e: React.FormEvent, userId: string) {
    e.preventDefault();
    setSavingEdit(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: editUsername,
          displayName: editDisplayName,
          email: editEmail,
          phone: editPhone,
          location: editLocation,
          bio: editBio,
          role: editRole,
          ...(editPassword ? { password: editPassword } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo actualizar el usuario.");
        return;
      }
      if (userId === currentUserId && data.user && onSelfUpdated) {
        onSelfUpdated(data.user);
      }
      setEditingId(null);
      setSuccess(`Datos de @${data.user?.username || editUsername} actualizados.`);
      await loadUsers();
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          displayName,
          email,
          location,
          password,
          role,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Error al crear usuario.");
        return;
      }
      setUsername("");
      setDisplayName("");
      setEmail("");
      setLocation("");
      setPassword("");
      setRole("user");
      setSuccess(`Usuario @${data.user.username} creado correctamente.`);
      await loadUsers();
    } finally {
      setCreating(false);
    }
  }

  async function handleDeleteUser(user: AdminUserRow) {
    if (
      !window.confirm(
        `¿Eliminar definitivamente al usuario @${user.username} y todos sus vehículos y checklists?`
      )
    ) {
      return;
    }
    setError(null);
    setSuccess(null);
    const res = await fetch(`/api/admin/users/${user.id}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "No se pudo eliminar el usuario.");
    } else {
      if (editingId === user.id) setEditingId(null);
      setSuccess(`Usuario @${user.username} eliminado.`);
      await loadUsers();
    }
  }

  return (
    <div className="fixed inset-x-0 top-0 bottom-[62px] z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4 md:bottom-0">
      <div className="flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-[#232b38] bg-[#0e1116] shadow-2xl sm:rounded-2xl md:max-h-[92dvh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#232a3d] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-600/20 text-rose-400">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                Panel de Administración de Usuarios
              </h2>
              <p className="flex items-center gap-1.5 text-xs text-slate-400">
                <Database className="h-3 w-3 text-emerald-400" />
                {storageMode === "postgres"
                  ? "Base de datos PostgreSQL conectada (persistente)"
                  : storageMode === "memory"
                    ? "Modo temporal en Vercel (añade DATABASE_URL para persistencia)"
                    : "Almacenamiento local JSON (desarrollo)"}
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

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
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

          {/* Create User Form */}
          <form
            onSubmit={handleCreateUser}
            className="rounded-xl border border-[#232a3d] bg-[#0c1018] p-4"
          >
            <h3 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <UserPlus className="h-3.5 w-3.5 text-rose-400" />
              Crear nuevo usuario
            </h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Usuario * (ej. carlos)"
                className="rounded-lg border border-[#252c40] bg-[#111623] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
              />
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Nombre visible"
                className="rounded-lg border border-[#252c40] bg-[#111623] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
              />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email (opcional)"
                className="rounded-lg border border-[#252c40] bg-[#111623] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
              />
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Ciudad / Taller (opcional)"
                className="rounded-lg border border-[#252c40] bg-[#111623] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
              />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Contraseña * (mín. 6)"
                className="rounded-lg border border-[#252c40] bg-[#111623] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
              />
              <div className="flex gap-2">
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as "user" | "admin")}
                  className="flex-1 rounded-lg border border-[#252c40] bg-[#111623] px-3 py-2 text-xs text-white focus:border-rose-500 focus:outline-none"
                >
                  <option value="user">Usuario</option>
                  <option value="admin">Admin</option>
                </select>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                >
                  {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Crear
                </button>
              </div>
            </div>
          </form>

          {/* Users List */}
          <div>
            <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Usuarios registrados ({users.length})
            </h3>
            {loading ? (
              <div className="py-6 text-center text-xs text-slate-400">
                Cargando usuarios...
              </div>
            ) : (
              <div className="space-y-2.5">
                {users.map((u) => {
                  const isSelf = u.id === currentUserId;
                  const isEditing = editingId === u.id;
                  return (
                    <div
                      key={u.id}
                      className="rounded-xl border border-[#21283b] bg-[#141928] p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-white">
                              {u.displayName}
                            </span>
                            <span className="font-mono text-xs text-slate-400">
                              @{u.username}
                            </span>
                            <span
                              className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                                u.role === "admin"
                                  ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
                                  : "border-slate-600/40 bg-slate-700/30 text-slate-300"
                              }`}
                            >
                              {u.role}
                            </span>
                            {isSelf && (
                              <span className="text-[10px] text-emerald-400">
                                (tú)
                              </span>
                            )}
                          </div>

                          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                            <span>
                              {u.vehicleCount ?? 0} vehículos · {u.taskCount ?? 0} tareas
                            </span>
                            {u.email && (
                              <span className="inline-flex items-center gap-1 text-slate-300">
                                <Mail className="h-3 w-3 text-slate-500" />
                                {u.email}
                              </span>
                            )}
                            {u.phone && (
                              <span className="inline-flex items-center gap-1 text-slate-300">
                                <Phone className="h-3 w-3 text-slate-500" />
                                {u.phone}
                              </span>
                            )}
                            {u.location && (
                              <span className="inline-flex items-center gap-1 text-slate-300">
                                <MapPin className="h-3 w-3 text-slate-500" />
                                {u.location}
                              </span>
                            )}
                          </div>
                          {u.bio && (
                            <p className="mt-1 text-[11px] text-slate-400">
                              {u.bio}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              isEditing ? setEditingId(null) : startEdit(u)
                            }
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition ${
                              isEditing
                                ? "border-rose-500/50 bg-rose-500/15 text-rose-200"
                                : "border-[#2a334b] bg-[#0e121c] text-slate-200 hover:border-slate-500 hover:text-white"
                            }`}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            {isEditing ? "Cerrar" : "Editar datos"}
                          </button>

                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(u)}
                              title="Eliminar usuario"
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-400"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Full Inline User Editor */}
                      {isEditing && (
                        <form
                          onSubmit={(e) => handleSaveEdit(e, u.id)}
                          className="mt-4 space-y-3 border-t border-[#252d43] pt-4"
                        >
                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            <div>
                              <label className="mb-1 block text-[11px] text-slate-400">
                                Usuario *
                              </label>
                              <input
                                type="text"
                                required
                                value={editUsername}
                                onChange={(e) => setEditUsername(e.target.value)}
                                className="w-full rounded-lg border border-[#252c40] bg-[#0b0e16] px-3 py-1.5 text-xs text-white focus:border-rose-500 focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] text-slate-400">
                                Nombre visible *
                              </label>
                              <input
                                type="text"
                                required
                                value={editDisplayName}
                                onChange={(e) =>
                                  setEditDisplayName(e.target.value)
                                }
                                className="w-full rounded-lg border border-[#252c40] bg-[#0b0e16] px-3 py-1.5 text-xs text-white focus:border-rose-500 focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] text-slate-400">
                                Email
                              </label>
                              <input
                                type="email"
                                value={editEmail}
                                onChange={(e) => setEditEmail(e.target.value)}
                                placeholder="correo@ejemplo.com"
                                className="w-full rounded-lg border border-[#252c40] bg-[#0b0e16] px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] text-slate-400">
                                Teléfono
                              </label>
                              <input
                                type="tel"
                                value={editPhone}
                                onChange={(e) => setEditPhone(e.target.value)}
                                placeholder="+34 600 000 000"
                                className="w-full rounded-lg border border-[#252c40] bg-[#0b0e16] px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] text-slate-400">
                                Ciudad / Taller
                              </label>
                              <input
                                type="text"
                                value={editLocation}
                                onChange={(e) => setEditLocation(e.target.value)}
                                placeholder="Madrid"
                                className="w-full rounded-lg border border-[#252c40] bg-[#0b0e16] px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] text-slate-400">
                                Rol
                              </label>
                              <select
                                value={editRole}
                                disabled={isSelf}
                                onChange={(e) =>
                                  setEditRole(
                                    e.target.value as "user" | "admin"
                                  )
                                }
                                className="w-full rounded-lg border border-[#252c40] bg-[#0b0e16] px-3 py-1.5 text-xs text-white focus:border-rose-500 focus:outline-none disabled:opacity-50"
                              >
                                <option value="user">Usuario estándar</option>
                                <option value="admin">Administrador</option>
                              </select>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            <div>
                              <label className="mb-1 block text-[11px] text-slate-400">
                                Bio / Notas
                              </label>
                              <input
                                type="text"
                                value={editBio}
                                onChange={(e) => setEditBio(e.target.value)}
                                placeholder="Notas sobre el usuario..."
                                className="w-full rounded-lg border border-[#252c40] bg-[#0b0e16] px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] text-slate-400">
                                Nueva contraseña (dejar vacío para no cambiar)
                              </label>
                              <input
                                type="password"
                                minLength={6}
                                value={editPassword}
                                onChange={(e) => setEditPassword(e.target.value)}
                                placeholder="••••••••"
                                className="w-full rounded-lg border border-[#252c40] bg-[#0b0e16] px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
                              />
                            </div>
                          </div>

                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="rounded-lg border border-[#252c40] px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
                            >
                              Cancelar
                            </button>
                            <button
                              type="submit"
                              disabled={savingEdit}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                            >
                              {savingEdit && (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              )}
                              Guardar cambios
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
