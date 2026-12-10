create table user_settings (
  user_id bigint primary key references users(id) on delete cascade,
  profession text not null default '',
  display_name text not null default '',
  phone text not null default '',
  maps text not null default 'apple' check (maps in ('apple','google','waze')),
  last_backup timestamptz
);
