import Link from "next/link";
import { getDashboardSummary, getCityBreakdown, getEvolutionOverTime } from "@/lib/queries";
import { TierPie, StatusBar, CityBar, EvolutionLine } from "@/components/DashboardCharts";
import DashboardShell from "@/components/DashboardShell";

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

  const tierData = Object.entries(TIER_LABELS).map(([key, label]) => ({
    key,
    label,
    value: summary.totalByTier[key] || 0,
  }));
  const statusData = Object.entries(STATE_LABELS).map(([key, label]) => ({
    key,
    label,
    value: summary.totalByStatus[key] || 0,
  }));

  return (
    <DashboardShell>
    <div className="max-w-[1600px] mx-auto py-8 px-6">
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <h1 className="text-lg font-semibold text-ink">
          Dashboard — {INDUSTRY_LABELS[industry] || industry}
        </h1>
        <div className="flex items-center gap-3 text-xs">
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="border border-line rounded-xl p-4 bg-white shadow-sm">
          <div className="text-xs uppercase tracking-wide text-ink-soft mb-1">Total en cartera</div>
          <div className="text-4xl font-semibold text-ink">{summary.total}</div>
          <div className="text-xs text-ink-soft mt-1">empresas con tier asignado</div>
        </div>

        <div className="border border-line rounded-xl p-4 bg-white shadow-sm">
          <h2 className="text-xs uppercase tracking-wide text-ink-soft mb-2">Por nivel (tier)</h2>
          <TierPie data={tierData} />
        </div>

        <div className="border border-line rounded-xl p-4 bg-white shadow-sm">
          <h2 className="text-xs uppercase tracking-wide text-ink-soft mb-2">Por estado comercial</h2>
          <StatusBar data={statusData} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="border border-line rounded-xl p-4 bg-white shadow-sm">
          <h2 className="text-xs uppercase tracking-wide text-ink-soft mb-2">
            Por ciudad — top 10
          </h2>
          <CityBar data={cities} />
        </div>

        <div className="border border-line rounded-xl p-4 bg-white shadow-sm overflow-auto max-h-[340px]">
          <h2 className="text-xs uppercase tracking-wide text-ink-soft mb-2 sticky top-0 bg-white">
            Todas las ciudades
          </h2>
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
      </div>

      <div className="border border-line rounded-xl p-4 bg-white shadow-sm">
        <div className="flex items-center justify-between mb-2">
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
        <EvolutionLine data={evolution} />
      </div>
    </div>
    </DashboardShell>
  );
}
