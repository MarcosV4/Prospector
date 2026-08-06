import { SupabaseClient } from "@supabase/supabase-js";

// Se llama desde cada endpoint que cambia commercial_status (state, verdict,
// activity, y el DELETE de activities que revierte a "pendiente"). Sirve de
// base para la evolución en el tiempo del Dashboard — sin esto solo se ve el
// estado actual, no cuándo cambió.
export async function logStatusChange(
  supabase: SupabaseClient,
  companyId: number,
  fromStatus: string | null,
  toStatus: string
) {
  if (fromStatus === toStatus) return;

  const { data: company } = await supabase
    .from("companies")
    .select("industry")
    .eq("id", companyId)
    .single();
  if (!company) return;

  await supabase.from("company_status_history").insert({
    company_id: companyId,
    industry: company.industry,
    from_status: fromStatus,
    to_status: toStatus,
  });
}
