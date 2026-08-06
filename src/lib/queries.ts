import { supabaseAdmin } from "./supabaseAdmin";
import { COMMERCIAL_STATES } from "./pipeline";
import type { Company, Activity } from "./types";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface Filters {
  search?: string;
  minScore?: number;
  onlyPhone?: boolean;
  verdict?: string; // 'si' | 'no' | 'quizas' | 'sin' | undefined (todas)
  dateFrom?: string; // ISO date (yyyy-mm-dd), sobre created_at
  dateTo?: string;   // ISO date (yyyy-mm-dd), sobre created_at
  hasEmail?: boolean; // true = con email encontrado, false = sin email
  tier?: string; // restringe a un solo tier (ej. "review" para la cola de Revisar)
}

// El tipo genérico exacto de PostgrestFilterBuilder cambia entre versiones
// de @supabase/postgrest-js y no aporta seguridad real aquí (los .eq/.or/.gte
// ya están tipados en el punto de uso); any acotado a esta función es más
// mantenible que perseguir esa firma.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function applyFilters(supabase: SupabaseClient, query: any, f: Filters) {
  if (f.search) {
    // busca en nombre o ciudad, no distingue mayúsculas
    query = query.or(`name.ilike.%${f.search}%,city.ilike.%${f.search}%`);
  }
  if (f.minScore !== undefined) query = query.gte("score", f.minScore);
  if (f.onlyPhone) query = query.not("phone", "is", null);
  if (f.verdict === "sin") query = query.is("verdict", null);
  else if (f.verdict) query = query.eq("verdict", f.verdict);
  if (f.dateFrom) query = query.gte("created_at", f.dateFrom);
  if (f.dateTo) query = query.lte("created_at", `${f.dateTo}T23:59:59`);

  if (f.hasEmail !== undefined) {
    // 'contacts' no tiene columna 'industry', así que se resuelve aparte: se
    // saca la lista de company_id con al menos un contacto y se usa como
    // filtro .in/.not.in sobre companies. A la escala actual (cientos/miles)
    // esto es una consulta barata; si crece mucho más, mejor una vista SQL.
    const { data: contactRows } = await supabase.from("contacts").select("company_id");
    const idsWithEmail = [...new Set((contactRows || []).map((c) => c.company_id as number))];
    if (f.hasEmail) {
      query = query.in("id", idsWithEmail.length ? idsWithEmail : [-1]);
    } else {
      query = idsWithEmail.length
        ? query.not("id", "in", `(${idsWithEmail.join(",")})`)
        : query;
    }
  }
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

// Vencidos primero — son promesas ya hechas. Debajo, TODAS las empresas de
// la industria (cualquier estado comercial, no solo "pendiente"), por
// puntuación, excluyendo las que ya aparecieron arriba en vencidos para no
// duplicar la tarjeta en la misma pantalla.
//
// "todasLimit" es paginación real, no un tope oculto: se devuelve el total
// además de la página actual para poder mostrar "mostrando X de Y" en vez de
// un número que no cuadra con lo que se ve.
export async function getWorklist(industry: string, filters: Filters, todasLimit = PAGE_SIZE) {
  const supabase = supabaseAdmin();
  const today = new Date().toISOString().slice(0, 10);

  let vencidosQ = supabase
    .from("companies")
    .select("*")
    .eq("industry", industry)
    .eq("commercial_status", "seguimiento")
    .lte("next_action_at", today)
    .order("next_action_at", { ascending: true })
    .limit(100);
  vencidosQ = filters.tier
    ? vencidosQ.eq("tier", filters.tier)
    : vencidosQ.in("tier", ["high", "medium", "review", "low"]);
  vencidosQ = await applyFilters(supabase, vencidosQ, filters);
  const { data: vencidos } = await vencidosQ;
  const vencidosIds = (vencidos || []).map((c) => c.id);

  let todasQ = supabase
    .from("companies")
    .select("*", { count: "exact" })
    .eq("industry", industry)
    .order("score", { ascending: false })
    .range(0, todasLimit - 1);
  todasQ = filters.tier
    ? todasQ.eq("tier", filters.tier)
    : todasQ.in("tier", ["high", "medium", "review", "low"]);
  if (vencidosIds.length > 0) {
    todasQ = todasQ.not("id", "in", `(${vencidosIds.join(",")})`);
  }
  todasQ = await applyFilters(supabase, todasQ, filters);
  const { data: todas, count: todasTotal } = await todasQ;

  return {
    vencidos: (vencidos || []) as Company[],
    todas: (todas || []) as Company[],
    todasTotal: todasTotal ?? 0,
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
  if (filters.tier) query = query.eq("tier", filters.tier);
  query = await applyFilters(supabase, query, filters);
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

// Una sola consulta para el email de N empresas, no N consultas — mismo
// patrón que getActivitiesForCompanies.
export async function getEmailsForCompanies(companyIds: number[]): Promise<Map<number, string[]>> {
  const map = new Map<number, string[]>();
  if (companyIds.length === 0) return map;

  const supabase = supabaseAdmin();
  const { data } = await supabase
    .from("contacts")
    .select("company_id, email")
    .in("company_id", companyIds);

  for (const row of data || []) {
    const list = map.get(row.company_id) || [];
    list.push(row.email);
    map.set(row.company_id, list);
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
  query = await applyFilters(supabase, query, filters);
  const { data, count } = await query;
  return { companies: (data || []) as Company[], total: count ?? 0 };
}

// --- Dashboard ---------------------------------------------------------

export interface DashboardSummary {
  total: number;
  totalByTier: Record<string, number>;
  totalByStatus: Record<string, number>;
}

export async function getDashboardSummary(industry: string): Promise<DashboardSummary> {
  const supabase = supabaseAdmin();
  const { data } = await supabase
    .from("companies")
    .select("tier, commercial_status")
    .eq("industry", industry);

  const totalByTier: Record<string, number> = {};
  const totalByStatus: Record<string, number> = {};
  for (const row of data || []) {
    totalByTier[row.tier] = (totalByTier[row.tier] || 0) + 1;
    totalByStatus[row.commercial_status] = (totalByStatus[row.commercial_status] || 0) + 1;
  }
  return { total: (data || []).length, totalByTier, totalByStatus };
}

export interface CityBreakdownRow {
  city: string;
  total: number;
  byTier: Record<string, number>;
}

export async function getCityBreakdown(industry: string): Promise<CityBreakdownRow[]> {
  const supabase = supabaseAdmin();
  const { data } = await supabase
    .from("companies")
    .select("city, tier")
    .eq("industry", industry);

  const map = new Map<string, CityBreakdownRow>();
  for (const row of data || []) {
    const city = row.city || "Sin ciudad";
    if (!map.has(city)) map.set(city, { city, total: 0, byTier: {} });
    const entry = map.get(city)!;
    entry.total += 1;
    entry.byTier[row.tier] = (entry.byTier[row.tier] || 0) + 1;
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

export interface EvolutionPoint {
  date: string;
  newCompanies: number;
  statusChanges: number;
}

// Se apoya en company_status_history (ver migration_dashboard.sql).
export async function getEvolutionOverTime(industry: string, days = 30): Promise<EvolutionPoint[]> {
  const supabase = supabaseAdmin();
  const since = new Date();
  since.setDate(since.getDate() - days);
  const sinceIso = since.toISOString();

  const [{ data: companies }, { data: history }] = await Promise.all([
    supabase
      .from("companies")
      .select("created_at")
      .eq("industry", industry)
      .gte("created_at", sinceIso),
    supabase
      .from("company_status_history")
      .select("changed_at")
      .eq("industry", industry)
      .gte("changed_at", sinceIso),
  ]);

  const byDate = new Map<string, EvolutionPoint>();
  const bump = (date: string, field: "newCompanies" | "statusChanges") => {
    if (!byDate.has(date)) byDate.set(date, { date, newCompanies: 0, statusChanges: 0 });
    byDate.get(date)![field] += 1;
  };

  for (const c of companies || []) bump((c.created_at as string).slice(0, 10), "newCompanies");
  for (const h of history || []) bump((h.changed_at as string).slice(0, 10), "statusChanges");

  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}
