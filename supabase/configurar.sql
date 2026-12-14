-- Prumo — configuração do banco de dados no Supabase
-- Como usar: no painel do Supabase, abra "SQL Editor", cole tudo isto e clique em "Run".
-- Pode rodar mais de uma vez sem problema.

-- 1) Um "cofre" por pessoa. Os dados já chegam criptografados: o banco guarda só texto embaralhado.
create table if not exists public.cofres (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  versao       int not null default 1,
  -- chave dos dados, embrulhada pela senha dos dados
  sal_senha    text not null,
  iv_senha     text not null,
  chave_senha  text not null,
  -- a mesma chave, embrulhada pelo código de recuperação
  sal_rec      text not null,
  iv_rec       text not null,
  chave_rec    text not null,
  -- os dados criptografados
  iv_dados     text not null,
  dados        text not null,
  rev          bigint not null default 1,
  atualizado_em timestamptz not null default now()
);

-- Permite que pessoas logadas usem a tabela (as regras abaixo limitam cada uma ao próprio cofre).
grant select, insert, update, delete on table public.cofres to authenticated;

-- 2) Segurança por linha: cada pessoa só enxerga e muda o próprio cofre.
alter table public.cofres enable row level security;

drop policy if exists "ler o próprio cofre" on public.cofres;
drop policy if exists "criar o próprio cofre" on public.cofres;
drop policy if exists "atualizar o próprio cofre" on public.cofres;
drop policy if exists "apagar o próprio cofre" on public.cofres;

create policy "ler o próprio cofre" on public.cofres
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "criar o próprio cofre" on public.cofres
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "atualizar o próprio cofre" on public.cofres
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "apagar o próprio cofre" on public.cofres
  for delete to authenticated using ((select auth.uid()) = user_id);

-- 3) Botão "Apagar minha conta e meus dados": apaga a conta de quem está logado (e o cofre junto).
create or replace function public.apagar_minha_conta()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from auth.users where id = (select auth.uid());
$$;

revoke all on function public.apagar_minha_conta() from public, anon;
grant execute on function public.apagar_minha_conta() to authenticated;
