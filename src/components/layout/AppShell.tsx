import Link from 'next/link'
import { cookies } from 'next/headers'
import Logo from '@/components/ui/Logo'
import { getI18n } from '@/i18n/server'
import { podeVerArea } from '@/lib/permissions'
import type { Perfil } from '@/modules/utilizadores/schema'
import { empresaPorId } from '@/modules/empresas/queries'
import { registoAtivo } from '@/modules/tempos/queries'
import { moduloLigado } from '@/lib/modulos-regra'
import { GRUPOS, NAV } from './nav'
import { BarraInferior, type GrupoNav, type Item } from './NavLinks'
import { TrabalhoEmCurso } from './TrabalhoEmCurso'
import { Avatar } from '@/components/ui/Avatar'
import { BarraLateral, COOKIE_LATERAL } from './BarraLateral'

export async function AppShell({ perfil, children }: { perfil: Perfil; children: React.ReactNode }) {
  const { t } = await getI18n()
  const empresa = empresaPorId(perfil.empresaId)
  const visiveis = NAV.filter((n) => podeVerArea(perfil.papel, n.area) && (!n.modulo || moduloLigado(empresa, n.modulo)))
  const grupos: GrupoNav[] = GRUPOS.map((g) => ({
    id: g,
    label: t.nav.grupos[g],
    itens: visiveis
      .filter((n) => n.grupo === g)
      .map((n) => ({
        href: n.href,
        label: t.nav[n.label],
        curto: n.barra && t.nav.curto[n.barra],
        icone: n.icone as Item['icone'],
      })),
  })).filter((g) => g.itens.length > 0)
  const comNotas = moduloLigado(empresa, 'notas')
  const comFotos = moduloLigado(empresa, 'fotografias')
  const anotar = comNotas || comFotos ? { comNotas, comFotos } : null
  const ativo = registoAtivo(perfil.id)

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[auto_1fr]">
      <BarraLateral
        grupos={grupos}
        anotar={anotar}
        rotulo={t.nav.principal}
        empresa={empresa?.nome ?? null}
        nome={perfil.nome}
        papel={t.rotulos.papel[perfil.papel]}
        imagem={empresa?.logoUrl}
        recolhidaInicial={(await cookies()).get(COOKIE_LATERAL)?.value === 'recolhida'}
        textos={{ marca: t.nav.marca, recolher: t.nav.recolherMenu, expandir: t.nav.expandirMenu, sair: t.comum.sair }}
      />

      <div className="flex min-w-0 flex-col">
        <header className="no-print relative z-30 px-3 pt-[calc(0.75rem+env(safe-area-inset-top))] lg:hidden">
          <div className="vidro flex items-center justify-between gap-3 rounded-full py-1.5 pl-5 pr-1.5">
            <Link href="/admin" className="flex min-w-0 items-center gap-2.5 py-2" aria-label={t.nav.marca}>
              <Logo crop="icon" className="h-7 w-auto" />
              <Logo crop="nome" className="h-3 w-auto" />
            </Link>
            {/* O guia da demonstração põe aqui o seu botão, para não tapar a página (components/guia/Guia.tsx). */}
            <span id="lugar-guia" className="relative ml-auto" />
            <Avatar nome={perfil.nome} imagem={empresa?.logoUrl} tamanho={42} />
          </div>
        </header>
        <BarraInferior
          grupos={grupos}
          anotar={anotar}
          rotulo={t.nav.principal}
          nome={perfil.nome}
          papel={t.rotulos.papel[perfil.papel]}
          imagem={empresa?.logoUrl}
          textos={{ mais: t.nav.mais, maisTitulo: t.nav.maisTitulo, fechar: t.nav.fecharMenu, sair: t.comum.sair }}
        />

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

        <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 pb-[calc(7.5rem+env(safe-area-inset-bottom))] pt-6 md:px-8 lg:pb-16 lg:pt-10">
          {children}
        </main>
      </div>
    </div>
  )
}
