"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CHANNELS } from "@/lib/pipeline";
import { COMMERCIAL_STATES } from "@/lib/pipeline";
import type { Company, Activity } from "@/lib/types";

export default function CompanyCard({
  company,
  activities,
  due,
}: {
  company: Company;
  activities: Activity[];
  due?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [channel, setChannel] = useState("llamada");
  const [note, setNote] = useState("");
  const [state, setState] = useState(company.commercial_status);
  const [nextAction, setNextAction] = useState(company.next_action_at || "");

  function refresh() {
    startTransition(() => router.refresh());
  }

  async function registrar(e: React.FormEvent) {
    e.preventDefault();
    await fetch(`/api/companies/${company.id}/activity`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ channel, note }),
    });
    setNote("");
    refresh();
  }

  async function cambiarEstado(e: React.FormEvent) {
    e.preventDefault();
    await fetch(`/api/companies/${company.id}/state`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state, next_action_at: nextAction || null }),
    });
    refresh();
  }

  async function veredicto(v: "si" | "no" | "quizas") {
    await fetch(`/api/companies/${company.id}/verdict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ verdict: v }),
    });
    refresh();
  }

  const signals = company.signals || {};
  const reviewNote = signals.review_note;
  const badgeColor =
    company.verdict === "si"
      ? "bg-emerald-800"
      : company.verdict === "no"
      ? "bg-red-800"
      : company.verdict === "quizas"
      ? "bg-amber-700"
      : "";

  return (
    <div
      className={`border rounded p-4 mb-3 ${
        due ? "border-red-800 border-l-4" : "border-neutral-300"
      }`}
    >
      <div className="flex items-center gap-2">
        <h3 className="font-semibold">{company.name}</h3>
        {company.verdict && (
          <span className={`text-[10px] uppercase tracking-wide text-white px-2 py-0.5 rounded ${badgeColor}`}>
            {company.verdict}
          </span>
        )}
      </div>
      <div className="text-xs text-neutral-500 mt-1 flex gap-3 flex-wrap">
        <span>score {company.score}</span>
        <span>{company.tier}</span>
        {company.city && <span>{company.city}</span>}
        {company.phone && (
          <a href={`tel:${company.phone}`} className="text-sky-800">
            {company.phone}
          </a>
        )}
        {company.website && (
          <a href={company.website} target="_blank" rel="noopener" className="text-sky-800">
            web
          </a>
        )}
        {signals.instagram && (
          <a href={signals.instagram} target="_blank" rel="noopener" className="text-sky-800">
            instagram
          </a>
        )}
        {company.next_action_at && (
          <span className="font-semibold">rehacer el {company.next_action_at}</span>
        )}
      </div>

      {reviewNote && (
        <div className="text-xs text-amber-800 border-l-2 border-amber-700 pl-2 mt-2">
          ! {reviewNote}
        </div>
      )}

      <div className="flex flex-wrap gap-2 mt-3 items-center">
        <form onSubmit={registrar} className="flex gap-1 items-center">
          <select
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
            className="text-xs border border-neutral-300 rounded px-2 py-1"
          >
            {CHANNELS.map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="qué pasó"
            className="text-xs border border-neutral-300 rounded px-2 py-1 w-40"
          />
          <button type="submit" className="text-xs border border-neutral-900 rounded px-2 py-1">
            Registrar
          </button>
        </form>

        <form onSubmit={cambiarEstado} className="flex gap-1 items-center">
          <select
            value={state}
            onChange={(e) => setState(e.target.value)}
            className="text-xs border border-neutral-300 rounded px-2 py-1"
          >
            {COMMERCIAL_STATES.map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          {state === "seguimiento" && (
            <input
              type="date"
              value={nextAction}
              onChange={(e) => setNextAction(e.target.value)}
              className="text-xs border border-neutral-300 rounded px-2 py-1"
            />
          )}
          <button type="submit" className="text-xs border border-neutral-900 rounded px-2 py-1">
            Estado
          </button>
        </form>

        <div className="flex gap-1">
          <button onClick={() => veredicto("si")} className="text-xs border rounded px-2 py-1">
            Sí
          </button>
          <button onClick={() => veredicto("quizas")} className="text-xs border rounded px-2 py-1">
            Dudosa
          </button>
          <button onClick={() => veredicto("no")} className="text-xs border rounded px-2 py-1">
            No
          </button>
        </div>
      </div>

      {activities.length > 0 && (
        <div className="mt-3 border-l-2 border-neutral-200 pl-3 text-xs text-neutral-600 space-y-1">
          {activities.slice(0, 4).map((a) => (
            <div key={a.id}>
              <span className="font-medium text-neutral-800">{a.channel}</span>
              {a.note ? ` — ${a.note}` : ""}{" "}
              <span className="text-neutral-400">{a.created_at.slice(0, 10)}</span>
            </div>
          ))}
        </div>
      )}

      {pending && <div className="text-[10px] text-neutral-400 mt-1">actualizando…</div>}
    </div>
  );
}
