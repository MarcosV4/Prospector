import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { STATE_LABELS } from "@/lib/pipeline";

export const runtime = "nodejs";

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

  // Un seguimiento sin fecha es una empresa a la que no se vuelve a llamar.
  const nextAction =
    state === "seguimiento" ? next_action_at || sevenDaysFromNow() : null;

  const supabase = supabaseAdmin();
  const { error } = await supabase
    .from("companies")
    .update({ commercial_status: state, next_action_at: nextAction })
    .eq("id", Number((await params).id));

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
