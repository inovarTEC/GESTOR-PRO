create table subscriptions (
  user_id bigint primary key references users(id) on delete cascade,
  plan text not null check (plan in ('pessoal','profissional','completo')),
  cycle text not null check (cycle in ('mensal','semestral','anual')),
  mp_id text not null unique,
  status text not null,
  paid_until timestamptz,
  updated_at timestamptz not null default now()
);
