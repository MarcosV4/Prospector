import { supabaseAdmin } from "./supabaseAdmin";
import { COMMERCIAL_STATES } from "./pipeline";
import type { Company, Activity } from "./types";

export interface Filters {
  search?: string;
  minScore?: number;
  onlyPhone?: boolean;
  verdict?: string; // 'si' | 'no' | 'quizas' | 'sin' | undefined (todas)
}

// El tipo genérico exacto de PostgrestFilterBuilder cambia entre versiones
// de @supabase/postgrest-js y no aporta seguridad real aquí (los .eq/.or/.gte
// ya están tipados en el punto de uso); any acotado a esta función es más
// mantenible que perseguir esa firma.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function applyFilters(query: any, f: Filters) {
  if (f.search) {
    // busca en nombre o ciudad, no distingue mayúsculas
    query = query.or(`name.ilike.%${f.search}%,city.ilike.%${f.search}%`);
  }
  if (f.minScore !== undefined) query = query.gte("score", f.minScore);
  if (f.onlyPhone) query = query.not("phone", "is", null);
  if (f.verdict === "sin") query = query.is("verdict", null);
  else if (f.verdict) query = query.eq("verdict", f.verdict);
  return query;
}

export async function getPipelineCounts(industry: string) {
  const supabase = supabaseAdmin();
  const { data } = await supabase
    .from("companies")
    .select("commercial_status")
    .eq("industry", industry);

  const counts: Record<string, number> = {};
  for (const row of data || []) {
    counts[row.commercial_status] = (counts[row.commercial_status] || 0) + 1;
  }
  return COMMERCIAL_STATES.map(([key, label]) => ({
    key,
    label,
    n: counts[key] || 0,
  }));
}

const PAGE_SIZE = 40;

// Vencidos primero — son promesas ya hechas. Luego lo no trabajado, por
// puntuación, priorizando lo que ya se marcó "sí" a mano.
//
// "sinEmpezarLimit" es paginación real, no un tope oculto: se devuelve el
// total además de la página actual para poder mostrar "mostrando X de Y"
// en vez de un número que no cuadra con lo que se ve.
export async function getWorklist(industry: string, filters: Filters, sinEmpezarLimit = PAGE_SIZE) {
  const supabase = supabaseAdmin();
  const today = new Date().toISOString().slice(0, 10);

  let vencidosQ = supabase
    .from("companies")
    .select("*")
    .eq("industry", industry)
    .in("tier", ["high", "medium", "review", "low"])
    .eq("commercial_status", "seguimiento")
    .lte("next_action_at", today)
    .order("next_action_at", { ascending: true })
    .limit(100);
  vencidosQ = applyFilters(vencidosQ, filters);
  const { data: vencidos } = await vencidosQ;

  let sinEmpezarQ = supabase
    .from("companies")
    .select("*", { count: "exact" })
    .eq("industry", industry)
    .in("tier", ["high", "medium", "review", "low"])
    .eq("commercial_status", "pendiente")
    .or("verdict.is.null,verdict.neq.no")
    .order("score", { ascending: false })
    .range(0, sinEmpezarLimit - 1);
  sinEmpezarQ = applyFilters(sinEmpezarQ, filters);
  const { data: sinEmpezar, count: sinEmpezarTotal } = await sinEmpezarQ;

  return {
    vencidos: (vencidos || []) as Company[],
    sinEmpezar: (sinEmpezar || []) as Company[],
    sinEmpezarTotal: sinEmpezarTotal ?? 0,
  };
}

export async function getByState(
  industry: string,
  state: string,
  filters: Filters,
  limit = PAGE_SIZE
) {
  const supabase = supabaseAdmin();
  let query = supabase
    .from("companies")
    .select("*", { count: "exact" })
    .eq("industry", industry)
    .eq("commercial_status", state)
    .order("score", { ascending: false })
    .range(0, limit - 1);
  query = applyFilters(query, filters);
  const { data, count } = await query;
  return { companies: (data || []) as Company[], total: count ?? 0 };
}

export async function getActivities(companyId: number) {
  const supabase = supabaseAdmin();
  const { data } = await supabase
    .from("activities")
    .select("*")
    .eq("company_id", companyId)
    .order("created_at", { ascending: false })
    .limit(10);
  return (data || []) as Activity[];
}

// Una sola consulta para el historial de N empresas, no N consultas.
// Con 40 empresas en pantalla, esto es la diferencia entre 1 petición y 40
// cada vez que se refresca la página — y la página se refresca en cada
// clic de "Registrar" / "Estado" / veredicto.
export async function getActivitiesForCompanies(
  companyIds: number[]
): Promise<Map<number, Activity[]>> {
  const map = new Map<number, Activity[]>();
  if (companyIds.length === 0) return map;

  const supabase = supabaseAdmin();
  const { data } = await supabase
    .from("activities")
    .select("*")
    .in("company_id", companyIds)
    .order("created_at", { ascending: false });

  for (const activity of (data || []) as Activity[]) {
    const list = map.get(activity.company_id) || [];
    if (list.length < 10) list.push(activity); // ya viene ordenado desc
    map.set(activity.company_id, list);
  }
  return map;
}

export async function getCompaniesByTier(
  industry: string,
  tier: string,
  filters: Filters,
  limit = PAGE_SIZE
) {
  const supabase = supabaseAdmin();
  let query = supabase
    .from("companies")
    .select("*", { count: "exact" })
    .eq("industry", industry)
    .order("score", { ascending: false })
    .range(0, limit - 1);
  if (tier !== "all") query = query.eq("tier", tier);
  query = applyFilters(query, filters);
  const { data, count } = await query;
  return { companies: (data || []) as Company[], total: count ?? 0 };
}
