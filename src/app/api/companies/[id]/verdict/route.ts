import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { verdict } = await req.json();
  if (!["si", "no", "quizas"].includes(verdict)) {
    return NextResponse.json({ error: "Veredicto inválido." }, { status: 400 });
  }

  const supabase = supabaseAdmin();
  const companyId = Number((await params).id);
  const { error } = await supabase
    .from("companies")
    .update({ verdict })
    .eq("id", companyId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // "No" descarta, pero solo si nadie había avanzado ya el estado a mano.
  if (verdict === "no") {
    await supabase
      .from("companies")
      .update({ commercial_status: "descartado" })
      .eq("id", companyId)
      .eq("commercial_status", "pendiente");
  }

  return NextResponse.json({ ok: true });
}
