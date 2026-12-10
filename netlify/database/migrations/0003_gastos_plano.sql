create table expenses (
  id bigint generated always as identity primary key,
  user_id bigint not null references users(id) on delete cascade,
  vehicle_id bigint references vehicles(id) on delete set null,
  description text not null,
  amount numeric(12,2) not null check (amount > 0),
  spent_on date not null
);
create table plans (
  user_id bigint primary key references users(id) on delete cascade,
  salary numeric(12,2) not null default 0,
  save_pct int not null default 10,
  invest_pct int not null default 10
);
create table extras (
  id bigint generated always as identity primary key,
  user_id bigint not null references users(id) on delete cascade,
  name text not null,
  amount numeric(12,2) not null check (amount > 0),
  freq text not null check (freq in ('mensal','semanal','unico')),
  month text not null
);
create table goals (
  id bigint generated always as identity primary key,
  user_id bigint not null references users(id) on delete cascade,
  name text not null,
  target numeric(12,2) not null check (target > 0),
  saved numeric(12,2) not null default 0 check (saved >= 0),
  deadline text not null
);
