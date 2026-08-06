import Link from "next/link";
import { getCompaniesByTier, getEmailsForCompanies } from "@/lib/queries";
import FilterBar from "@/components/FilterBar";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const revalidate = 0;

const TIERS = [
  ["high", "Alta"],
  ["medium", "Media"],
  ["review", "Revisar"],
  ["low", "Baja"],
  ["irrelevant", "No relevante"],
  ["all", "Todas"],
] as const;

export default async function EmpresasPage({
  searchParams,
}: {
  searchParams: Promise<{
    industry?: string;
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
  const tier = sp.tier || "high";
  const filters = {
    search: sp.search,
    minScore: sp.minScore ? parseInt(sp.minScore, 10) : undefined,
    onlyPhone: sp.onlyPhone === "1",
    verdict: sp.verdict,
    dateFrom: sp.dateFrom,
    dateTo: sp.dateTo,
    hasEmail: sp.hasEmail === "" || sp.hasEmail === undefined ? undefined : sp.hasEmail === "1",
  };
  const limit = sp.limit ? parseInt(sp.limit, 10) : 60;

  const { companies, total } = await getCompaniesByTier(industry, tier, filters, limit);
  const emailMap = await getEmailsForCompanies(companies.map((c) => c.id));

  const qs = (extra: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    params.set("industry", industry);
    params.set("tier", tier);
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

  return (
    <div className="w-full max-w-[1600px] mx-auto py-8 px-6">
      <div className="flex items-center justify-between mb-6 flex-wrap gap-2">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-semibold text-ink">Puntuación</h1>
          <Link
            href={`/dashboard?industry=${industry}`}
            className="text-sm uppercase tracking-wide bg-ink text-white rounded px-4 py-2 hover:opacity-90 transition-opacity"
          >
            Dashboard
          </Link>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <Link href={`/trabajar?industry=${industry}`} className="text-slate underline">
            ← Ir a Trabajar
          </Link>
          <a href={`/api/export?industry=${industry}&tier=${tier}`} className="text-slate underline">
            Exportar CSV
          </a>
        </div>
      </div>

      <div className="flex gap-2 mb-5 flex-wrap">
        {TIERS.map(([key, label]) => (
          <Link
            key={key}
            href={qs({ tier: key, limit: undefined })}
            className={`text-xs uppercase tracking-wide px-3 py-1.5 border rounded ${
              tier === key ? "bg-ink text-white border-ink" : "border-line text-ink-soft bg-white"
            }`}
          >
            {label}
          </Link>
        ))}
      </div>

      <FilterBar
        industry={industry}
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

      <p className="text-xs text-ink-soft mb-3">
        Mostrando {companies.length} de {total}
      </p>

      {companies.length === 0 && (
        <p className="text-ink-soft text-sm py-10">Nada en este nivel todavía.</p>
      )}

      {companies.length > 0 && (
        <table className="w-full text-sm bg-white">
          <thead>
            <tr className="text-left text-[10px] uppercase tracking-wide text-ink-soft border-b border-ink">
              <th className="pb-2 pr-3">Empresa</th>
              <th className="pb-2 pr-3">Teléfono</th>
              <th className="pb-2 pr-3">Email</th>
              <th className="pb-2 pr-3">Score</th>
              <th className="pb-2 pr-3">Estado comercial</th>
              <th className="pb-2">Por qué</th>
            </tr>
          </thead>
          <tbody>
            {companies.map((c) => (
              <tr key={c.id} className="border-b border-line align-top">
                <td className="py-2 pr-3">
                  <div className="font-medium text-ink">{c.name}</div>
                  <div className="text-ink-soft text-xs">
                    {c.city}{" "}
                    {c.website && (
                      <a href={c.website} target="_blank" rel="noopener" className="text-slate underline">
                        web
                      </a>
                    )}
                  </div>
                </td>
                <td className="py-2 pr-3">
                  {c.phone ? (
                    <a href={`tel:${c.phone}`} className="text-slate underline">
                      {c.phone}
                    </a>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="py-2 pr-3">
                  {emailMap.get(c.id)?.length ? (
                    <a href={`mailto:${emailMap.get(c.id)![0]}`} className="text-slate underline text-xs">
                      {emailMap.get(c.id)![0]}
                    </a>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="py-2 pr-3">
                  <b className="text-ink">{c.score}</b>
                  <div className="text-[10px] uppercase text-ink-soft">{c.tier}</div>
                </td>
                <td className="py-2 pr-3 text-xs text-ink">{c.commercial_status}</td>
                <td className="py-2 text-xs text-ink-soft">{c.signals?.motivos || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {total > companies.length && (
        <div className="mt-4">
          <Link href={qs({ limit: String(limit + 60) })} className="text-sm text-slate underline">
            Cargar más ({total - companies.length} restantes)
          </Link>
        </div>
      )}
    </div>
  );
}
