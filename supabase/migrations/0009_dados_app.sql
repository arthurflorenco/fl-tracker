-- ═══════════════════════════════════════════════════════════════════════════
-- 0009 — Ponte de lançamento: os dados da app guardados como documentos (JSON)
--
-- Para pôr o rastreador em produção depressa, a app continua a usar o seu modelo
-- (src/lib/mock/store.ts) e cada linha desse modelo é guardada aqui como um documento:
--   (tabela, id) → dados (jsonb)
-- A app carrega tudo ao arrancar e, em cada pedido, só o que mudou desde a última vez
-- (coluna `versao`, que sobe em cada inserção/alteração). Depois de cada ação grava só
-- as linhas novas ou alteradas (ninguém apaga).
--
-- As tabelas relacionais (0001–0008) continuam a ser o destino final: os módulos passam
-- para lá um a um, com a RLS por pessoa. Até lá, a autorização é feita na app
-- (src/lib/permissions.ts, testado) e SÓ o servidor (chave secreta) lê e escreve aqui.
-- ═══════════════════════════════════════════════════════════════════════════

create sequence dados_app_versao;

create table dados_app (
  tabela text not null,
  id text not null,
  empresa_id text not null,
  dados jsonb not null,
  versao bigint not null default nextval('dados_app_versao'),
  alterado_em timestamptz not null default now(),
  primary key (tabela, id)
);
create index on dados_app (versao);
create index on dados_app (empresa_id, tabela);

-- Cada alteração recebe uma versão nova (é assim que as outras instâncias a encontram).
create function public.dados_app_nova_versao() returns trigger
language plpgsql set search_path = public as $$
begin
  new.versao := nextval('dados_app_versao');
  new.alterado_em := now();
  return new;
end $$;
create trigger nova_versao before update on dados_app
  for each row execute function dados_app_nova_versao();

-- RLS ligada e SEM políticas: anon e authenticated não veem nada; só a chave secreta passa.
alter table dados_app enable row level security;

do $$
begin
  revoke execute on function public.dados_app_nova_versao() from public;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on table dados_app from anon, authenticated;
    revoke all on sequence dados_app_versao from anon, authenticated;
    revoke execute on function public.dados_app_nova_versao() from anon, authenticated;
  end if;
end $$;
