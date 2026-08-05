import Link from "next/link";
import { getPipelineCounts, getWorklist, getByState, getActivities } from "@/lib/queries";
import CompanyCard from "@/components/CompanyCard";
import { STATE_LABELS } from "@/lib/pipeline";

export const dynamic = "force-dynamic";

const INDUSTRY_LABELS: Record<string, string> = { coffee: "Café", viales: "Viales" };

export default async function TrabajarPage({
  searchParams,
}: {
  searchParams: { industry?: string; state?: string };
}) {
  const industry = searchParams.industry || "coffee";
  const state = searchParams.state;

  const counts = await getPipelineCounts(industry);
  const total = counts.reduce((s, c) => s + c.n, 0);

  let body;
  if (state) {
    const companies = await getByState(industry, state);
    const activitiesByCompany = await Promise.all(
      companies.map((c) => getActivities(c.id))
    );
    body = (
      <>
        <div className="text-xs uppercase tracking-wide text-red-800 font-semibold mt-6 mb-3">
          {STATE_LABELS[state]}
        </div>
        {companies.length === 0 && (
          <p className="text-neutral-400 text-sm py-10">Nada en este estado.</p>
        )}
        {companies.map((c, i) => (
          <CompanyCard key={c.id} company={c} activities={activitiesByCompany[i]} />
        ))}
      </>
    );
  } else {
    const { vencidos, sinEmpezar } = await getWorklist(industry);
    const actVencidos = await Promise.all(vencidos.map((c) => getActivities(c.id)));
    const actFrescos = await Promise.all(sinEmpezar.map((c) => getActivities(c.id)));
    body = (
      <>
        {vencidos.length > 0 && (
          <>
            <div className="text-xs uppercase tracking-wide text-red-800 font-semibold mt-6 mb-3">
              Seguimientos que tocan hoy
            </div>
            {vencidos.map((c, i) => (
              <CompanyCard key={c.id} company={c} activities={actVencidos[i]} due />
            ))}
          </>
        )}
        {sinEmpezar.length > 0 && (
          <>
            <div className="text-xs uppercase tracking-wide text-red-800 font-semibold mt-6 mb-3">
              Sin empezar — por prioridad
            </div>
            {sinEmpezar.map((c, i) => (
              <CompanyCard key={c.id} company={c} activities={actFrescos[i]} />
            ))}
          </>
        )}
        {vencidos.length === 0 && sinEmpezar.length === 0 && (
          <p className="text-neutral-400 text-sm py-10">
            No hay nada pendiente. Carga un CSV nuevo o revisa los estados de arriba.
          </p>
        )}
      </>
    );
  }

  return (
    <div className="max-w-3xl mx-auto py-8 px-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-lg font-semibold">{INDUSTRY_LABELS[industry] || industry}</h1>
        <div className="flex gap-3 text-xs">
          <Link href="/" className="text-neutral-500 hover:text-neutral-900">
            Cambiar herramienta
          </Link>
          <Link href="/importar" className="text-sky-800">
            Cargar CSV
          </Link>
          <Link href={`/empresas?industry=${industry}`} className="text-sky-800">
            Ver puntuación
          </Link>
        </div>
      </div>

      <div className="flex border border-neutral-300 rounded overflow-hidden mb-6">
        <Link
          href={`/trabajar?industry=${industry}`}
          className={`flex-1 text-center py-2 px-1 border-r border-neutral-300 ${
            !state ? "bg-neutral-900 text-white" : "hover:bg-neutral-100"
          }`}
        >
          <div className="text-[9px] uppercase tracking-wide opacity-70">Todas</div>
          <div className="text-lg font-semibold">{total}</div>
        </Link>
        {counts.map(({ key, label, n }) => (
          <Link
            key={key}
            href={`/trabajar?industry=${industry}&state=${key}`}
            className={`flex-1 text-center py-2 px-1 border-r border-neutral-300 last:border-r-0 ${
              state === key ? "bg-neutral-900 text-white" : "hover:bg-neutral-100"
            }`}
          >
            <div className="text-[9px] uppercase tracking-wide opacity-70">{label}</div>
            <div className="text-lg font-semibold">{n}</div>
          </Link>
        ))}
      </div>

      {body}
    </div>
  );
}
