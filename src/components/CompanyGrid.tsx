"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import CompanyCard from "./CompanyCard";
import { COMMERCIAL_STATES } from "@/lib/pipeline";
import type { Company, Activity } from "@/lib/types";

export default function CompanyGrid({
  companies,
  activities,
  emails,
  due,
}: {
  companies: Company[];
  activities: Record<number, Activity[]>;
  emails?: Record<number, string[]>;
  due?: boolean;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);

  function toggle(id: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function clear() {
    setSelected(new Set());
  }

  async function apply(action: "state" | "verdict", value: string | null) {
    if (selected.size === 0 || busy) return;
    setBusy(true);
    try {
      await fetch("/api/companies/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [...selected], action, value }),
      });
    } finally {
      setBusy(false);
      clear();
      router.refresh();
    }
  }

  return (
    <div>
      {selected.size > 0 && (
        <div className="sticky top-2 z-10 mb-3 flex items-center gap-2 flex-wrap bg-ink text-white rounded-lg px-3 py-2 text-xs shadow-md">
          <span className="font-semibold shrink-0">{selected.size} seleccionadas</span>

          <select
            disabled={busy}
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) apply("state", e.target.value);
              e.target.value = "";
            }}
            className="text-ink rounded px-1.5 py-1 text-xs"
          >
            <option value="">Cambiar estado a…</option>
            {COMMERCIAL_STATES.map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>

          <span className="opacity-60">|</span>

          <button disabled={busy} onClick={() => apply("verdict", "si")} className="underline disabled:opacity-40">
            Sí
          </button>
          <button disabled={busy} onClick={() => apply("verdict", "quizas")} className="underline disabled:opacity-40">
            Dudosa
          </button>
          <button disabled={busy} onClick={() => apply("verdict", "no")} className="underline disabled:opacity-40">
            No
          </button>
          <button disabled={busy} onClick={() => apply("verdict", null)} className="underline disabled:opacity-40 opacity-70">
            Quitar veredicto
          </button>

          <button onClick={clear} disabled={busy} className="ml-auto underline opacity-80 disabled:opacity-40">
            Cancelar selección
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
        {companies.map((c) => (
          <div key={c.id} className="flex gap-2">
            <input
              type="checkbox"
              checked={selected.has(c.id)}
              onChange={() => toggle(c.id)}
              title="Seleccionar"
              className="mt-4 self-start shrink-0 w-4 h-4"
            />
            <div className="flex-1 min-w-0 h-full">
              <CompanyCard
                company={c}
                activities={activities[c.id] || []}
                emails={emails?.[c.id]}
                due={due}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
