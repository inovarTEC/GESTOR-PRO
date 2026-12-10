create table bills (
  id bigint generated always as identity primary key,
  user_id bigint not null references users(id) on delete cascade,
  name text not null,
  due_day int not null check (due_day between 1 and 31),
  amount numeric(12,2) not null check (amount >= 0),
  paid_month text
);
create table vehicles (
  id bigint generated always as identity primary key,
  user_id bigint not null references users(id) on delete cascade,
  kind text not null check (kind in ('carro','moto','bike')),
  name text not null,
  km int not null default 0 check (km >= 0)
);
create table lists (
  id bigint generated always as identity primary key,
  user_id bigint not null references users(id) on delete cascade,
  name text not null,
  kind text not null check (kind in ('compra','servico'))
);
create table list_items (
  id bigint generated always as identity primary key,
  list_id bigint not null references lists(id) on delete cascade,
  text text not null,
  done boolean not null default false
);
