// Espejo de core/db.py COMMERCIAL_STATES y core/pipeline.py CHANNELS.
// Si se añade un estado aquí, hay que añadirlo también en el Python local
// para que el CSV y la web hablen el mismo idioma.
export const COMMERCIAL_STATES: [string, string][] = [
  ["pendiente", "Pendiente"],
  ["contactado", "Contactado"],
  ["seguimiento", "Seguimiento pendiente"],
  ["interesado", "Interesado"],
  ["cliente", "Cliente"],
  ["descartado", "Descartado"],
];

export const STATE_LABELS: Record<string, string> = Object.fromEntries(COMMERCIAL_STATES);

export const CHANNELS: [string, string][] = [
  ["llamada", "Llamada"],
  ["visita", "Visita"],
  ["email", "Email"],
  ["whatsapp", "WhatsApp"],
  ["nota", "Nota"],
];

export const CHANNEL_LABELS: Record<string, string> = Object.fromEntries(CHANNELS);
