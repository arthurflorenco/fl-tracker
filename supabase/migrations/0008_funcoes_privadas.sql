-- ═══════════════════════════════════════════════════════════════════════════
-- 0008 — Funções fora da API pública (avisos do Supabase "security advisor")
--
-- O Supabase dá EXECUTE às funções novas aos papéis `anon` e `authenticated`
-- diretamente (não só via PUBLIC), por isso o `revoke ... from public` da 0004/0005
-- não chegava: todas ficavam chamáveis em /rest/v1/rpc/<nome>.
--   1. Funções de trigger: ninguém as chama diretamente (o trigger não precisa de EXECUTE).
--   2. Funções de apoio à RLS: só `authenticated` (a RLS corre com o papel de quem pede).
--   3. empresa_imutavel ganha search_path fixo.
-- ═══════════════════════════════════════════════════════════════════════════

alter function public.empresa_imutavel() set search_path = public;

do $$
declare
  f text;
  papeis text := (
    select string_agg(rolname, ', ') from pg_roles where rolname in ('anon', 'authenticated')
  );
begin
  foreach f in array array[
    'registar_historico()', 'proteger_nota()', 'proteger_horas_previstas()', 'proteger_campos()',
    'so_estado_para_campo()', 'etapas_iniciais()', 'empresa_imutavel()', 'so_servidor_importa()'
  ] loop
    execute format('revoke execute on function public.%s from public', f);
    if papeis is not null then
      execute format('revoke execute on function public.%s from %s', f, papeis);
    end if;
  end loop;

  if exists (select 1 from pg_roles where rolname = 'anon') then
    foreach f in array array['meu_papel()', 'e_admin()', 'e_interno()', 'pode_ver_obra(uuid)', 'pode_gerir_projetos()', 'minha_empresa()']
    loop
      execute format('revoke execute on function public.%s from anon', f);
    end loop;
  end if;
end $$;
