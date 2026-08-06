import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { logStatusChange } from "@/lib/statusHistory";

export const runtime = "nodejs";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { verdict } = await req.json();
  if (verdict !== null && !["si", "no", "quizas"].includes(verdict)) {
    return NextResponse.json({ error: "Veredicto inválido." }, { status: 400 });
  }

  const supabase = supabaseAdmin();
  const companyId = Number((await params).id);

  const { data: before } = await supabase
    .from("companies")
    .select("verdict, commercial_status")
    .eq("id", companyId)
    .single();

  const { error } = await supabase
    .from("companies")
    .update({ verdict })
    .eq("id", companyId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  if (verdict === "no") {
    // "No" descarta, pero solo si nadie había avanzado ya el estado a mano.
    const { data: updated } = await supabase
      .from("companies")
      .update({ commercial_status: "descartado" })
      .eq("id", companyId)
      .eq("commercial_status", "pendiente")
      .select("id")
      .maybeSingle();
    if (updated) {
      await logStatusChange(supabase, companyId, "pendiente", "descartado");
    }
  } else if (before?.verdict === "no" && before?.commercial_status === "descartado") {
    // Se está deshaciendo un "no" (a "sí"/"dudosa"/null) que había descartado
    // automáticamente — si nadie tocó el estado a mano desde entonces, se
    // revierte. Si el estado ya no es "descartado" es porque alguien lo
    // cambió aparte, y ahí no se toca.
    const { data: reverted } = await supabase
      .from("companies")
      .update({ commercial_status: "pendiente" })
      .eq("id", companyId)
      .eq("commercial_status", "descartado")
      .select("id")
      .maybeSingle();
    if (reverted) {
      await logStatusChange(supabase, companyId, "descartado", "pendiente");
    }
  }

  return NextResponse.json({ ok: true });
}
