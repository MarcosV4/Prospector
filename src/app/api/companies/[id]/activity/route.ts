import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { logStatusChange } from "@/lib/statusHistory";

export const runtime = "nodejs";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { channel, note } = await req.json();
  const companyId = Number((await params).id);
  const supabase = supabaseAdmin();

  const { error } = await supabase
    .from("activities")
    .insert({ company_id: companyId, channel: channel || "nota", note: note || "" });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await supabase
    .from("companies")
    .update({ last_activity_at: new Date().toISOString() })
    .eq("id", companyId);

  // Registrar contacto real sobre algo "pendiente" lo avanza solo — si no,
  // el historial y el estado dejan de contarse la misma historia.
  if (channel && channel !== "nota") {
    const { data: company } = await supabase
      .from("companies")
      .select("commercial_status")
      .eq("id", companyId)
      .single();
    if (company?.commercial_status === "pendiente") {
      await supabase
        .from("companies")
        .update({ commercial_status: "contactado" })
        .eq("id", companyId);
      await logStatusChange(supabase, companyId, "pendiente", "contactado");
    }
  }

  return NextResponse.json({ ok: true });
}
