-- ═══════════════════════════════════════════════════════════════════════════
-- 0010 — Salários, trabalhos a mais e pagamentos do cliente
--
-- Valores em €: só a administração lê e escreve (= podeVerFinanceiro em src/lib/permissions.ts).
-- ═══════════════════════════════════════════════════════════════════════════

-- Salário de que saiu o custo/hora (mensal + regras da empresa nesse momento). Null: custo/hora escrito à mão.
alter table custos_hora add column salario jsonb;

-- Regras de salário por empresa (subsídios, encargos, dias). À parte de `empresas`, que toda a equipa lê.
create table empresa_custos (
  empresa_id uuid primary key references empresas (id) default minha_empresa(),
  meses numeric(4, 1) not null default 14 check (meses between 12 and 16),
  encargos_pct numeric(5, 2) not null default 23.75 check (encargos_pct between 0 and 100),
  alimentacao_dia numeric(6, 2) not null default 6 check (alimentacao_dia >= 0),
  outros_mes numeric(8, 2) not null default 0 check (outros_mes >= 0),
  dias_ano numeric(5, 1) not null default 225 check (dias_ano between 100 and 366),
  horas_semana numeric(4, 1) not null default 40 check (horas_semana between 1 and 60)
);

create type tipo_movimento as enum ('extra', 'pagamento');

-- Trabalhos a mais (somam ao valor contratado) e pagamentos recebidos do cliente.
create table obra_movimentos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas (id) default minha_empresa(),
  obra_id uuid not null,
  tipo tipo_movimento not null,
  valor numeric(12, 2) not null check (valor > 0),
  descricao text not null default '',
  data date not null default current_date,
  autor_id uuid references perfis (id) default auth.uid(),
  criado_em timestamptz not null default now(),
  arquivado_em timestamptz,
  constraint obra_movimentos_obra_id_mesma_empresa foreign key (obra_id, empresa_id) references obras (id, empresa_id)
);
create index on obra_movimentos (obra_id) where arquivado_em is null;
create index on obra_movimentos (empresa_id);

create trigger historico_obra_movimentos after insert or update on obra_movimentos
  for each row execute function registar_historico();
create trigger empresa_imutavel before update on obra_movimentos for each row execute function empresa_imutavel();

-- RLS: só administração, só a própria empresa. Sem DELETE (arquivar em vez de apagar).
alter table empresa_custos enable row level security;
alter table obra_movimentos enable row level security;
create policy mesma_empresa on empresa_custos as restrictive for all
  using (empresa_id = (select minha_empresa())) with check (empresa_id = (select minha_empresa()));
create policy mesma_empresa on obra_movimentos as restrictive for all
  using (empresa_id = (select minha_empresa())) with check (empresa_id = (select minha_empresa()));

create policy ler on empresa_custos for select using (e_admin());
create policy criar on empresa_custos for insert with check (e_admin());
create policy editar on empresa_custos for update using (e_admin());
create policy ler on obra_movimentos for select using (e_admin());
create policy criar on obra_movimentos for insert with check (e_admin());
create policy editar on obra_movimentos for update using (e_admin());

-- O histórico destas linhas tem valores em €: fica só para a administração, como o dos custos.
drop policy ler on historico;
create policy ler on historico for select using (
  e_admin()
  or (
    obra_id is not null
    and pode_ver_obra(obra_id)
    and entidade not in ('custos_diretos', 'custos_hora', 'obra_financeiro', 'obra_movimentos')
  )
);
