// Réplica de core/industry.py normalize_domain — misma lógica de dedupe,
// mismo idioma. Si algún día cambia una, cambia la otra.
const PUBLIC_SUFFIXES = new Set([
  "co.uk", "com.au", "co.jp", "com.br", "com.mx", "co.nz", "com.ar",
]);

export function normalizeDomain(input: string | null | undefined): string | null {
  if (!input) return null;
  let raw = input.trim().toLowerCase();
  if (!raw.includes("://")) raw = "http://" + raw;

  let host: string;
  try {
    host = new URL(raw).hostname;
  } catch {
    return null;
  }
  host = host.replace(/^www\d?\./, "");
  if (!host || !host.includes(".")) return null;

  const parts = host.split(".");
  if (parts.length > 2) {
    const tail2 = parts.slice(-2).join(".");
    const keep = PUBLIC_SUFFIXES.has(tail2) ? 3 : 2;
    host = parts.slice(-keep).join(".");
  }
  return host;
}
