create schema if not exists extensions;
create extension if not exists vector with schema extensions;

do $$
begin
  if not exists (
    select 1
    from pg_extension e
    join pg_namespace n on n.oid = e.extnamespace
    where e.extname = 'vector' and n.nspname = 'extensions'
  ) then
    raise exception 'Extension "vector" must be installed in schema "extensions". Run: drop extension vector; create extension vector with schema extensions;';
  end if;
end
$$;

grant usage on schema extensions to anon, authenticated, service_role;

create table public.knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  source_id text not null check (source_id ~ '^[a-z0-9][a-z0-9-]{0,78}[a-z0-9]$'),
  title text not null check (length(btrim(title)) > 0),
  source_type text not null check (source_type in ('general_hardware', 'beresin_docs')),
  category text not null check (length(btrim(category)) > 0),
  language text not null default 'id' check (language in ('id', 'en')),
  chunk_index integer not null check (chunk_index >= 0),
  content text not null check (length(btrim(content)) > 0),
  content_hash text not null,
  embedding extensions.vector(384) not null,
  embedding_model text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (source_id, chunk_index)
);

create index knowledge_chunks_embedding_idx
  on public.knowledge_chunks using hnsw (embedding extensions.vector_cosine_ops);
create index knowledge_chunks_source_type_idx on public.knowledge_chunks (source_type);

create trigger knowledge_chunks_updated_at before update on public.knowledge_chunks
  for each row execute function public.set_updated_at();

alter table public.knowledge_chunks enable row level security;

revoke all on public.knowledge_chunks from public, anon, authenticated;
grant select, insert, update, delete on public.knowledge_chunks to service_role;

create function public.match_knowledge_chunks(
  query_embedding extensions.vector(384),
  match_count integer default 5,
  min_similarity double precision default 0.75,
  filter_source_types text[] default null
)
returns table (
  id uuid,
  source_id text,
  title text,
  source_type text,
  category text,
  language text,
  chunk_index integer,
  content text,
  similarity double precision
)
language sql
stable
security definer
set search_path = ''
as $$
  with ranked as (
    select
      k.id,
      k.source_id,
      k.title,
      k.source_type,
      k.category,
      k.language,
      k.chunk_index,
      k.content,
      (1 - (k.embedding operator(extensions.<=>) query_embedding))::double precision as similarity
    from public.knowledge_chunks k
    where filter_source_types is null or k.source_type = any (filter_source_types)
    order by k.embedding operator(extensions.<=>) query_embedding asc
    limit least(greatest(coalesce(match_count, 5), 1), 12)
  )
  select r.id, r.source_id, r.title, r.source_type, r.category, r.language,
         r.chunk_index, r.content, r.similarity
  from ranked r
  where r.similarity >= coalesce(min_similarity, 0.75)
  order by r.similarity desc;
$$;

revoke execute on function public.match_knowledge_chunks(extensions.vector, integer, double precision, text[])
  from public;
grant execute on function public.match_knowledge_chunks(extensions.vector, integer, double precision, text[])
  to anon, authenticated, service_role;
