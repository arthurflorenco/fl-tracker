import Link from 'next/link'
import { cookies } from 'next/headers'
import Logo from '@/components/ui/Logo'
import { getI18n } from '@/i18n/server'
import { podeVerArea } from '@/lib/permissions'
import type { Perfil } from '@/modules/utilizadores/schema'
import { empresaPorId } from '@/modules/empresas/queries'
import { registoAtivo } from '@/modules/tempos/queries'
import { moduloLigado } from '@/lib/modulos-regra'
import { NAV } from './nav'
import { MenuMovel, type Item } from './NavLinks'
import { TrabalhoEmCurso } from './TrabalhoEmCurso'
import { BarraLateral, COOKIE_LATERAL } from './BarraLateral'

export async function AppShell({ perfil, children }: { perfil: Perfil; children: React.ReactNode }) {
  const { t } = await getI18n()
  const empresa = empresaPorId(perfil.empresaId)
  const itens: Item[] = NAV.filter((n) => podeVerArea(perfil.papel, n.area) && (!n.modulo || moduloLigado(empresa, n.modulo))).map((n) => ({
    href: n.href,
    label: t.nav[n.label] as string,
    icone: n.icone as Item['icone'],
    principal: n.principal,
  }))
  const ativo = registoAtivo(perfil.id)

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[auto_1fr]">
      <BarraLateral
        itens={itens}
        rotulo={t.nav.principal}
        empresa={empresa?.nome ?? null}
        nome={perfil.nome}
        papel={t.rotulos.papel[perfil.papel]}
        imagem={empresa?.logoUrl}
        recolhidaInicial={(await cookies()).get(COOKIE_LATERAL)?.value === 'recolhida'}
        textos={{ marca: t.nav.marca, recolher: t.nav.recolherMenu, expandir: t.nav.expandirMenu, sair: t.comum.sair }}
      />

      <div className="flex min-w-0 flex-col">
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-3 px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))] lg:hidden">
          <Link href="/admin" className="flex min-w-0 items-center gap-2.5" aria-label={t.nav.marca}>
            <Logo crop="icon" className="h-10 w-auto" />
          </Link>
          <MenuMovel
            itens={itens}
            rotulo={t.nav.principal}
            nome={perfil.nome}
            papel={t.rotulos.papel[perfil.papel]}
            imagem={empresa?.logoUrl}
            textos={{ abrir: t.nav.abrirMenu, fechar: t.nav.fecharMenu, sair: t.comum.sair }}
          />
        </header>

        {ativo && (
          <TrabalhoEmCurso
            registo={{
              id: ativo.id,
              inicio: ativo.inicio,
              criadoEm: ativo.criadoEm,
              obraId: ativo.obraId,
              obraCodigo: ativo.obra?.codigo ?? '',
              etapa: ativo.etapa?.nome ?? '',
              atividade: ativo.atividade?.nome ?? null,
              elemento: ativo.elemento?.referencia ?? null,
            }}
          />
        )}

        <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 pb-12 pt-3 md:px-8 lg:pb-16 lg:pt-10">{children}</main>
      </div>
    </div>
  )
}
