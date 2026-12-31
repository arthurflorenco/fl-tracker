-- ═══════════════════════════════════════════════════════════════════════════
-- 0011 — FL Tracker Intelligence: módulo `inteligencia` (resumos e dicas).
-- Desligado por defeito: envia números somados da empresa a um serviço de IA, por isso liga-se empresa a empresa.
-- As análises guardam-se em `dados_app` (0009), como o resto dos dados da app.
-- ═══════════════════════════════════════════════════════════════════════════
alter table empresas drop constraint modulos_validos;
alter table empresas add constraint modulos_validos
  check (modulos <@ array['painel', 'presencas', 'dashboard', 'projetos', 'financeiro', 'qr', 'elementos', 'notas', 'fotografias', 'inteligencia']);
