import Link from "next/link";
import { getDashboardSummary, getCityBreakdown, getEvolutionOverTime } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const revalidate = 0;

const INDUSTRY_LABELS: Record<string, string> = { coffee: "Café", viales: "Viales" };

const TIER_LABELS: Record<string, string> = {
  high: "Alta",
  medium: "Media",
  review: "Revisar",
  low: "Baja",
  irrelevant: "No relevante",
  unscored: "Sin puntuar",
};

const STATE_LABELS: Record<string, string> = {
  pendiente: "Pendiente",
  contactado: "Contactado",
  seguimiento: "Seguimiento",
  interesado: "Interesado",
  cliente: "Cliente",
  descartado: "Descartado",
};

function Bar({
  label,
  value,
  total,
  colorClass,
}: {
  label: string;
  value: number;
  total: number;
  colorClass: string;
}) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div className="flex items-center gap-2 text-xs">
      <div className="w-24 text-ink-soft shrink-0">{label}</div>
      <div className="flex-1 bg-paper border border-line rounded h-4 overflow-hidden">
        <div className={`h-full ${colorClass}`} style={{ width: `${pct}%` }} />
      </div>
      <div className="w-20 text-right text-ink shrink-0">
        {value} ({pct}%)
      </div>
    </div>
  );
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ industry?: string; days?: string }>;
}) {
  const sp = await searchParams;
  const industry = sp.industry || "coffee";
  const days = sp.days ? parseInt(sp.days, 10) : 30;

  const [summary, cities, evolution] = await Promise.all([
    getDashboardSummary(industry),
    getCityBreakdown(industry),
    getEvolutionOverTime(industry, days),
  ]);

  return (
    <div className="max-w-4xl mx-auto py-8 px-6">
      <div className="flex items-center justify-between mb-6 flex-wrap gap-2">
        <h1 className="text-lg font-semibold text-ink">
          Dashboard — {INDUSTRY_LABELS[industry] || industry}
        </h1>
        <div className="flex gap-3 text-xs">
          <Link href="/" className="text-ink-soft hover:text-ink">
            ← Cambiar herramienta
          </Link>
          <Link href={`/trabajar?industry=${industry}`} className="text-slate underline">
            Ir a Trabajar
          </Link>
          <Link href={`/empresas?industry=${industry}`} className="text-slate underline">
            Ver puntuación
          </Link>
        </div>
      </div>

      <div className="flex gap-2 mb-6">
        {Object.entries(INDUSTRY_LABELS).map(([key, label]) => (
          <Link
            key={key}
            href={`/dashboard?industry=${key}`}
            className={`text-xs uppercase tracking-wide px-3 py-1.5 border rounded ${
              industry === key ? "bg-ink text-white border-ink" : "border-line text-ink-soft bg-white"
            }`}
          >
            {label}
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div className="border border-line rounded-xl p-4 bg-white">
          <h2 className="text-xs uppercase tracking-wide text-ink-soft mb-3">Por nivel (tier)</h2>
          <div className="space-y-1.5">
            {Object.entries(TIER_LABELS).map(([key, label]) => (
              <Bar
                key={key}
                label={label}
                value={summary.totalByTier[key] || 0}
                total={summary.total}
                colorClass="bg-ink"
              />
            ))}
          </div>
        </div>

        <div className="border border-line rounded-xl p-4 bg-white">
          <h2 className="text-xs uppercase tracking-wide text-ink-soft mb-3">Por estado comercial</h2>
          <div className="space-y-1.5">
            {Object.entries(STATE_LABELS).map(([key, label]) => (
              <Bar
                key={key}
                label={label}
                value={summary.totalByStatus[key] || 0}
                total={summary.total}
                colorClass="bg-slate"
              />
            ))}
          </div>
        </div>
      </div>

      <div className="border border-line rounded-xl p-4 bg-white mb-8">
        <h2 className="text-xs uppercase tracking-wide text-ink-soft mb-3">Por ciudad</h2>
        {cities.length === 0 && <p className="text-ink-soft text-sm">Sin datos todavía.</p>}
        {cities.length > 0 && (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[10px] uppercase tracking-wide text-ink-soft border-b border-line">
                <th className="pb-2 pr-3">Ciudad</th>
                <th className="pb-2 pr-3">Total</th>
                <th className="pb-2">Alta / Media / Revisar / Baja</th>
              </tr>
            </thead>
            <tbody>
              {cities.map((c) => (
                <tr key={c.city} className="border-b border-line">
                  <td className="py-2 pr-3 text-ink">{c.city}</td>
                  <td className="py-2 pr-3 font-medium text-ink">{c.total}</td>
                  <td className="py-2 text-ink-soft">
                    {c.byTier.high || 0} / {c.byTier.medium || 0} / {c.byTier.review || 0} /{" "}
                    {c.byTier.low || 0}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="border border-line rounded-xl p-4 bg-white">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs uppercase tracking-wide text-ink-soft">
            Evolución — últimos {days} días
          </h2>
          <div className="flex gap-1 text-xs">
            {[7, 30, 90].map((d) => (
              <Link
                key={d}
                href={`/dashboard?industry=${industry}&days=${d}`}
                className={`px-2 py-1 rounded border ${
                  days === d ? "bg-ink text-white border-ink" : "border-line text-ink-soft"
                }`}
              >
                {d}d
              </Link>
            ))}
          </div>
        </div>
        {evolution.length === 0 && <p className="text-ink-soft text-sm">Sin movimiento en este periodo.</p>}
        {evolution.length > 0 && (
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left uppercase tracking-wide text-ink-soft border-b border-line">
                <th className="pb-2 pr-3">Fecha</th>
                <th className="pb-2 pr-3">Empresas nuevas</th>
                <th className="pb-2">Cambios de estado</th>
              </tr>
            </thead>
            <tbody>
              {evolution.map((e) => (
                <tr key={e.date} className="border-b border-line">
                  <td className="py-1.5 pr-3 text-ink">{e.date}</td>
                  <td className="py-1.5 pr-3 text-ink-soft">{e.newCompanies}</td>
                  <td className="py-1.5 text-ink-soft">{e.statusChanges}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
