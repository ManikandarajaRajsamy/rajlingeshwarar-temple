-- the donor's details, kept only when they asked for a tax receipt (80G)
alter table donations add column tax jsonb;
