import { NextRequest, NextResponse } from "next/server";
import Papa from "papaparse";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { normalizeDomain } from "@/lib/domain";

export const runtime = "nodejs";

// Columnas exactas que genera core/review.py (review_sheet). Si ese fichero
// cambia sus columnas, esta lista tiene que seguirle — es el contrato entre
// el motor local y esta importación.
interface CsvRow {
  empresa?: string;
  ciudad?: string;
  telefono?: string;
  otros_telefonos?: string;
  web?: string;
  score?: string;
  nivel_sistema?: string;
  REVISAR?: string;
  emails?: string;
  instagram?: string;
  direccion?: string;
  motivos?: string;
  encontrada_buscando?: string;
}

function parseCsv(text: string): CsvRow[] {
  // El fichero se escribe con utf-8-sig (BOM) desde Python; Papa lo tolera,
  // pero lo quitamos a mano por si el BOM viene pegado a la primera cabecera.
  const clean = text.replace(/^\uFEFF/, "");
  const result = Papa.parse<CsvRow>(clean, {
    header: true,
    delimiter: ";",
    skipEmptyLines: true,
  });
  return result.data.filter((r) => r.empresa && r.empresa.trim());
}

export async function POST(req: NextRequest) {
  const form = await req.formData();
  const file = form.get("file");
  const industry = String(form.get("industry") || "").trim();

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Falta el fichero." }, { status: 400 });
  }
  if (!industry) {
    return NextResponse.json({ error: "Falta indicar la industria." }, { status: 400 });
  }

  const text = await file.text();
  const rows = parseCsv(text);
  if (rows.length === 0) {
    return NextResponse.json(
      { error: "El CSV no tiene filas reconocibles. ¿Es el fichero correcto?" },
      { status: 400 }
    );
  }

  const supabase = supabaseAdmin();
  let created = 0;
  let updated = 0;
  const errors: string[] = [];

  for (const row of rows) {
    try {
      const name = (row.empresa || "").trim();
      const website = (row.web || "").trim() || null;
      const domain = normalizeDomain(website);
      const city = (row.ciudad || "").trim() || null;
      const score = row.score ? parseInt(row.score, 10) : 0;

      const signals = {
        motivos: row.motivos || "",
        instagram: row.instagram || "",
        direccion: row.direccion || "",
        otros_telefonos: row.otros_telefonos || "",
        review_note: row.REVISAR || "",
      };

      // Buscar existente por dominio (igual que core/db.py upsert_company).
      // Sin dominio, por nombre+ciudad — más débil, pero es el mismo criterio
      // que usa el motor local.
      let existingId: number | null = null;
      if (domain) {
        const { data } = await supabase
          .from("companies")
          .select("id")
          .eq("domain", domain)
          .maybeSingle();
        existingId = data?.id ?? null;
      } else {
        const { data } = await supabase
          .from("companies")
          .select("id")
          .eq("name", name)
          .eq("city", city)
          .is("domain", null)
          .maybeSingle();
        existingId = data?.id ?? null;
      }

      if (existingId) {
        // Solo se refresca lo que produce el motor de puntuación. El estado
        // comercial, el verdicto y la fecha de seguimiento son del equipo:
        // no se tocan nunca desde una importación.
        const { error } = await supabase
          .from("companies")
          .update({
            score,
            tier: row.nivel_sistema || "unscored",
            signals,
            source_query: row.encontrada_buscando || null,
            phone: row.telefono || undefined,
            website: website || undefined,
            address: row.direccion || undefined,
          })
          .eq("id", existingId);
        if (error) throw error;
        updated++;
      } else {
        const { data: inserted, error } = await supabase
          .from("companies")
          .insert({
            name,
            domain,
            website,
            city,
            phone: row.telefono || null,
            address: row.direccion || null,
            industry,
            source: "csv_import",
            source_query: row.encontrada_buscando || null,
            signals,
            score,
            tier: row.nivel_sistema || "unscored",
            status: "scored",
            commercial_status: "pendiente",
          })
          .select("id")
          .single();
        if (error) throw error;
        existingId = inserted.id;
        created++;
      }

      // Contactos: la columna emails viene unida con " | ".
      if (row.emails && existingId) {
        const emails = row.emails
          .split("|")
          .map((e) => e.trim())
          .filter(Boolean);
        for (const email of emails) {
          await supabase
            .from("contacts")
            .upsert(
              { company_id: existingId, email, source: "csv_import" },
              { onConflict: "company_id,email", ignoreDuplicates: true }
            );
        }
      }
    } catch (err) {
      errors.push(`${row.empresa}: ${(err as Error).message}`);
    }
  }

  await supabase.from("import_log").insert({
    filename: file.name,
    industry,
    rows_total: rows.length,
    rows_new: created,
    rows_updated: updated,
  });

  return NextResponse.json({
    total: rows.length,
    created,
    updated,
    errors: errors.slice(0, 10),
  });
}
