-- ═══════════════════════════════════════════════════════════════════════════
-- 0007 — Rastreador de tempo (1.ª entrega por módulos), presença e histórico importado
--
-- 1. Módulos por empresa (= src/modules/empresas/schema.ts MODULOS) e logótipo.
-- 2. Registos de tempo: quilómetros e vão (como no formulário antigo).
-- 3. Histórico importado de folhas de cálculo (origem 'importacao'): horas ao minuto e
--    alguns registos sobrepostos — ficam como estavam, fora das regras de quartos de hora
--    e de sobreposição. SÓ o servidor (sem utilizador) pode gravar origem 'importacao'.
-- 4. Presença: entrada/saída da manhã e da tarde, uma linha por pessoa e por dia.
-- ═══════════════════════════════════════════════════════════════════════════

-- ─── 1. Módulos e logótipo ─────────────────────────────────────────────────
alter table empresas
  add column modulos text[] not null
    default array['painel', 'presencas', 'dashboard', 'projetos', 'financeiro', 'qr', 'elementos', 'notas', 'fotografias'],
  add column logo_url text;
alter table empresas add constraint modulos_validos
  check (modulos <@ array['painel', 'presencas', 'dashboard', 'projetos', 'financeiro', 'qr', 'elementos', 'notas', 'fotografias']);

-- ─── 2. Quilómetros e vão ──────────────────────────────────────────────────
alter table registos_tempo
  add column km numeric(7, 1) check (km is null or km between 0 and 2000),
  add column vao text check (vao is null or char_length(vao) <= 60);

-- ─── 3. Histórico importado ────────────────────────────────────────────────
alter table registos_tempo
  drop constraint inicio_em_quartos,
  drop constraint fim_em_quartos,
  drop constraint sem_sobreposicao;
alter table registos_tempo
  add constraint inicio_em_quartos check (origem = 'importacao' or extract(epoch from inicio)::bigint % 900 = 0),
  add constraint fim_em_quartos check (origem = 'importacao' or fim is null or extract(epoch from fim)::bigint % 900 = 0),
  add constraint sem_sobreposicao exclude using gist (
    perfil_id with =,
    tstzrange(inicio, coalesce(fim, 'infinity'::timestamptz), '[)') with &&
  ) where (arquivado_em is null and origem <> 'importacao');

-- Ninguém com sessão marca um registo como importado (seria uma forma de fugir às regras acima).
create function public.so_servidor_importa() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.origem = 'importacao' and auth.uid() is not null
     and (tg_op = 'INSERT' or old.origem is distinct from new.origem) then
    raise exception 'Só a importação pode usar a origem importacao.' using errcode = 'insufficient_privilege';
  end if;
  return new;
end $$;
create trigger so_servidor_importa before insert or update on registos_tempo
  for each row execute function so_servidor_importa();

-- ─── 4. Presença ───────────────────────────────────────────────────────────
create table presencas (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default minha_empresa() references empresas (id),
  perfil_id uuid not null,
  dia date not null,
  entrada_manha time,
  saida_manha time,
  entrada_tarde time,
  saida_tarde time,
  -- Minutos presentes (= minutosPresentes em src/modules/presencas/schema.ts).
  minutos integer generated always as (
    coalesce(extract(epoch from (saida_manha - entrada_manha))::integer / 60, 0)
    + coalesce(extract(epoch from (saida_tarde - entrada_tarde))::integer / 60, 0)
  ) stored,
  origem origem not null default 'manual',
  criado_em timestamptz not null default now(),
  alterado_em timestamptz not null default now(),
  foreign key (perfil_id, empresa_id) references perfis (id, empresa_id),
  unique (perfil_id, dia),
  constraint manha_completa check ((entrada_manha is null) = (saida_manha is null) and (saida_manha is null or saida_manha > entrada_manha)),
  constraint tarde_completa check ((entrada_tarde is null) = (saida_tarde is null) and (saida_tarde is null or saida_tarde > entrada_tarde)),
  constraint algum_periodo check (entrada_manha is not null or entrada_tarde is not null),
  constraint tarde_depois_da_manha check (saida_manha is null or entrada_tarde is null or entrada_tarde >= saida_manha)
);
create index on presencas (empresa_id, dia);

create trigger historico_presencas after insert or update on presencas
  for each row execute function registar_historico();
create trigger empresa_imutavel before update on presencas
  for each row execute function empresa_imutavel();
create trigger proteger_campos before insert or update on presencas
  for each row execute function proteger_campos('perfil_id', 'dia', 'criado_em');
create trigger so_servidor_importa before insert or update on presencas
  for each row execute function so_servidor_importa();

alter table presencas enable row level security;
create policy mesma_empresa on presencas as restrictive for all
  using (empresa_id = (select minha_empresa())) with check (empresa_id = (select minha_empresa()));
-- Cada pessoa vê a sua presença; a administração vê a de todos (dashboard).
create policy ler on presencas for select using (perfil_id = (select auth.uid()) or e_admin());
-- Como as horas à mão: a própria presença, só nos últimos 7 dias. A administração corrige sempre.
create policy criar on presencas for insert with check (
  e_admin() or (perfil_id = (select auth.uid()) and dia between current_date - 7 and current_date)
);
create policy editar on presencas for update using (
  e_admin() or (perfil_id = (select auth.uid()) and dia >= current_date - 7)
) with check (e_admin() or (perfil_id = (select auth.uid()) and dia between current_date - 7 and current_date));
-- Sem política de DELETE: ninguém apaga.
