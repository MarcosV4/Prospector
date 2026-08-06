import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { logStatusChange } from "@/lib/statusHistory";

export const runtime = "nodejs";

const VALID_STATES = new Set([
  "pendiente", "contactado", "seguimiento", "interesado", "cliente", "descartado",
]);
const VALID_VERDICTS = new Set(["si", "no", "quizas"]);

export async function POST(req: NextRequest) {
  const { ids, action, value } = await req.json();

  if (!Array.isArray(ids) || ids.length === 0) {
    return NextResponse.json({ error: "No hay empresas seleccionadas." }, { status: 400 });
  }
  if (ids.length > 500) {
    return NextResponse.json({ error: "Demasiadas a la vez (máx 500)." }, { status: 400 });
  }

  const supabase = supabaseAdmin();
  let updated = 0;
  const errors: string[] = [];

  if (action === "state") {
    if (!VALID_STATES.has(value)) {
      return NextResponse.json({ error: "Estado inválido." }, { status: 400 });
    }
    for (const id of ids as number[]) {
      const { data: before } = await supabase
        .from("companies")
        .select("commercial_status")
        .eq("id", id)
        .single();
      const { error } = await supabase
        .from("companies")
        .update({ commercial_status: value })
        .eq("id", id);
      if (error) {
        errors.push(`#${id}: ${error.message}`);
        continue;
      }
      await logStatusChange(supabase, id, before?.commercial_status ?? null, value);
      updated++;
    }
  } else if (action === "verdict") {
    if (value !== null && !VALID_VERDICTS.has(value)) {
      return NextResponse.json({ error: "Veredicto inválido." }, { status: 400 });
    }
    for (const id of ids as number[]) {
      const { data: before } = await supabase
        .from("companies")
        .select("verdict, commercial_status")
        .eq("id", id)
        .single();

      const { error } = await supabase.from("companies").update({ verdict: value }).eq("id", id);
      if (error) {
        errors.push(`#${id}: ${error.message}`);
        continue;
      }
      if (value === "no") {
        const { data: discarded } = await supabase
          .from("companies")
          .update({ commercial_status: "descartado" })
          .eq("id", id)
          .eq("commercial_status", "pendiente")
          .select("id")
          .maybeSingle();
        if (discarded) {
          await logStatusChange(supabase, id, "pendiente", "descartado");
        }
      } else if (before?.verdict === "no" && before?.commercial_status === "descartado") {
        const { data: reverted } = await supabase
          .from("companies")
          .update({ commercial_status: "pendiente" })
          .eq("id", id)
          .eq("commercial_status", "descartado")
          .select("id")
          .maybeSingle();
        if (reverted) {
          await logStatusChange(supabase, id, "descartado", "pendiente");
        }
      }
      updated++;
    }
  } else {
    return NextResponse.json({ error: "Acción desconocida." }, { status: 400 });
  }

  return NextResponse.json({ updated, total: ids.length, errors: errors.slice(0, 10) });
}
