-- the ready-made name each browser comments under: the number is handed out once, so no two browsers share it
create table reader_names (reader text primary key, number integer not null unique);
