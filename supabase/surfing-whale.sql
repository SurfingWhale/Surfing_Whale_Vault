-- Surfing Whale — essays (the darkroom) and posts (writing).
--
-- Run once in Supabase → SQL Editor. Safe to run again: every statement is
-- "if not exists" or "or replace".
--
-- The project may be shared with other sites, so every name carries the
-- surfingwhale_ prefix. Row-level security is on with no policies at all:
-- the anon and publishable keys can neither read nor write these tables. Only
-- the service-role key, which lives on this site's server and nowhere else,
-- can — and the server checks the studio session before it uses it.

create table if not exists public.surfingwhale_essays (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug <> ''),
  title       text not null default '',
  subtitle    text not null default '',
  date        date not null default current_date,
  published   boolean not null default false,
  cover       text not null default '',
  count       integer not null default 0,
  -- Rows of text and photographs, in publishing order. The shape is checked
  -- by the server before it is written (app/api/darkroom/essay/route.ts).
  blocks      jsonb not null default '[]'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.surfingwhale_posts (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug <> ''),
  title       text not null default '',
  standfirst  text not null default '',
  date        date not null default current_date,
  published   boolean not null default false,
  cover       text not null default '',
  words       integer not null default 0,
  blocks      jsonb not null default '[]'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- The public pages ask for one thing: published, newest first.
create index if not exists surfingwhale_essays_published_date
  on public.surfingwhale_essays (published, date desc);
create index if not exists surfingwhale_posts_published_date
  on public.surfingwhale_posts (published, date desc);

create or replace function public.surfingwhale_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists surfingwhale_essays_touch on public.surfingwhale_essays;
create trigger surfingwhale_essays_touch
  before update on public.surfingwhale_essays
  for each row execute function public.surfingwhale_touch();

drop trigger if exists surfingwhale_posts_touch on public.surfingwhale_posts;
create trigger surfingwhale_posts_touch
  before update on public.surfingwhale_posts
  for each row execute function public.surfingwhale_touch();

alter table public.surfingwhale_essays enable row level security;
alter table public.surfingwhale_posts enable row level security;

-- Belt and braces on top of RLS: the public roles hold no grants on these.
revoke all on public.surfingwhale_essays from anon, authenticated;
revoke all on public.surfingwhale_posts from anon, authenticated;

-- Photographs that stand on their own.
--
-- The library (Supabase Storage) holds the files. This holds the one thing a
-- file cannot: what the photograph is of. Without it a photograph could only
-- reach the site inside an essay or a post, which meant writing a piece to
-- show one frame — and the gallery on the home page was a hand-edited array in
-- the repository, so adding a photograph meant a commit.
--
-- `alt` is not optional on a published row. It is what a screen reader says
-- and the only thing search can read; the server refuses to publish without
-- it. Nothing else here is required.
create table if not exists public.surfingwhale_photos (
  -- The object's path in the bucket, e.g. "library/2026-10-02-….webp".
  public_id   text primary key check (public_id <> ''),
  alt         text not null default '',
  category    text not null default 'everyday'
              check (category in ('portraits','everyday','landscapes')),
  published   boolean not null default false,
  -- Denormalised from the object name so the public gallery is one select and
  -- never has to list the bucket with the service-role key.
  url         text not null default '',
  width       integer not null default 0,
  height      integer not null default 0,
  -- Lower sorts first; equal values fall back to newest.
  sort        integer not null default 0,
  taken_at    timestamptz not null default now(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists surfingwhale_photos_published
  on public.surfingwhale_photos (published, sort, taken_at desc);

drop trigger if exists surfingwhale_photos_touch on public.surfingwhale_photos;
create trigger surfingwhale_photos_touch
  before update on public.surfingwhale_photos
  for each row execute function public.surfingwhale_touch();

alter table public.surfingwhale_photos enable row level security;
revoke all on public.surfingwhale_photos from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Projects: the case studies.
--
-- These used to be a Notion database read at build time, behind a gate of
-- Visibility, a #Finished tag and a restriction flag, with a scrubber for
-- anything that looked like a key. That meant a project could only be written
-- somewhere other than the site, and only reached the site if four properties
-- were right. Now a project is written in /studio like a post, and published
-- by one switch.
--
-- The columns are the parts of a case-study header (app/components/
-- CaseHeader.tsx): the kicker above the title, the facts line, the claim, and
-- the "made" rows. `track` is which shelf of the home page it sits on —
-- data analysis, apps, early work — and `featured`/`sort` its place there.
-- A card can point at a hand-written page (`href`, e.g. /work/padel) while its
-- own words are being rewritten here; clear it and the card opens the
-- studio-written version at /work/p/<slug>. `sheets` are the pictures in the
-- folder (mockups, screens, a map), `mark` the icon beside the title,
-- `backdrop` the picture behind the index row.
create table if not exists public.surfingwhale_projects (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug <> ''),
  title       text not null default '',
  -- One or two words, for the home page index, where names sit on one line.
  short       text not null default '',
  kicker      text not null default '',
  claim       text not null default '',
  method      text not null default '',
  track       text not null default 'data'
              check (track in ('data','apps','early')),
  featured    boolean not null default false,
  sort        integer not null default 0,
  href        text not null default '',
  facts       jsonb not null default '[]'::jsonb,   -- ["2026", "Python · GeoPandas", …]
  made        jsonb not null default '[]'::jsonb,   -- [{"label":"Data","value":"BPS 2024"}, …]
  sheets      jsonb not null default '[]'::jsonb,   -- [{"src":"…","alt":"…"}, …] up to three
  mark        text not null default '',
  backdrop    text not null default '',
  link        text not null default '',
  cover       text not null default '',
  date        date not null default current_date,
  published   boolean not null default false,
  words       integer not null default 0,
  blocks      jsonb not null default '[]'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- For a table made from an earlier version of this file.
alter table public.surfingwhale_projects add column if not exists track text not null default 'data';
alter table public.surfingwhale_projects add column if not exists featured boolean not null default false;
alter table public.surfingwhale_projects add column if not exists sort integer not null default 0;
alter table public.surfingwhale_projects add column if not exists href text not null default '';
alter table public.surfingwhale_projects add column if not exists sheets jsonb not null default '[]'::jsonb;
alter table public.surfingwhale_projects add column if not exists mark text not null default '';
alter table public.surfingwhale_projects add column if not exists backdrop text not null default '';
alter table public.surfingwhale_projects drop column if exists section;

create index if not exists surfingwhale_projects_published_date
  on public.surfingwhale_projects (published, date desc);

drop trigger if exists surfingwhale_projects_touch on public.surfingwhale_projects;
create trigger surfingwhale_projects_touch
  before update on public.surfingwhale_projects
  for each row execute function public.surfingwhale_touch();

alter table public.surfingwhale_projects enable row level security;
revoke all on public.surfingwhale_projects from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Copy: the home page's words, edited in /studio → Copy (app/lib/copy.ts).
-- One row per field he has changed; a field with no row shows its default,
-- which is the wording that was in the code. Clearing a field deletes its row.
create table if not exists public.surfingwhale_copy (
  key         text primary key check (key <> ''),
  value       text not null default '',
  updated_at  timestamptz not null default now()
);

drop trigger if exists surfingwhale_copy_touch on public.surfingwhale_copy;
create trigger surfingwhale_copy_touch
  before update on public.surfingwhale_copy
  for each row execute function public.surfingwhale_touch();

alter table public.surfingwhale_copy enable row level security;
revoke all on public.surfingwhale_copy from anon, authenticated;
