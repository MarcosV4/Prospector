import { createClient } from "@supabase/supabase-js";

// SOLO SERVIDOR. Este cliente usa la service_role key, que se salta RLS por
// completo. Nunca se importa desde un componente marcado "use client" ni se
// expone al navegador — si lo hicieras, cualquiera con la clave tendría
// acceso total a la base de datos.
export function supabaseAdmin() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      "Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en las variables de entorno."
    );
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
