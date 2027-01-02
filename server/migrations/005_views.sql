-- each news article's unique readers (views) and every time it was opened (opens);
-- kept apart from the article so saving news never resets them
create table article_views (id text primary key, views integer not null default 0, opens integer not null default 0);
