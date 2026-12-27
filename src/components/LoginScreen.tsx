"use client";

import { useState } from "react";
import { ArrowRight, Loader2, Lock, User } from "lucide-react";
import { PitCheckLogo } from "./PitCheckLogo";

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
    <div className="bg-paddock-mesh flex min-h-[100dvh] flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        {/* Brand Header */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex justify-center">
            <PitCheckLogo className="h-16 w-16 drop-shadow-[0_12px_30px_rgba(163,230,53,0.18)]" />
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-lime-400/30 bg-lime-400/10 px-3 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-lime-300">
            APEX PADDOCK OS
          </span>
          <h1 className="mt-2.5 text-3xl font-black tracking-tight text-white">
            PitCheck <span className="text-lime-400">Motorsport</span>
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Control integral de taller, telemetría y proyectos IA
          </p>
        </div>

        {/* Glass Auth Card */}
        <div className="glass-panel overflow-hidden rounded-3xl shadow-2xl">
          <div className="grid grid-cols-2 border-b border-white/[0.07] bg-black/40 p-1.5">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`rounded-2xl py-2.5 text-xs font-bold uppercase tracking-wider transition ${
                mode === "login"
                  ? "bg-lime-400 text-black shadow"
                  : "text-slate-400 hover:text-white"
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
              className={`rounded-2xl py-2.5 text-xs font-bold uppercase tracking-wider transition ${
                mode === "register"
                  ? "bg-lime-400 text-black shadow"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Crear cuenta
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 p-6">
            <div>
              <label className="mb-1.5 block font-mono text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                Usuario
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Tu usuario"
                  className="w-full rounded-2xl border border-white/10 bg-black/50 py-2.5 pl-10 pr-3.5 text-sm text-white placeholder-slate-500 focus:border-lime-400 focus:outline-none"
                />
              </div>
            </div>

            {mode === "register" && (
              <div>
                <label className="mb-1.5 block font-mono text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                  Nombre visible (opcional)
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Ej. Roberto"
                  className="w-full rounded-2xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-lime-400 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="mb-1.5 block font-mono text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                Contraseña
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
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
                  className="w-full rounded-2xl border border-white/10 bg-black/50 py-2.5 pl-10 pr-3.5 text-sm text-white placeholder-slate-500 focus:border-lime-400 focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-2xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-lime-400 py-3 text-sm font-extrabold text-black shadow-lg shadow-lime-400/20 transition hover:bg-lime-300 disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <span>
                    {mode === "login" ? "Entrar al Paddock" : "Crear cuenta y entrar"}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
