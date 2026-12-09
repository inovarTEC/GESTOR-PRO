create table clients (
  id bigint generated always as identity primary key,
  user_id bigint not null references users(id) on delete cascade,
  name text not null,
  phone text not null default '',
  address text not null default ''
);
create table appointments (
  id bigint generated always as identity primary key,
  user_id bigint not null references users(id) on delete cascade,
  client_id bigint not null references clients(id) on delete cascade,
  kind text not null check (kind in ('servico','orcamento','ocorrencia')),
  starts_at timestamp not null,
  amount numeric(12,2) not null default 0 check (amount >= 0),
  status text not null default 'agendado' check (status in ('agendado','atendido','nao')),
  paid_on date
);
create table work_entries (
  id bigint generated always as identity primary key,
  user_id bigint not null references users(id) on delete cascade,
  type text not null check (type in ('ganho','gasto')),
  description text not null,
  amount numeric(12,2) not null check (amount > 0),
  day date not null
);
