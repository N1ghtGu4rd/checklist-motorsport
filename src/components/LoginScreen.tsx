"use client";

import { useState } from "react";
import { Loader2, Lock, ShieldCheck, User, Wrench } from "lucide-react";

export interface AuthenticatedUser {
  id: string;
  username: string;
  displayName: string;
  email?: string;
  phone?: string;
  location?: string;
  bio?: string;
  role: "admin" | "user";
}

interface LoginScreenProps {
  onSuccess: (user: AuthenticatedUser, storageMode: string) => void;
}

export function LoginScreen({ onSuccess }: LoginScreenProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const endpoint =
        mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { username, password }
          : { username, password, displayName };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo completar la operación.");
        return;
      }
      onSuccess(data.user, data.storageMode || "local-file");
    } catch {
      setError("Error de conexión con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-telemetry-grid flex min-h-screen flex-col items-center justify-center bg-[#07080a] px-4 py-10">
      <div className="w-full max-w-md">
        {/* Brand */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3.5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 shadow-xl shadow-orange-500/25 ring-1 ring-orange-400/30">
            <Wrench className="h-7 w-7 text-white" />
          </div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.28em] text-cyan-400">
            TELEMETRY GARAGE OS
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-white">
            PitCheck <span className="text-orange-500">Motorsport</span>
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Tu box digital para proyectos de coche y moto con IA
          </p>
        </div>

        {/* Auth Card */}
        <div className="overflow-hidden rounded-2xl border border-[#222936] bg-[#0e1116]/95 shadow-2xl backdrop-blur">
          <div className="grid grid-cols-2 border-b border-[#202733] bg-[#090b0f] p-1.5">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`rounded-xl py-2 text-xs font-semibold transition ${
                mode === "login"
                  ? "bg-[#181e28] text-white shadow"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError(null);
              }}
              className={`rounded-xl py-2 text-xs font-semibold transition ${
                mode === "register"
                  ? "bg-[#181e28] text-white shadow"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Crear cuenta
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 p-6">
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Usuario
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Ej. admin"
                  className="w-full rounded-xl border border-[#232b38] bg-[#080a0d] py-2.5 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none"
                />
              </div>
            </div>

            {mode === "register" && (
              <div>
                <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Nombre visible (opcional)
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Ej. Roberto"
                  className="w-full rounded-xl border border-[#232b38] bg-[#080a0d] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Contraseña
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-[#232b38] bg-[#080a0d] py-2.5 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 py-2.5 text-sm font-semibold text-white shadow-lg shadow-orange-600/25 transition hover:brightness-110 disabled:opacity-50"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === "login" ? "Entrar al garaje" : "Registrar y entrar"}
            </button>
          </form>

          {mode === "login" && (
            <div className="flex items-center gap-2 border-t border-[#1d2430] bg-[#0a0c10] px-6 py-3 text-[11px] text-slate-400">
              <ShieldCheck className="h-4 w-4 shrink-0 text-cyan-400" />
              <span>
                Admin inicial: <code className="text-slate-200">admin</code> /{" "}
                <code className="text-slate-200">admin123</code>
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
