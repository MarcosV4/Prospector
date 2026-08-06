import Link from "next/link";
import { getPipelineCounts, getWorklist, getByState, getActivitiesForCompanies, getEmailsForCompanies } from "@/lib/queries";
import CompanyGrid from "@/components/CompanyGrid";
import FilterBar from "@/components/FilterBar";
import { STATE_LABELS } from "@/lib/pipeline";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const revalidate = 0;

const INDUSTRY_LABELS: Record<string, string> = { coffee: "Café", viales: "Viales" };

const TIER_TABS = [
  ["", "Todos los tiers"],
  ["high", "Alta"],
  ["medium", "Media"],
  ["review", "Revisar"],
  ["low", "Baja"],
] as const;

export default async function TrabajarPage({
  searchParams,
}: {
  searchParams: Promise<{
    industry?: string;
    state?: string;
    tier?: string;
    search?: string;
    minScore?: string;
    onlyPhone?: string;
    verdict?: string;
    dateFrom?: string;
    dateTo?: string;
    hasEmail?: string;
    limit?: string;
  }>;
}) {
  const sp = await searchParams;
  const industry = sp.industry || "coffee";
  const state = sp.state;
  const tier = sp.tier || undefined;
  const filters = {
    search: sp.search,
    minScore: sp.minScore ? parseInt(sp.minScore, 10) : undefined,
    onlyPhone: sp.onlyPhone === "1",
    verdict: sp.verdict,
    dateFrom: sp.dateFrom,
    dateTo: sp.dateTo,
    hasEmail: sp.hasEmail === "" || sp.hasEmail === undefined ? undefined : sp.hasEmail === "1",
    tier,
  };
  const limit = sp.limit ? parseInt(sp.limit, 10) : 40;

  const counts = await getPipelineCounts(industry);
  const total = counts.reduce((s, c) => s + c.n, 0);

  const qs = (extra: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    params.set("industry", industry);
    if (state) params.set("state", state);
    if (tier) params.set("tier", tier);
    if (filters.search) params.set("search", filters.search);
    if (filters.minScore !== undefined) params.set("minScore", String(filters.minScore));
    if (filters.onlyPhone) params.set("onlyPhone", "1");
    if (filters.verdict) params.set("verdict", filters.verdict);
    if (filters.dateFrom) params.set("dateFrom", filters.dateFrom);
    if (filters.dateTo) params.set("dateTo", filters.dateTo);
    if (filters.hasEmail !== undefined) params.set("hasEmail", filters.hasEmail ? "1" : "0");
    for (const [k, v] of Object.entries(extra)) {
      if (v === undefined) params.delete(k);
      else params.set(k, v);
    }
    return `?${params.toString()}`;
  };
  const exportHref = () => {
    const params = new URLSearchParams();
    params.set("industry", industry);
    if (state) params.set("state", state);
    if (tier) params.set("tier", tier);
    if (filters.search) params.set("search", filters.search);
    if (filters.minScore !== undefined) params.set("minScore", String(filters.minScore));
    if (filters.onlyPhone) params.set("onlyPhone", "1");
    if (filters.verdict) params.set("verdict", filters.verdict);
    if (filters.dateFrom) params.set("dateFrom", filters.dateFrom);
    if (filters.dateTo) params.set("dateTo", filters.dateTo);
    return `/api/export?${params.toString()}`;
  };

  let body;
  if (state) {
    const { companies, total: stateTotal } = await getByState(industry, state, filters, limit);
    const activityMap = await getActivitiesForCompanies(companies.map((c) => c.id));
    const emailMap = await getEmailsForCompanies(companies.map((c) => c.id));
    body = (
      <>
        <div className="text-xs uppercase tracking-wide text-ink font-semibold mt-6 mb-3">
          {STATE_LABELS[state]} — mostrando {companies.length} de {stateTotal}
        </div>
        {companies.length === 0 && (
          <p className="text-ink-soft text-sm py-10">Nada en este estado.</p>
        )}
        <CompanyGrid
          companies={companies}
          activities={Object.fromEntries(activityMap)}
          emails={Object.fromEntries(emailMap)}
        />
        {stateTotal > companies.length && (
          <Link href={qs({ limit: String(limit + 40) })} className="text-sm text-slate underline">
            Cargar más ({stateTotal - companies.length} restantes)
          </Link>
        )}
      </>
    );
  } else {
    const { vencidos, todas, todasTotal } = await getWorklist(industry, filters, limit);
    const activityMap = await getActivitiesForCompanies([
      ...vencidos.map((c) => c.id),
      ...todas.map((c) => c.id),
    ]);
    const emailMap = await getEmailsForCompanies([
      ...vencidos.map((c) => c.id),
      ...todas.map((c) => c.id),
    ]);
    const activitiesObj = Object.fromEntries(activityMap);
    const emailsObj = Object.fromEntries(emailMap);
    body = (
      <>
        {vencidos.length > 0 && (
          <>
            <div className="text-xs uppercase tracking-wide text-danger font-semibold mt-6 mb-3">
              Seguimientos que tocan hoy
            </div>
            <CompanyGrid companies={vencidos} activities={activitiesObj} emails={emailsObj} due />
          </>
        )}
        <div className="text-xs uppercase tracking-wide text-ink font-semibold mt-6 mb-3">
          Todas — mostrando {todas.length} de {todasTotal}
        </div>
        <CompanyGrid companies={todas} activities={activitiesObj} emails={emailsObj} />
        {todasTotal > todas.length && (
          <Link href={qs({ limit: String(limit + 40) })} className="text-sm text-slate underline">
            Cargar más ({todasTotal - todas.length} restantes)
          </Link>
        )}
        {vencidos.length === 0 && todas.length === 0 && (
          <p className="text-ink-soft text-sm py-10">
            No hay nada con estos filtros. Prueba a quitarlos o carga un CSV nuevo.
          </p>
        )}
      </>
    );
  }

  return (
    <div className="w-full max-w-[1600px] mx-auto py-8 px-6">
      <div className="flex items-center justify-between mb-6 flex-wrap gap-2">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-semibold text-ink">{INDUSTRY_LABELS[industry] || industry}</h1>
          <Link
            href={`/dashboard?industry=${industry}`}
            className="text-sm uppercase tracking-wide bg-ink text-white rounded px-4 py-2 hover:opacity-90 transition-opacity"
          >
            Dashboard
          </Link>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <Link href="/" className="text-ink-soft hover:text-ink">
            ← Cambiar herramienta
          </Link>
          <Link href="/importar" className="text-slate underline">
            Cargar CSV
          </Link>
          <Link href={`/empresas?industry=${industry}`} className="text-slate underline">
            Ver puntuación
          </Link>
          <a href={exportHref()} className="text-slate underline">
            Exportar CSV
          </a>
        </div>
      </div>

      <div className="flex border border-line rounded overflow-hidden mb-3 bg-white">
        <Link
          href={qs({ state: undefined, limit: undefined })}
          className={`flex-1 text-center py-2 px-1 border-r border-line ${
            !state ? "bg-ink text-white" : "hover:bg-paper"
          }`}
        >
          <div className="text-[9px] uppercase tracking-wide opacity-70">Todas</div>
          <div className="text-lg font-semibold">{total}</div>
        </Link>
        {counts.map(({ key, label, n }) => (
          <Link
            key={key}
            href={qs({ state: key, limit: undefined })}
            className={`flex-1 text-center py-2 px-1 border-r border-line last:border-r-0 ${
              state === key ? "bg-ink text-white" : "hover:bg-paper"
            }`}
          >
            <div className="text-[9px] uppercase tracking-wide opacity-70">{label}</div>
            <div className="text-lg font-semibold">{n}</div>
          </Link>
        ))}
      </div>

      <div className="flex gap-2 mb-5 flex-wrap">
        {TIER_TABS.map(([key, label]) => (
          <Link
            key={key}
            href={qs({ tier: key || undefined, limit: undefined })}
            className={`text-xs uppercase tracking-wide px-3 py-1.5 border rounded ${
              (tier || "") === key ? "bg-slate text-white border-slate" : "border-line text-ink-soft bg-white"
            }`}
          >
            {label}
          </Link>
        ))}
      </div>

      <FilterBar
        industry={industry}
        state={state}
        tier={tier}
        values={{
          search: sp.search,
          minScore: sp.minScore,
          onlyPhone: sp.onlyPhone,
          verdict: sp.verdict,
          dateFrom: sp.dateFrom,
          dateTo: sp.dateTo,
          hasEmail: sp.hasEmail,
        }}
      />

      <p className="text-xs text-ink-soft mb-4">
        Los botones Sí / Dudosa / No de cada tarjeta son tu decisión de trabajo —
        no tienen relación con la columna TU_VEREDICTO del CSV, que solo sirve
        para calibrar el motor de puntuación en local.
      </p>

      {body}
    </div>
  );
}
