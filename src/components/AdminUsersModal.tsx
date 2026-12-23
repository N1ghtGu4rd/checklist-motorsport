"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Database,
  KeyRound,
  Loader2,
  Shield,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";

interface AdminUserRow {
  id: string;
  username: string;
  displayName: string;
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
}

export function AdminUsersModal({
  open,
  currentUserId,
  storageMode,
  onClose,
}: AdminUsersModalProps) {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // New user form
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"user" | "admin">("user");
  const [creating, setCreating] = useState(false);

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
    }
  }, [open, loadUsers]);

  if (!open) return null;

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, displayName, password, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Error al crear usuario.");
        return;
      }
      setUsername("");
      setDisplayName("");
      setPassword("");
      setRole("user");
      setSuccess(`Usuario @${data.user.username} creado correctamente.`);
      await loadUsers();
    } finally {
      setCreating(false);
    }
  }

  async function handleChangePassword(user: AdminUserRow) {
    const nextPassword = window.prompt(
      `Nueva contraseña para @${user.username} (mínimo 6 caracteres):`
    );
    if (!nextPassword) return;
    setError(null);
    setSuccess(null);
    const res = await fetch(`/api/admin/users/${user.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: nextPassword }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "No se pudo cambiar la contraseña.");
    } else {
      setSuccess(`Contraseña de @${user.username} actualizada.`);
    }
  }

  async function handleToggleRole(user: AdminUserRow) {
    const nextRole = user.role === "admin" ? "user" : "admin";
    setError(null);
    setSuccess(null);
    const res = await fetch(`/api/admin/users/${user.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: nextRole }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "No se pudo cambiar el rol.");
    } else {
      await loadUsers();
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
      setSuccess(`Usuario @${user.username} eliminado.`);
      await loadUsers();
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#252c40] bg-[#111520] shadow-2xl">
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
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200">
              {success}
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
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Usuario (ej. carlos)"
                className="rounded-lg border border-[#252c40] bg-[#111623] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
              />
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Nombre visible (opcional)"
                className="rounded-lg border border-[#252c40] bg-[#111623] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
              />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Contraseña (mín. 6 caracteres)"
                className="rounded-lg border border-[#252c40] bg-[#111623] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
              />
              <div className="flex gap-2">
                <select
                  value={role}
                  onChange={(e) =>
                    setRole(e.target.value as "user" | "admin")
                  }
                  className="flex-1 rounded-lg border border-[#252c40] bg-[#111623] px-3 py-2 text-xs text-white focus:border-rose-500 focus:outline-none"
                >
                  <option value="user">Usuario estándar</option>
                  <option value="admin">Administrador</option>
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

          {/* Users Table */}
          <div>
            <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Usuarios registrados ({users.length})
            </h3>
            {loading ? (
              <div className="py-6 text-center text-xs text-slate-400">
                Cargando usuarios...
              </div>
            ) : (
              <div className="space-y-2">
                {users.map((u) => {
                  const isSelf = u.id === currentUserId;
                  return (
                    <div
                      key={u.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#21283b] bg-[#141928] px-4 py-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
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
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          {u.vehicleCount ?? 0} vehículos · {u.taskCount ?? 0} tareas
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleChangePassword(u)}
                          title="Cambiar contraseña"
                          className="inline-flex items-center gap-1 rounded-lg border border-[#2a334b] bg-[#0e121c] px-2.5 py-1.5 text-[11px] text-slate-300 hover:border-slate-500 hover:text-white"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          Clave
                        </button>
                        {!isSelf && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleToggleRole(u)}
                              title="Cambiar rol"
                              className="inline-flex items-center gap-1 rounded-lg border border-[#2a334b] bg-[#0e121c] px-2.5 py-1.5 text-[11px] text-slate-300 hover:border-slate-500 hover:text-white"
                            >
                              <Shield className="h-3.5 w-3.5" />
                              {u.role === "admin" ? "Hacer User" : "Hacer Admin"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(u)}
                              title="Eliminar usuario"
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-400"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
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
