"use client";

import Link from "next/link";
import Logo from "@/app/_components/Logo";
import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { useRouter } from "next/navigation";
import { rutaInterna } from "@/lib/utils/ruta-interna";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const router = useRouter();
  const supabase = createClient();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setMessage(error.code === "invalid_credentials" || /invalid login/i.test(error.message) ? "Correo o contraseña incorrectos." : "No se pudo iniciar sesión. Intenta de nuevo.");
    } else {
      router.push(rutaInterna(new URLSearchParams(window.location.search).get("next")));
      router.refresh();
    }

    setLoading(false);
  }

  return (
    <div className="min-h-screen bg-[#050508] flex items-center justify-center px-4">
      <div className="w-full max-w-sm flex flex-col gap-6">
        <div>
          <Link href="/" aria-label="Nasus, inicio" className="mb-8 inline-block">
            <Logo height={38} tone="dark" />
          </Link>
          <h1 className="text-2xl font-semibold text-white tracking-tight mt-4">
            Iniciar sesión
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            Accede a tu cuenta para continuar.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-zinc-400 font-mono">
              Correo electrónico
            </label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-10 px-3 rounded-lg border border-zinc-800 bg-zinc-900 text-sm text-white outline-none focus:ring-2 focus:ring-[#c4a882]/50 focus:border-[#c4a882]/50 transition-shadow placeholder:text-zinc-700"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-zinc-400 font-mono">
              Contraseña
            </label>
            <input
              type="password"
              required
              minLength={6}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-10 px-3 rounded-lg border border-zinc-800 bg-zinc-900 text-sm text-white outline-none focus:ring-2 focus:ring-[#c4a882]/50 focus:border-[#c4a882]/50 transition-shadow placeholder:text-zinc-700"
            />
          </div>

          {message && (
            <p role="alert" className="text-sm font-mono text-red-400">{message}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="h-11 rounded-xl bg-[#c4a882] text-[#050508] text-sm font-mono font-bold transition-colors hover:bg-[#d4b892] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? "Cargando…" : "Iniciar sesión"}
          </button>
        </form>

        <p className="text-sm text-center text-zinc-600 font-mono">
          ¿Necesitas acceso?{" "}
          <Link href="/#contacto" className="text-[#c4a882] hover:text-[#d4b892] transition-colors">
            Escríbenos
          </Link>
        </p>
      </div>
    </div>
  );
}
