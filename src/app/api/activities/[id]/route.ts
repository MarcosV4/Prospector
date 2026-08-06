import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { logStatusChange } from "@/lib/statusHistory";

export const runtime = "nodejs";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { note, channel } = await req.json();
  const supabase = supabaseAdmin();
  const { error } = await supabase
    .from("activities")
    .update({ note, channel })
    .eq("id", Number((await params).id));
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = supabaseAdmin();
  const activityId = Number((await params).id);

  // Necesitamos el company_id ANTES de borrar, para poder comprobar después
  // si esa era la última actividad de la empresa.
  const { data: activity, error: fetchError } = await supabase
    .from("activities")
    .select("company_id")
    .eq("id", activityId)
    .single();
  if (fetchError) return NextResponse.json({ error: fetchError.message }, { status: 500 });

  const { error } = await supabase
    .from("activities")
    .delete()
    .eq("id", activityId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Si esa era la única actividad y el estado había avanzado a "contactado"
  // automáticamente al registrarla (ver POST /activity), sin actividades
  // restantes ese estado ya no cuenta ninguna historia real: se revierte a
  // "pendiente". Solo se toca "contactado" — "seguimiento", "interesado",
  // "cliente" y "descartado" pueden venir de una decisión manual (fecha de
  // seguimiento, veredicto...) y no deben deshacerse solo por borrar un
  // registro.
  const companyId = activity.company_id as number;
  const { count } = await supabase
    .from("activities")
    .select("id", { count: "exact", head: true })
    .eq("company_id", companyId);

  if ((count ?? 0) === 0) {
    const { data: reverted } = await supabase
      .from("companies")
      .update({ commercial_status: "pendiente" })
      .eq("id", companyId)
      .eq("commercial_status", "contactado")
      .select("id")
      .maybeSingle();
    if (reverted) {
      await logStatusChange(supabase, companyId, "contactado", "pendiente");
    }
  }

  return NextResponse.json({ ok: true });
}
