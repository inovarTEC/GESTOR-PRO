create table if not exists users (
  id bigint generated always as identity primary key,
  email text not null unique,
  password_hash text,
  confirmed_at timestamptz,
  trial_ends_at timestamptz,
  failed_logins int not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists confirmations (
  token_hash text primary key,
  user_id bigint not null references users(id) on delete cascade,
  password_hash text not null,
  created_at timestamptz not null default now()
);
create table if not exists sessions (
  token_hash text primary key,
  user_id bigint not null references users(id) on delete cascade,
  expires_at timestamptz not null
);
