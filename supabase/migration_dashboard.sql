-- Prospector — migración para el Dashboard
-- Ejecutar en Supabase: SQL Editor → pegar → Run.
--
-- Guarda cada cambio de commercial_status con fecha, para poder mostrar
-- "cuántas empresas avanzaron de estado" en el Dashboard con precisión real
-- (antes solo existía el estado actual, sin historial).

create table if not exists company_status_history (
  id bigint generated always as identity primary key,
  company_id bigint not null references companies(id) on delete cascade,
  industry text not null,
  from_status text,
  to_status text not null,
  changed_at timestamptz default now()
);

create index if not exists idx_status_history_industry_date
  on company_status_history(industry, changed_at);
create index if not exists idx_status_history_company
  on company_status_history(company_id);

alter table company_status_history enable row level security;
