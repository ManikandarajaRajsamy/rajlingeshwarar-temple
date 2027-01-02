-- likes and comments on news articles. A reader is a random id kept in their browser: no account, number or address.
create table article_likes (article_id text not null, reader text not null, primary key (article_id, reader));
create table article_comments (id text primary key, article_id text not null, name text not null, body text not null,
  hidden boolean not null default false, created_at timestamptz not null default clock_timestamp());
create index article_comments_article on article_comments (article_id, created_at);
