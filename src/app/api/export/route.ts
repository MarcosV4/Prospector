import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { STATE_LABELS } from "@/lib/pipeline";

export const runtime = "nodejs";

// Mismas columnas que genera core/review.py (review_sheet), para que este
// CSV se abra igual en tu flujo de revisión asistida sin tener que adaptar
// nada. TU_VEREDICTO y POR_QUE quedan vacías a propósito — son para llenar
// a mano, igual que en la versión local.
const HEADERS = [
  "TU_VEREDICTO", "POR_QUE", "empresa", "ciudad", "telefono", "otros_telefonos",
  "web", "score", "nivel_sistema", "REVISAR", "n_emails", "emails", "instagram",
  "direccion", "motivos", "encontrada_buscando", "estado_comercial",
  "tu_verdicto_guardado", "proxima_accion", "ultima_gestion", "estado",
];

function csvEscape(value: string): string {
  if (value.includes(";") || value.includes('"') || value.includes("\n")) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const industry = sp.get("industry") || "coffee";
  const tier = sp.get("tier");
  const state = sp.get("state");
  const search = sp.get("search");
  const minScore = sp.get("minScore");
  const onlyPhone = sp.get("onlyPhone") === "1";
  const verdict = sp.get("verdict");
  const dateFrom = sp.get("dateFrom");
  const dateTo = sp.get("dateTo");

  const supabase = supabaseAdmin();
  let query = supabase.from("companies").select("*").eq("industry", industry);

  if (tier && tier !== "all") query = query.eq("tier", tier);
  if (state) query = query.eq("commercial_status", state);
  if (search) query = query.or(`name.ilike.%${search}%,city.ilike.%${search}%`);
  if (minScore) query = query.gte("score", parseInt(minScore, 10));
  if (onlyPhone) query = query.not("phone", "is", null);
  if (verdict === "sin") query = query.is("verdict", null);
  else if (verdict) query = query.eq("verdict", verdict);
  if (dateFrom) query = query.gte("created_at", dateFrom);
  if (dateTo) query = query.lte("created_at", `${dateTo}T23:59:59`);

  const { data: companies, error } = await query.order("score", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const ids = (companies || []).map((c) => c.id);
  const emailsByCompany = new Map<number, string[]>();
  if (ids.length > 0) {
    const { data: contactRows } = await supabase
      .from("contacts")
      .select("company_id, email")
      .in("company_id", ids);
    for (const row of contactRows || []) {
      const list = emailsByCompany.get(row.company_id) || [];
      list.push(row.email);
      emailsByCompany.set(row.company_id, list);
    }
  }

  const lines = [HEADERS.join(";")];
  for (const c of companies || []) {
    const signals = c.signals || {};
    const emails = emailsByCompany.get(c.id) || [];
    const row = [
      "", // TU_VEREDICTO — a llenar a mano
      "", // POR_QUE — a llenar a mano
      c.name || "",
      c.city || "",
      c.phone || "",
      signals.otros_telefonos || "",
      c.website || "",
      String(c.score ?? ""),
      c.tier || "",
      signals.review_note || "",
      String(emails.length),
      emails.join(" | "),
      signals.instagram || "",
      c.address || signals.direccion || "",
      signals.motivos || "",
      c.source_query || "",
      STATE_LABELS[c.commercial_status] || c.commercial_status || "",
      c.verdict || "",
      c.next_action_at || "",
      (c.last_activity_at || "").slice(0, 10),
      c.status || "",
    ];
    lines.push(row.map((v) => csvEscape(String(v))).join(";"));
  }

  // BOM al inicio para que Excel detecte UTF-8 (mismo truco que utf-8-sig en Python).
  const csv = "\uFEFF" + lines.join("\r\n");
  const filename = `export_${industry}_${new Date().toISOString().slice(0, 10)}.csv`;

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
