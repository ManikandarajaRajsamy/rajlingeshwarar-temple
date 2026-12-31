create table users (
  id serial primary key,
  username text not null unique,
  role text not null check (role in ('founder', 'admin')),
  password_hash text not null,
  failed_count int not null default 0,
  locked_until timestamptz,
  token_version int not null default 0
);

create table funds (
  id text primary key,
  name_en text not null,
  name_ta text not null default '',
  description text not null default '',
  goal numeric(12,2) not null default 0,
  opening numeric(12,2) not null default 0,
  transfers_in numeric(12,2) not null default 0,
  transfers_out numeric(12,2) not null default 0,
  image text not null default ''
);

-- donors and events keep the same shape the web app uses, stored as JSON
create table families (id text primary key, data jsonb not null, created_at timestamptz not null default clock_timestamp());
create table events (id text primary key, data jsonb not null);

create table donations (
  id text primary key,
  receipt_no text not null default '',
  date date not null,
  fund_id text not null references funds(id),
  donor_name text not null,
  family text not null default '',
  mobile text not null default '',
  amount numeric(12,2) not null check (amount > 0),
  method text not null check (method in ('Cash', 'UPI')),
  status text not null check (status in ('Pending', 'Registered', 'Cancelled')),
  reference text not null default '',
  source text not null check (source in ('web', 'manual', 'seed', 'pooja')),
  event_id text,
  pooja text,
  pooja_date date,
  void_kind text,
  voided_on date,
  replaced_by text,
  created_by text not null,
  created_at timestamptz not null default clock_timestamp()
);
create index donations_date on donations (date desc);
create index donations_receipt on donations (receipt_no);

-- money received is never edited or removed, whatever the application code does
create function protect_donation() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then raise exception 'A recorded payment cannot be deleted'; end if;
  if (new.id, new.receipt_no, new.date, new.fund_id, new.donor_name, new.family, new.amount, new.method)
     is distinct from (old.id, old.receipt_no, old.date, old.fund_id, old.donor_name, old.family, old.amount, old.method)
  then raise exception 'A recorded payment cannot be changed'; end if;
  return new;
end $$;
create trigger donations_protect before update or delete on donations for each row execute function protect_donation();

create table expenses (
  id text primary key,
  date date not null,
  category text not null,
  amount numeric(12,2) not null check (amount > 0),
  fund_id text not null references funds(id),
  method text,
  note text,
  status text not null default 'Approved' check (status in ('Pending', 'Approved', 'Rejected')),
  created_by text not null
);

-- temple profile, page wording, banner, trustees, gallery, news and other single documents
create table documents (key text primary key, data jsonb not null);
create table enquiries (id text primary key, data jsonb not null, created_at timestamptz not null default clock_timestamp());
create table counters (name text primary key, value int not null);
create table audit (id bigserial primary key, at timestamptz not null default now(), username text not null, action text not null, detail text not null default '');
