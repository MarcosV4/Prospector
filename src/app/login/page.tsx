"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    setLoading(false);
    if (res.ok) {
      router.push(params.get("next") || "/");
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "No se pudo entrar.");
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full max-w-sm border border-line rounded p-8 bg-white"
    >
      <h1 className="text-sm font-semibold tracking-wide uppercase mb-6">
        Prospector
      </h1>
      <label className="block text-xs uppercase tracking-wide text-ink-soft mb-2">
        Contraseña
      </label>
      <input
        type="password"
        autoFocus
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        className="w-full border border-line rounded px-3 py-2 mb-4"
      />
      {error && <p className="text-sm text-danger mb-4">{error}</p>}
      <button
        type="submit"
        disabled={loading}
        className="w-full bg-ink text-white rounded py-2 text-sm uppercase tracking-wide disabled:opacity-50"
      >
        {loading ? "Entrando..." : "Entrar"}
      </button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-paper">
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
