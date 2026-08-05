import { supabaseAdmin } from "./supabaseAdmin";
import { COMMERCIAL_STATES } from "./pipeline";
import type { Company, Activity } from "./types";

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

// Vencidos primero — son promesas ya hechas. Luego lo no trabajado, por
// puntuación, priorizando lo que ya se marcó "sí" a mano.
export async function getWorklist(industry: string) {
  const supabase = supabaseAdmin();
  const today = new Date().toISOString().slice(0, 10);

  const { data: vencidos } = await supabase
    .from("companies")
    .select("*")
    .eq("industry", industry)
    .in("tier", ["high", "medium", "review", "low"])
    .eq("commercial_status", "seguimiento")
    .lte("next_action_at", today)
    .order("next_action_at", { ascending: true })
    .limit(60);

  const { data: sinEmpezar } = await supabase
    .from("companies")
    .select("*")
    .eq("industry", industry)
    .in("tier", ["high", "medium", "review", "low"])
    .eq("commercial_status", "pendiente")
    .or("verdict.is.null,verdict.neq.no")
    .order("score", { ascending: false })
    .limit(30);

  return {
    vencidos: (vencidos || []) as Company[],
    sinEmpezar: (sinEmpezar || []) as Company[],
  };
}

export async function getByState(industry: string, state: string) {
  const supabase = supabaseAdmin();
  const { data } = await supabase
    .from("companies")
    .select("*")
    .eq("industry", industry)
    .eq("commercial_status", state)
    .order("score", { ascending: false })
    .limit(150);
  return (data || []) as Company[];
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
