import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import type { Company } from "@/lib/types";

export const dynamic = "force-dynamic";

const TIERS = [
  ["high", "Alta"],
  ["medium", "Media"],
  ["review", "Revisar"],
  ["low", "Baja"],
  ["irrelevant", "No relevante"],
  ["all", "Todas"],
] as const;

async function getCompanies(industry: string, tier: string) {
  const supabase = supabaseAdmin();
  let query = supabase
    .from("companies")
    .select("*")
    .eq("industry", industry)
    .order("score", { ascending: false })
    .limit(300);
  if (tier !== "all") query = query.eq("tier", tier);
  const { data } = await query;
  return (data || []) as Company[];
}

export default async function EmpresasPage({
  searchParams,
}: {
  searchParams: { industry?: string; tier?: string };
}) {
  const industry = searchParams.industry || "coffee";
  const tier = searchParams.tier || "high";
  const companies = await getCompanies(industry, tier);

  return (
    <div className="max-w-4xl mx-auto py-8 px-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-lg font-semibold">Puntuación</h1>
        <Link href={`/trabajar?industry=${industry}`} className="text-xs text-sky-800">
          Ir a Trabajar
        </Link>
      </div>

      <div className="flex gap-2 mb-6 flex-wrap">
        {TIERS.map(([key, label]) => (
          <Link
            key={key}
            href={`/empresas?industry=${industry}&tier=${key}`}
            className={`text-xs uppercase tracking-wide px-3 py-1.5 border rounded ${
              tier === key
                ? "bg-neutral-900 text-white border-neutral-900"
                : "border-neutral-300 text-neutral-600"
            }`}
          >
            {label}
          </Link>
        ))}
      </div>

      {companies.length === 0 && (
        <p className="text-neutral-400 text-sm py-10">Nada en este nivel todavía.</p>
      )}

      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-[10px] uppercase tracking-wide text-neutral-400 border-b border-neutral-900">
            <th className="pb-2 pr-3">Empresa</th>
            <th className="pb-2 pr-3">Teléfono</th>
            <th className="pb-2 pr-3">Score</th>
            <th className="pb-2 pr-3">Estado comercial</th>
            <th className="pb-2">Por qué</th>
          </tr>
        </thead>
        <tbody>
          {companies.map((c) => (
            <tr key={c.id} className="border-b border-neutral-200 align-top">
              <td className="py-2 pr-3">
                <div className="font-medium">{c.name}</div>
                <div className="text-neutral-400 text-xs">
                  {c.city}{" "}
                  {c.website && (
                    <a href={c.website} target="_blank" rel="noopener" className="text-sky-800">
                      web
                    </a>
                  )}
                </div>
              </td>
              <td className="py-2 pr-3">
                {c.phone ? <a href={`tel:${c.phone}`} className="text-sky-800">{c.phone}</a> : "—"}
              </td>
              <td className="py-2 pr-3">
                <b>{c.score}</b>
                <div className="text-[10px] uppercase text-neutral-400">{c.tier}</div>
              </td>
              <td className="py-2 pr-3 text-xs">{c.commercial_status}</td>
              <td className="py-2 text-xs text-neutral-600">
                {c.signals?.motivos || "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
