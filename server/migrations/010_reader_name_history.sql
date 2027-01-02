-- every name a visitor has commented under, oldest first, so the admin can follow a change of name
create table reader_name_history (
  id bigserial primary key,
  reader text not null,
  name text not null,
  changed_at timestamptz not null default now()
);
create index reader_name_history_reader on reader_name_history (reader, id);
insert into reader_name_history (reader, name) select reader, typed_name from reader_names where typed_name is not null;
