alter table expenses add column category text not null default '';
alter table expenses add column payment text not null default 'À vista';
create table purchases (
  id bigint generated always as identity primary key,
  user_id bigint not null references users(id) on delete cascade,
  name text not null,
  total numeric(12,2) not null check (total >= 0),
  bought_on date not null
);
create table pantry (
  id bigint generated always as identity primary key,
  user_id bigint not null references users(id) on delete cascade,
  purchase_id bigint references purchases(id) on delete set null,
  name text not null,
  consumed boolean not null default false
);
