-- website use per day (India time): visitors = different phones and browsers, visits = times the website was opened,
-- readers = first readings of an article, reads = times an article was opened
create table site_visits (day date primary key, visitors integer not null default 0, visits integer not null default 0,
  readers integer not null default 0, reads integer not null default 0);
