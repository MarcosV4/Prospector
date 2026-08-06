import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { logStatusChange } from "@/lib/statusHistory";

export const runtime = "nodejs";

const STATE_LABELS: Record<string, string> = {
  pendiente: "Pendiente",
  contactado: "Contactado",
  seguimiento: "Seguimiento pendiente",
  interesado: "Interesado",
  cliente: "Cliente",
  descartado: "Descartado",
};

function sevenDaysFromNow(): string {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return d.toISOString().slice(0, 10);
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { state, next_action_at } = await req.json();
  if (!STATE_LABELS[state]) {
    return NextResponse.json({ error: "Estado desconocido." }, { status: 400 });
  }

  const companyId = Number((await params).id);
  const supabase = supabaseAdmin();

  const { data: before } = await supabase
    .from("companies")
    .select("commercial_status")
    .eq("id", companyId)
    .single();

  // Un seguimiento sin fecha es una empresa a la que no se vuelve a llamar.
  const nextAction =
    state === "seguimiento" ? next_action_at || sevenDaysFromNow() : null;

  const { error } = await supabase
    .from("companies")
    .update({ commercial_status: state, next_action_at: nextAction })
    .eq("id", companyId);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await logStatusChange(supabase, companyId, before?.commercial_status ?? null, state);

  return NextResponse.json({ ok: true });
}
