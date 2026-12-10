-- Paridade com a v41: veículos completos, atendimentos completos, despensa, contas por mês, checklists.
alter table vehicles add column brand text not null default '';
alter table vehicles add column model text not null default '';
alter table vehicles add column year int;
alter table vehicles add column usage text not null default 'pessoal' check (usage in ('pessoal','trabalho'));
alter table vehicles add column km_start int not null default 0;
alter table vehicles add column electric boolean not null default false;
update vehicles set km_start = km;

-- expenses passa a guardar também os registros detalhados dos veículos.
alter table expenses add column kind text not null default 'outro';
alter table expenses add column place text not null default '';
alter table expenses add column mechanic text not null default '';
alter table expenses add column parts numeric(12,2) not null default 0;
alter table expenses add column labor numeric(12,2) not null default 0;
alter table expenses add column liters numeric(10,2);
alter table expenses add column odometer int;
alter table expenses add column pending boolean not null default false;
alter table expenses add column group_key text;
alter table expenses add column parcel_no int not null default 1;
alter table expenses add column parcel_total int not null default 1;
alter table expenses add column ref text;
create unique index expenses_ref on expenses (user_id, ref) where ref is not null;
create index expenses_user_day on expenses (user_id, spent_on);

create table vehicle_insurance (
  vehicle_id bigint primary key references vehicles(id) on delete cascade,
  user_id bigint not null references users(id) on delete cascade,
  insurer text not null, coverage text not null default '', policy text not null default '',
  total numeric(12,2) not null check (total > 0), parcels int not null check (parcels between 1 and 24),
  first_due date not null, ends_on date
);
create table vehicle_financing (
  vehicle_id bigint primary key references vehicles(id) on delete cascade,
  user_id bigint not null references users(id) on delete cascade,
  bank text not null, parcel numeric(12,2) not null check (parcel > 0),
  parcels int not null check (parcels between 1 and 120), first_due date not null,
  paid_before int not null default 0
);
create table vehicle_reminders (
  id bigint generated always as identity primary key,
  user_id bigint not null references users(id) on delete cascade,
  vehicle_id bigint not null references vehicles(id) on delete cascade,
  name text not null, every_km int not null check (every_km > 0), last_km int not null default 0
);
create table vehicle_tasks (
  id bigint generated always as identity primary key,
  user_id bigint not null references users(id) on delete cascade,
  vehicle_id bigint not null references vehicles(id) on delete cascade,
  text text not null, done boolean not null default false
);

-- Contas: tipo e valor/pagamento por mês.
alter table bills add column kind text not null default 'outra' check (kind in ('cartao','agua','luz','internet','outra'));
create table bill_months (
  bill_id bigint not null references bills(id) on delete cascade,
  user_id bigint not null references users(id) on delete cascade,
  month text not null, amount numeric(12,2), paid_on date,
  primary key (bill_id, month)
);
insert into bill_months (bill_id, user_id, month, paid_on)
  select id, user_id, paid_month, (paid_month || '-01')::date from bills where paid_month ~ '^\d{4}-\d{2}$';

-- Objetivos: tipo e onde guarda.
alter table goals add column kind text not null default 'outro';
alter table goals add column place text not null default '';

-- Listas com preço/quantidade e ligação com a despensa.
alter table list_items add column qty numeric(10,2);
alter table list_items add column unit text not null default '';
alter table list_items add column price numeric(12,2);
alter table list_items add column product_id bigint;
alter table purchases add column store text not null default '';
create table pantry_products (
  id bigint generated always as identity primary key,
  user_id bigint not null references users(id) on delete cascade,
  name text not null, unit text not null default 'un',
  ideal numeric(10,2) not null default 0, qty numeric(10,2) not null default 0,
  price numeric(12,2) not null default 0, price_on date
);

-- Trabalho: atendimento completo.
alter table appointments drop constraint if exists appointments_status_check;
alter table appointments add constraint appointments_status_check check (status in ('agendado','andamento','atendido','nao'));
alter table appointments add column description text not null default '';
alter table appointments add column address text not null default '';
alter table appointments add column location text not null default '';
alter table appointments add column arrived_at timestamp;
alter table appointments add column left_at timestamp;
alter table appointments add column archived boolean not null default false;
alter table appointments add column from_quote boolean not null default false;
alter table appointments add column deleted_at timestamptz;
create table appointment_items (
  id bigint generated always as identity primary key,
  user_id bigint not null references users(id) on delete cascade,
  appointment_id bigint not null references appointments(id) on delete cascade,
  kind text not null check (kind in ('servico','material')),
  description text not null, amount numeric(12,2) not null check (amount >= 0),
  charge boolean not null default true
);
alter table work_entries add column category text not null default 'Outros';
alter table work_entries add column client text not null default '';
alter table work_entries add column group_key text;
alter table work_entries add column parcel_no int not null default 1;
alter table work_entries add column parcel_total int not null default 1;

create table checklists (
  id bigint generated always as identity primary key,
  user_id bigint not null references users(id) on delete cascade,
  name text not null
);
create table checklist_steps (
  id bigint generated always as identity primary key,
  checklist_id bigint not null references checklists(id) on delete cascade,
  text text not null, done boolean not null default false, pos int not null default 0
);

alter table user_settings add column full_day int not null default 4 check (full_day between 1 and 20);
alter table user_settings add column backup_every int not null default 15 check (backup_every in (7,15,30));
alter table user_settings add column onboarded boolean not null default false;

create table restore_snapshots (
  user_id bigint primary key references users(id) on delete cascade,
  data jsonb not null, created_at timestamptz not null default now()
);
update user_settings set onboarded = true;
