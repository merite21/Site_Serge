-- =====================================================================
-- Schéma de la base du catalogue (Supabase / PostgreSQL)
-- À exécuter une fois : Supabase → SQL Editor → coller ce fichier → Run.
-- Puis exécuter supabase/seed.sql pour charger le catalogue de départ.
-- =====================================================================

-- ---------- Tables ----------

create table if not exists public.boutique (
  id          smallint primary key default 1 check (id = 1),  -- une seule ligne
  nom         text not null default 'Ma boutique',
  slogan      text not null default '',
  whatsapp    text not null default '',
  telephone   text not null default '',
  adresse     text not null default '',
  devise      text not null default 'FCFA',
  horaires    text not null default '',
  apropos     text not null default '',
  updated_at  timestamptz not null default now()
);
-- Colonnes ajoutées après la première version (sans effet si elles existent déjà).
alter table public.boutique add column if not exists horaires text not null default '';
alter table public.boutique add column if not exists apropos  text not null default '';

create table if not exists public.categories (
  id          text primary key check (id ~ '^[a-z0-9-]+$'),
  nom         text not null check (length(trim(nom)) > 0),
  icone       text not null default '📦',
  ordre       integer not null default 0,
  updated_at  timestamptz not null default now()
);

create table if not exists public.produits (
  id            text primary key check (id ~ '^[a-z0-9-]+$'),
  categorie_id  text not null references public.categories (id) on update cascade on delete restrict,
  nom           text not null check (length(trim(nom)) > 0),
  description   text not null default '',
  unite         text not null default 'pièce',
  prix_detail   integer not null check (prix_detail >= 0),
  prix_gros     integer check (prix_gros >= 0),
  qte_min_gros  integer check (qte_min_gros >= 1),
  image         text not null default '',
  disponible    boolean not null default true,
  ordre         integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists produits_categorie_idx on public.produits (categorie_id, ordre);

-- Comptes autorisés à modifier le catalogue (ajoutés à la main, voir LISEZMOI).
create table if not exists public.admins (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);

insert into public.boutique (id) values (1) on conflict do nothing;

-- ---------- Date de mise à jour automatique ----------

create or replace function public.maj_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists boutique_maj on public.boutique;
create trigger boutique_maj before update on public.boutique for each row execute function public.maj_updated_at();
drop trigger if exists categories_maj on public.categories;
create trigger categories_maj before update on public.categories for each row execute function public.maj_updated_at();
drop trigger if exists produits_maj on public.produits;
create trigger produits_maj before update on public.produits for each row execute function public.maj_updated_at();

-- ---------- Sécurité (Row Level Security) ----------
-- Tout le monde peut LIRE le catalogue ; seuls les comptes présents dans « admins » peuvent le MODIFIER.

-- SECURITY INVOKER suffit : la politique « voir son statut » (plus bas) laisse chacun lire sa propre ligne.
create or replace function public.est_admin() returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;
revoke all on function public.est_admin() from public, anon;
grant execute on function public.est_admin() to authenticated;

alter table public.boutique   enable row level security;
alter table public.categories enable row level security;
alter table public.produits   enable row level security;
alter table public.admins     enable row level security;

drop policy if exists "lecture publique" on public.boutique;
create policy "lecture publique" on public.boutique for select to anon, authenticated using (true);
drop policy if exists "admins modifient" on public.boutique;
create policy "admins modifient" on public.boutique for update to authenticated
  using ((select public.est_admin())) with check ((select public.est_admin()));

drop policy if exists "lecture publique" on public.categories;
create policy "lecture publique" on public.categories for select to anon, authenticated using (true);
drop policy if exists "admins gèrent" on public.categories;
create policy "admins gèrent" on public.categories for all to authenticated
  using ((select public.est_admin())) with check ((select public.est_admin()));

drop policy if exists "lecture publique" on public.produits;
create policy "lecture publique" on public.produits for select to anon, authenticated using (true);
drop policy if exists "admins gèrent" on public.produits;
create policy "admins gèrent" on public.produits for all to authenticated
  using ((select public.est_admin())) with check ((select public.est_admin()));

-- Un admin peut seulement vérifier sa propre ligne ; aucune écriture via l'API.
drop policy if exists "voir son statut" on public.admins;
create policy "voir son statut" on public.admins for select to authenticated
  using (user_id = (select auth.uid()));

-- ---------- Photos des articles (Storage) ----------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('produits', 'produits', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "admins envoient des photos" on storage.objects;
create policy "admins envoient des photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'produits' and (select public.est_admin()));
drop policy if exists "admins suppriment des photos" on storage.objects;
create policy "admins suppriment des photos" on storage.objects for delete to authenticated
  using (bucket_id = 'produits' and (select public.est_admin()));

-- ---------- Demandes envoyées depuis le site (WhatsApp) ----------
-- Chaque clic sur un bouton WhatsApp crée une demande avec une référence reprise dans le message.
-- Les visiteurs peuvent seulement en CRÉER ; seuls les admins peuvent les lire et les suivre.

create table if not exists public.demandes (
  id            bigint generated always as identity primary key,
  code          text not null unique check (code ~ '^[A-Z]-[A-Z0-9]{6}$'),
  type          text not null check (type in ('prix', 'commande', 'rupture', 'question')),
  statut        text not null default 'nouvelle' check (statut in ('nouvelle', 'en_cours', 'vendue', 'annulee')),
  client        text not null default '' check (length(client) <= 120),
  details       text not null default '' check (length(details) <= 500),
  articles      jsonb not null default '[]'::jsonb
                check (jsonb_typeof(articles) = 'array' and jsonb_array_length(articles) <= 100 and pg_column_size(articles) < 30000),
  total_estime  integer check (total_estime >= 0),
  montant_vente integer check (montant_vente >= 0),
  note          text not null default '' check (length(note) <= 1000),
  vendue_le     timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table public.demandes add column if not exists vendue_le timestamptz;
create index if not exists demandes_date_idx on public.demandes (created_at desc);

-- À la création : date et statut imposés par la base, quoi qu'envoie le navigateur.
create or replace function public.demandes_creation() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.created_at := now();
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists demandes_creation on public.demandes;
create trigger demandes_creation before insert on public.demandes for each row execute function public.demandes_creation();
drop trigger if exists demandes_maj on public.demandes;
create trigger demandes_maj before update on public.demandes for each row execute function public.maj_updated_at();

alter table public.demandes enable row level security;

drop policy if exists "visiteurs créent" on public.demandes;
create policy "visiteurs créent" on public.demandes for insert to anon, authenticated
  with check (statut = 'nouvelle' and montant_vente is null and vendue_le is null and note = '');
drop policy if exists "admins lisent" on public.demandes;
create policy "admins lisent" on public.demandes for select to authenticated using ((select public.est_admin()));
drop policy if exists "admins suivent" on public.demandes;
create policy "admins suivent" on public.demandes for update to authenticated
  using ((select public.est_admin())) with check ((select public.est_admin()));
drop policy if exists "admins suppriment" on public.demandes;
create policy "admins suppriment" on public.demandes for delete to authenticated using ((select public.est_admin()));
