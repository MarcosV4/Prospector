"use client";

import { useState } from "react";

type Result = { total: number; created: number; updated: number; errors: string[] } | null;

export default function ImportarPage() {
  const [industry, setIndustry] = useState("coffee");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result>(null);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setLoading(true);
    setError("");
    setResult(null);

    const form = new FormData();
    form.append("file", file);
    form.append("industry", industry);

    const res = await fetch("/api/import", { method: "POST", body: form });
    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(data.error || "Algo falló al importar.");
      return;
    }
    setResult(data);
  }

  return (
    <div className="max-w-xl mx-auto py-12 px-6">
      <h1 className="text-lg font-semibold mb-2">Cargar resultados</h1>
      <p className="text-sm text-neutral-600 mb-8">
        Sube el CSV que genera <code>VALIDAR.bat</code> en tu ordenador (carpeta{" "}
        <code>data/revision_*.csv</code>). Las empresas nuevas se añaden. Las que ya
        existan solo actualizan su puntuación — el estado comercial y las llamadas
        registradas no se tocan.
      </p>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="block text-xs uppercase tracking-wide text-neutral-500 mb-2">
            Herramienta
          </label>
          <select
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            className="border border-neutral-300 rounded px-3 py-2 w-full"
          >
            <option value="coffee">Café</option>
            <option value="viales">Viales</option>
          </select>
        </div>

        <div>
          <label className="block text-xs uppercase tracking-wide text-neutral-500 mb-2">
            Fichero CSV
          </label>
          <input
            type="file"
            accept=".csv"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="block w-full text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={!file || loading}
          className="bg-neutral-900 text-white rounded px-4 py-2 text-sm uppercase tracking-wide disabled:opacity-50"
        >
          {loading ? "Cargando..." : "Cargar"}
        </button>
      </form>

      {error && (
        <div className="mt-6 border border-red-300 bg-red-50 text-red-800 text-sm rounded px-4 py-3">
          {error}
        </div>
      )}

      {result && (
        <div className="mt-6 border border-neutral-300 rounded px-4 py-3 text-sm">
          <div>Filas leídas: <b>{result.total}</b></div>
          <div>Empresas nuevas: <b>{result.created}</b></div>
          <div>Empresas actualizadas: <b>{result.updated}</b></div>
          {result.errors.length > 0 && (
            <div className="mt-3 text-red-700">
              <div className="font-semibold mb-1">Algunas filas fallaron:</div>
              {result.errors.map((e, i) => (
                <div key={i}>{e}</div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
