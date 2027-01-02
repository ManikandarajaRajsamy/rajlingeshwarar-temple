-- what the admin sees of each browser: its number, when it came, how often, and the name it comments under
alter table reader_names add column first_seen timestamptz not null default now(), add column last_seen timestamptz not null default now(),
  add column visits integer not null default 0, add column typed_name text;
alter table article_comments add column reader text;
