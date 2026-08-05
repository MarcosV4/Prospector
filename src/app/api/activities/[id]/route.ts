import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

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
  const { error } = await supabase
    .from("activities")
    .delete()
    .eq("id", Number((await params).id));
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
