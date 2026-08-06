"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CHANNELS, COMMERCIAL_STATES } from "@/lib/pipeline";
import type { Company, Activity } from "@/lib/types";

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
  return data;
}

function TierBadge({ tier }: { tier: string }) {
  const map: Record<string, string> = {
    high: "badge-ink",
    medium: "badge-slate",
    review: "badge-platinum",
    low: "badge-muted",
    irrelevant: "badge-muted",
    unscored: "badge-muted",
  };
  return <span className={`badge ${map[tier] || "badge-muted"}`}>{tier}</span>;
}

function VerdictBadge({ verdict }: { verdict: string | null }) {
  if (!verdict) return null;
  const map: Record<string, { cls: string; label: string }> = {
    si: { cls: "badge-ink", label: "sí" },
    quizas: { cls: "badge-platinum", label: "dudosa" },
    no: { cls: "badge-danger", label: "no" },
  };
  const v = map[verdict];
  if (!v) return null;
  return <span className={`badge ${v.cls}`}>{v.label}</span>;
}

function ActivityRow({
  activity,
  onUpdated,
  onDeleted,
}: {
  activity: Activity;
  onUpdated: (id: number, note: string, channel: string) => void;
  onDeleted: (id: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState(activity.note || "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function save() {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch(`/api/activities/${activity.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note, channel: activity.channel }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "No se pudo guardar.");
      }
      setEditing(false);
      // Se actualiza en el sitio, sin esperar a un refresco completo de la
      // página — es lo que hace notarse el cambio al instante.
      onUpdated(activity.id, note, activity.channel);
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  }

  async function remove() {
    if (!confirm("¿Borrar este registro?")) return;
    setBusy(true);
    setErr("");
    try {
      const res = await fetch(`/api/activities/${activity.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "No se pudo borrar.");
      }
      // Idem: se retira de la lista visible ahora mismo, no cuando (y si)
      // vuelva el servidor.
      onDeleted(activity.id);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="group flex items-start justify-between gap-2 py-0.5">
      {editing ? (
        <div className="flex gap-1 flex-1">
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="text-xs border border-line rounded px-1.5 py-0.5 flex-1"
          />
          <button onClick={save} disabled={busy} className="text-xs underline">
            Guardar
          </button>
          <button onClick={() => setEditing(false)} className="text-xs text-ink-soft">
            Cancelar
          </button>
        </div>
      ) : (
        <>
          <div>
            <span className="font-medium text-ink">{activity.channel}</span>
            {activity.note ? ` — ${activity.note}` : ""}{" "}
            <span className="text-ink-soft">{activity.created_at.slice(0, 10)}</span>
          </div>
          <div className="opacity-0 group-hover:opacity-100 transition-opacity flex gap-2 shrink-0">
            <button onClick={() => setEditing(true)} className="text-xs underline">
              editar
            </button>
            <button onClick={remove} className="text-xs text-danger underline">
              borrar
            </button>
          </div>
        </>
      )}
      {err && <span className="text-xs text-danger">{err}</span>}
    </div>
  );
}

export default function CompanyCard({
  company,
  activities,
  emails,
  due,
}: {
  company: Company;
  activities: Activity[];
  emails?: string[];
  due?: boolean;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [channel, setChannel] = useState("llamada");
  const [note, setNote] = useState("");
  const [state, setState] = useState(company.commercial_status);
  const [nextAction, setNextAction] = useState(company.next_action_at || "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [localActivities, setLocalActivities] = useState(activities);
  // Guarda qué array de props vimos la última vez, para poder detectar
  // durante el render (no en un efecto) cuando router.refresh() trae datos
  // nuevos del servidor. Es el patrón que React recomienda para "derivar
  // estado a partir de props que cambian" sin caer en un useEffect que
  // dispare un render en cascada.
  const [prevActivities, setPrevActivities] = useState(activities);
  if (activities !== prevActivities) {
    setPrevActivities(activities);
    setLocalActivities(activities);
  }

  function handleActivityUpdated(id: number, note: string, channel: string) {
    setLocalActivities((prev) => prev.map((a) => (a.id === id ? { ...a, note, channel } : a)));
    refresh();
  }

  function handleActivityDeleted(id: number) {
    setLocalActivities((prev) => prev.filter((a) => a.id !== id));
    refresh();
  }

  function refresh() {
    startTransition(() => router.refresh());
  }

  async function registrar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const optimistic: Activity = {
      id: -Date.now(),
      company_id: company.id,
      channel,
      outcome: null,
      note,
      created_at: new Date().toISOString(),
    };
    setLocalActivities((prev) => [optimistic, ...prev]);
    try {
      await postJson(`/api/companies/${company.id}/activity`, { channel, note });
      setNote("");
      refresh();
    } catch (e) {
      setError((e as Error).message);
      setLocalActivities((prev) => prev.filter((a) => a.id !== optimistic.id));
    }
    setBusy(false);
  }

  async function cambiarEstado(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await postJson(`/api/companies/${company.id}/state`, {
        state,
        next_action_at: nextAction || null,
      });
      refresh();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }

  async function veredicto(v: "si" | "no" | "quizas") {
    setError("");
    setBusy(true);
    const next = company.verdict === v ? null : v; // tocar el activo lo desasigna
    try {
      await postJson(`/api/companies/${company.id}/verdict`, { verdict: next });
      refresh();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }

  const signals = company.signals || {};
  const reviewNote = signals.review_note;

  return (
    <div
      className={`border rounded-xl p-4 mb-3 bg-white shadow-sm h-full min-h-[190px] flex flex-col ${
        due ? "border-danger border-l-4" : "border-line"
      }`}
    >
      <div className="flex items-center gap-2 flex-wrap">
        <h3 className="font-semibold text-ink">{company.name}</h3>
        <TierBadge tier={company.tier} />
        <VerdictBadge verdict={company.verdict} />
      </div>
      <div className="text-xs text-ink-soft mt-1 flex gap-3 flex-wrap">
        <span>score {company.score}</span>
        {company.city && <span>{company.city}</span>}
        {company.phone && (
          <a href={`tel:${company.phone}`} className="text-slate underline">
            {company.phone}
          </a>
        )}
        {emails && emails.length > 0 && (
          <a href={`mailto:${emails[0]}`} className="text-slate underline">
            {emails[0]}
            {emails.length > 1 ? ` (+${emails.length - 1})` : ""}
          </a>
        )}
        {company.website && (
          <a href={company.website} target="_blank" rel="noopener" className="text-slate underline">
            web
          </a>
        )}
        {signals.instagram && (
          <a href={signals.instagram} target="_blank" rel="noopener" className="text-slate underline">
            instagram
          </a>
        )}
        {company.next_action_at && (
          <span className="font-semibold text-ink">rehacer el {company.next_action_at}</span>
        )}
      </div>

      {reviewNote && (
        <div className="text-xs text-ink border-l-2 border-line pl-2 mt-2 bg-platinum/40 py-1">
          ! {reviewNote}
        </div>
      )}

      {signals.motivos && (
        <details className="mt-2 text-xs">
          <summary className="cursor-pointer text-slate underline">Ver por qué (desglose de puntuación)</summary>
          <ul className="mt-1.5 pl-3 border-l-2 border-line space-y-0.5 text-ink-soft">
            {String(signals.motivos)
              .split(" / ")
              .filter(Boolean)
              .map((reason, i) => (
                <li key={i}>{reason}</li>
              ))}
          </ul>
        </details>
      )}

      <div className="flex flex-wrap gap-2 mt-3 items-center">
        <form onSubmit={registrar} className="flex gap-1 items-center">
          <select
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
            className="text-xs border border-line rounded px-2 py-1"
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
            className="text-xs border border-line rounded px-2 py-1 w-40"
          />
          <button
            type="submit"
            disabled={busy}
            className="text-xs border border-ink rounded px-2 py-1 disabled:opacity-40 hover:bg-paper transition-colors"
          >
            Registrar
          </button>
        </form>

        <form onSubmit={cambiarEstado} className="flex gap-1 items-center">
          <select
            value={state}
            onChange={(e) => setState(e.target.value)}
            className="text-xs border border-line rounded px-2 py-1"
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
              className="text-xs border border-line rounded px-2 py-1"
            />
          )}
          <button
            type="submit"
            disabled={busy}
            className="text-xs border border-ink rounded px-2 py-1 disabled:opacity-40 hover:bg-paper transition-colors"
          >
            Estado
          </button>
        </form>

        <div className="flex gap-1">
          <button
            onClick={() => veredicto("si")}
            disabled={busy}
            className={`text-xs border rounded px-2 py-1 disabled:opacity-40 transition-colors ${
              company.verdict === "si" ? "bg-ink text-white border-ink" : "border-line hover:bg-paper"
            }`}
          >
            Sí
          </button>
          <button
            onClick={() => veredicto("quizas")}
            disabled={busy}
            className={`text-xs border rounded px-2 py-1 disabled:opacity-40 transition-colors ${
              company.verdict === "quizas" ? "bg-ink text-white border-ink" : "border-line hover:bg-paper"
            }`}
          >
            Dudosa
          </button>
          <button
            onClick={() => veredicto("no")}
            disabled={busy}
            className={`text-xs border rounded px-2 py-1 disabled:opacity-40 transition-colors ${
              company.verdict === "no" ? "bg-ink text-white border-ink" : "border-line hover:bg-paper"
            }`}
          >
            No
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-2 text-xs text-danger border border-danger/30 bg-danger/5 rounded px-2 py-1">
          {error}
        </div>
      )}

      {localActivities.length > 0 && (
        <details className="mt-3 text-xs">
          <summary className="cursor-pointer text-slate underline">
            Ver historial ({localActivities.length})
          </summary>
          <div className="mt-1.5 border-l-2 border-line pl-3 text-ink-soft space-y-0.5">
            {localActivities.slice(0, 6).map((a) => (
              <ActivityRow
                key={a.id}
                activity={a}
                onUpdated={handleActivityUpdated}
                onDeleted={handleActivityDeleted}
              />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
