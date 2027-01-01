-- Details people send from the public registration form; they wait here until the temple approves them.
create table registrations (
  id text primary key,
  data jsonb not null,
  created_at timestamptz not null default now()
);
