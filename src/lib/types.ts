export interface Company {
  id: number;
  name: string;
  domain: string | null;
  website: string | null;
  city: string | null;
  phone: string | null;
  address: string | null;
  industry: string;
  score: number;
  tier: string;
  signals: {
    motivos?: string;
    instagram?: string;
    review_note?: string;
    otros_telefonos?: string;
  } | null;
  commercial_status: string;
  verdict: string | null;
  next_action_at: string | null;
  last_activity_at: string | null;
}

export interface Activity {
  id: number;
  company_id: number;
  channel: string;
  outcome: string | null;
  note: string | null;
  created_at: string;
}
