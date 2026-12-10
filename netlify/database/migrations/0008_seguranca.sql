create table password_resets (
  token_hash text primary key,
  user_id bigint not null references users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table trial_used (
  email_hash text primary key,
  used_at timestamptz not null default now()
);
create table attempts (
  id bigint generated always as identity primary key,
  kind text not null,
  key_hash text not null,
  created_at timestamptz not null default now()
);
create index attempts_lookup on attempts (kind, key_hash, created_at);
