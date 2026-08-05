-- Prospector — esquema de Supabase (Postgres)
--
-- Espejo de core/db.py (SQLite), la base local donde corre el scraping.
-- Esta base NO recibe escritura desde el scraping directamente: se alimenta
-- por la carga manual del Excel que genera VALIDAR.bat. A partir de ahí,
-- toda la gestión comercial (llamadas, estados, verdictos) vive aquí.
--
-- Ejecutar en Supabase: SQL Editor → pegar → Run.

create table if not exists companies (
  id bigint generated always as identity primary key,
  name text not null,
  domain text unique,
  website text,
  country text,
  city text,
  address text,
  phone text,
  category text,
  description text,
  industry text not null,               -- 'coffee' | 'viales' | ...
  source text,
  source_query text,
  signals jsonb default '{}'::jsonb,     -- texto web, flags, redes sociales...
  score integer default 0,
  tier text default 'unscored',
  score_reasons jsonb default '[]'::jsonb,
  status text default 'new',
  commercial_status text default 'pendiente',
  verdict text,                          -- 'si' | 'no' | 'quizas' | null
  next_action_at date,
  last_activity_at timestamptz,
  created_at timestamptz default now()
);

create table if not exists contacts (
  id bigint generated always as identity primary key,
  company_id bigint not null references companies(id) on delete cascade,
  first_name text,
  last_name text,
  title text,
  email text not null,
  email_kind text,
  verify_status text default 'unverified',
  confidence integer default 50,
  source text,
  created_at timestamptz default now(),
  unique (company_id, email)
);

create table if not exists activities (
  id bigint generated always as identity primary key,
  company_id bigint not null references companies(id) on delete cascade,
  channel text,          -- llamada | visita | email | whatsapp | nota
  outcome text,
  note text,
  created_at timestamptz default now()
);

create table if not exists suppression (
  id bigint generated always as identity primary key,
  value text unique not null,
  reason text,
  created_at timestamptz default now()
);

create table if not exists import_log (
  id bigint generated always as identity primary key,
  filename text,
  industry text,
  rows_total integer,
  rows_new integer,
  rows_updated integer,
  created_at timestamptz default now()
);

create index if not exists idx_companies_industry_tier on companies(industry, tier);
create index if not exists idx_companies_commercial on companies(commercial_status);
create index if not exists idx_contacts_company on contacts(company_id);
create index if not exists idx_activities_company on activities(company_id);

-- RLS: cerrado al cliente. Todo el acceso pasa por las API routes de Next.js,
-- que usan la service_role key (nunca expuesta al navegador). Si en algún
-- momento se llama a Supabase directo desde el cliente, esto lo bloquea
-- por defecto en vez de dejarlo abierto por accidente.
alter table companies enable row level security;
alter table contacts enable row level security;
alter table activities enable row level security;
alter table suppression enable row level security;
alter table import_log enable row level security;
