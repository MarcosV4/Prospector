import Link from "next/link";
import { getPipelineCounts, getWorklist, getByState, getActivities } from "@/lib/queries";
import CompanyCard from "@/components/CompanyCard";
import FilterBar from "@/components/FilterBar";
import { STATE_LABELS } from "@/lib/pipeline";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const revalidate = 0;

const INDUSTRY_LABELS: Record<string, string> = { coffee: "Café", viales: "Viales" };

export default async function TrabajarPage({
  searchParams,
}: {
  searchParams: Promise<{
    industry?: string;
    state?: string;
    search?: string;
    minScore?: string;
    onlyPhone?: string;
    verdict?: string;
    limit?: string;
  }>;
}) {
  const sp = await searchParams;
  const industry = sp.industry || "coffee";
  const state = sp.state;
  const filters = {
    search: sp.search,
    minScore: sp.minScore ? parseInt(sp.minScore, 10) : undefined,
    onlyPhone: sp.onlyPhone === "1",
    verdict: sp.verdict,
  };
  const limit = sp.limit ? parseInt(sp.limit, 10) : 40;

  const counts = await getPipelineCounts(industry);
  const total = counts.reduce((s, c) => s + c.n, 0);

  const qs = (extra: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    params.set("industry", industry);
    if (state) params.set("state", state);
    if (filters.search) params.set("search", filters.search);
    if (filters.minScore !== undefined) params.set("minScore", String(filters.minScore));
    if (filters.onlyPhone) params.set("onlyPhone", "1");
    if (filters.verdict) params.set("verdict", filters.verdict);
    for (const [k, v] of Object.entries(extra)) {
      if (v === undefined) params.delete(k);
      else params.set(k, v);
    }
    return `?${params.toString()}`;
  };

  let body;
  if (state) {
    const { companies, total: stateTotal } = await getByState(industry, state, filters, limit);
    const activitiesByCompany = await Promise.all(companies.map((c) => getActivities(c.id)));
    body = (
      <>
        <div className="text-xs uppercase tracking-wide text-ink font-semibold mt-6 mb-3">
          {STATE_LABELS[state]} — mostrando {companies.length} de {stateTotal}
        </div>
        {companies.length === 0 && (
          <p className="text-ink-soft text-sm py-10">Nada en este estado.</p>
        )}
        {companies.map((c, i) => (
          <CompanyCard key={c.id} company={c} activities={activitiesByCompany[i]} />
        ))}
        {stateTotal > companies.length && (
          <Link href={qs({ limit: String(limit + 40) })} className="text-sm text-slate underline">
            Cargar más ({stateTotal - companies.length} restantes)
          </Link>
        )}
      </>
    );
  } else {
    const { vencidos, sinEmpezar, sinEmpezarTotal } = await getWorklist(industry, filters, limit);
    const actVencidos = await Promise.all(vencidos.map((c) => getActivities(c.id)));
    const actFrescos = await Promise.all(sinEmpezar.map((c) => getActivities(c.id)));
    body = (
      <>
        {vencidos.length > 0 && (
          <>
            <div className="text-xs uppercase tracking-wide text-danger font-semibold mt-6 mb-3">
              Seguimientos que tocan hoy
            </div>
            {vencidos.map((c, i) => (
              <CompanyCard key={c.id} company={c} activities={actVencidos[i]} due />
            ))}
          </>
        )}
        <div className="text-xs uppercase tracking-wide text-ink font-semibold mt-6 mb-3">
          Sin empezar — mostrando {sinEmpezar.length} de {sinEmpezarTotal}
        </div>
        {sinEmpezar.map((c, i) => (
          <CompanyCard key={c.id} company={c} activities={actFrescos[i]} />
        ))}
        {sinEmpezarTotal > sinEmpezar.length && (
          <Link href={qs({ limit: String(limit + 40) })} className="text-sm text-slate underline">
            Cargar más ({sinEmpezarTotal - sinEmpezar.length} restantes)
          </Link>
        )}
        {vencidos.length === 0 && sinEmpezar.length === 0 && (
          <p className="text-ink-soft text-sm py-10">
            No hay nada pendiente con estos filtros. Prueba a quitarlos o carga un CSV nuevo.
          </p>
        )}
      </>
    );
  }

  return (
    <div className="max-w-3xl mx-auto py-8 px-6">
      <div className="flex items-center justify-between mb-6 flex-wrap gap-2">
        <h1 className="text-lg font-semibold text-ink">{INDUSTRY_LABELS[industry] || industry}</h1>
        <div className="flex gap-3 text-xs">
          <Link href="/" className="text-ink-soft hover:text-ink">
            ← Cambiar herramienta
          </Link>
          <Link href="/importar" className="text-slate underline">
            Cargar CSV
          </Link>
          <Link href={`/empresas?industry=${industry}`} className="text-slate underline">
            Ver puntuación
          </Link>
        </div>
      </div>

      <div className="flex border border-line rounded overflow-hidden mb-5 bg-white">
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

      <FilterBar
        industry={industry}
        state={state}
        values={{
          search: sp.search,
          minScore: sp.minScore,
          onlyPhone: sp.onlyPhone,
          verdict: sp.verdict,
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
