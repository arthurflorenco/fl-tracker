'use client'
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type SelectHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'
import Logo from './Logo'
import { controlo } from './controlo'

type Opcao = { texto: string; inativa: boolean }
const useEfeitoLayout = typeof window === 'undefined' ? useEffect : useLayoutEffect

/**
 * Lista de opções com o desenho da app em vez do menu do sistema.
 * Por baixo continua um <select>: mostra o valor, vai no formulário, valida e dispara `onChange`. O botão por cima abre
 * a lista (Popover API, por isso fica à frente de cartões e janelas). Browsers sem popover usam o menu do sistema
 * (ver `.opcoes` em globals.css).
 */
export function Select({
  className,
  forma = 'campo',
  children,
  id,
  disabled,
  'aria-label': rotulo,
  ...p
}: SelectHTMLAttributes<HTMLSelectElement> & { forma?: 'campo' | 'pilula' }) {
  const uid = useId()
  const nativo = useRef<HTMLSelectElement>(null)
  const botao = useRef<HTMLButtonElement>(null)
  const lista = useRef<HTMLDivElement>(null)
  const estavaAberta = useRef(false)
  const sitio = useRef({ top: 0, left: 0 })
  const procura = useRef({ texto: '', quando: 0 })
  const [aberta, setAberta] = useState(false)
  const [opcoes, setOpcoes] = useState<Opcao[]>([])
  const [ativa, setAtiva] = useState(-1)
  const [escolhidaEm, setEscolhidaEm] = useState(-1)
  const [texto, setTexto] = useState('')

  // O valor em voz alta para leitores de ecrã: segue o <select>, também quando muda por fora.
  useEfeitoLayout(() => {
    const atual = nativo.current?.selectedOptions[0]?.text ?? ''
    if (atual !== texto) setTexto(atual)
  })
  useEffect(() => {
    const f = nativo.current?.form
    const aoRepor = () => setTimeout(() => setTexto(nativo.current?.selectedOptions[0]?.text ?? ''))
    f?.addEventListener('reset', aoRepor)
    return () => f?.removeEventListener('reset', aoRepor)
  }, [])

  // A lista está presa ao sítio do botão: se o botão sair do sítio, fecha. Conta a posição e não o evento, porque o
  // último "scroll" de um deslize pode chegar já depois do toque que abriu a lista.
  useEffect(() => {
    if (!aberta) return
    const fechar = () => lista.current?.hidePopover()
    const aoAndar = () => {
      const r = botao.current?.getBoundingClientRect()
      if (!r || Math.abs(r.top - sitio.current.top) > 4 || Math.abs(r.left - sitio.current.left) > 4) fechar()
    }
    window.addEventListener('scroll', aoAndar, true)
    window.addEventListener('resize', fechar)
    return () => {
      window.removeEventListener('scroll', aoAndar, true)
      window.removeEventListener('resize', fechar)
    }
  }, [aberta])
  useEfeitoLayout(() => {
    if (aberta) lista.current?.querySelector(`[data-i="${ativa}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [aberta, ativa])

  function abrir() {
    const s = nativo.current!
    const l = lista.current!
    const r = botao.current!.getBoundingClientRect()
    sitio.current = { top: r.top, left: r.left }
    const abaixo = innerHeight - r.bottom - 20
    const acima = r.top - 20
    const paraCima = abaixo < Math.min(300, s.options.length * 46 + 12) && acima > abaixo
    const maior = Math.max(0, ...Array.from(s.options, (o) => o.text.length))
    const largura = Math.min(Math.max(r.width, maior > 24 ? 300 : 200), innerWidth - 24)
    Object.assign(l.style, {
      width: `${largura}px`,
      left: `${Math.max(12, Math.min(r.left, innerWidth - largura - 12))}px`,
      top: paraCima ? 'auto' : `${r.bottom + 8}px`,
      bottom: paraCima ? `${innerHeight - r.top + 8}px` : 'auto',
      maxHeight: `${Math.min(360, paraCima ? acima : abaixo)}px`,
    })
    setOpcoes(Array.from(s.options, (o) => ({ texto: o.text, inativa: o.disabled })))
    setAtiva(s.selectedIndex)
    setEscolhidaEm(s.selectedIndex)
    l.showPopover()
    setAberta(true)
  }
  const fechar = () => lista.current?.hidePopover()

  function escolher(i: number) {
    const s = nativo.current!
    if (!s.options[i] || s.options[i].disabled) return
    fechar()
    if (s.selectedIndex === i) return
    s.selectedIndex = i
    setTexto(s.options[i].text)
    s.dispatchEvent(new Event('change', { bubbles: true }))
  }

  function mover(de: number, passo: number) {
    for (let i = de; i >= 0 && i < opcoes.length; i += passo) if (!opcoes[i].inativa) return setAtiva(i)
  }

  function tecla(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (!aberta) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault()
        abrir()
      }
      return
    }
    const acoes: Record<string, () => void> = {
      ArrowDown: () => mover(ativa + 1, 1),
      ArrowUp: () => mover(ativa - 1, -1),
      Home: () => mover(0, 1),
      End: () => mover(opcoes.length - 1, -1),
      Enter: () => escolher(ativa),
      ' ': () => escolher(ativa),
      Escape: fechar,
    }
    if (e.key === 'Tab') return fechar()
    if (acoes[e.key]) {
      e.preventDefault()
      return acoes[e.key]()
    }
    if (e.key.length !== 1) return
    // Escrever o início do nome salta para essa opção.
    const agora = Date.now()
    procura.current = { texto: (agora - procura.current.quando > 700 ? '' : procura.current.texto) + e.key.toLowerCase(), quando: agora }
    const i = opcoes.findIndex((o) => !o.inativa && o.texto.toLowerCase().startsWith(procura.current.texto))
    if (i >= 0) setAtiva(i)
  }

  return (
    <span className={cn('opcoes relative', forma === 'pilula' ? 'inline-block' : 'block w-full')}>
      <button
        ref={botao}
        id={id ?? p.name}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={aberta}
        aria-controls={`${uid}-lista`}
        aria-activedescendant={aberta && ativa >= 0 ? `${uid}-${ativa}` : undefined}
        aria-label={rotulo}
        disabled={disabled}
        // Tocar fora fecha a lista antes do clique: sem isto, tocar no botão voltava a abri-la.
        onPointerDown={() => (estavaAberta.current = aberta)}
        onClick={() => {
          if (!estavaAberta.current) abrir()
          estavaAberta.current = false
        }}
        onKeyDown={tecla}
        className={cn(
          'opcoes-botao absolute inset-0 z-[1] size-full cursor-pointer outline-none focus-visible:shadow-[inset_0_0_0_2px_var(--accent)] aria-expanded:shadow-[inset_0_0_0_2px_var(--accent)] disabled:cursor-default',
          forma === 'pilula' ? 'rounded-full' : 'rounded-[var(--radius-ctl)]',
        )}
      >
        <span className="sr-only">{texto}</span>
      </button>
      <select
        ref={nativo}
        tabIndex={-1}
        aria-hidden
        disabled={disabled}
        // Um campo obrigatório por preencher recebe o foco do browser: passa para o botão.
        onFocus={() => botao.current?.offsetParent && botao.current.focus()}
        className={cn(
          controlo,
          'opcoes-valor appearance-none truncate pr-10',
          forma === 'pilula' && 'min-h-11 w-auto rounded-full py-0 pr-9 text-[15px] font-medium',
          className,
        )}
        {...p}
      >
        {children}
      </select>
      <div
        ref={lista}
        id={`${uid}-lista`}
        popover="auto"
        role="listbox"
        aria-label={rotulo}
        onToggle={(e) => setAberta(e.newState === 'open')}
        // Dentro de um <label>, um clique na lista voltava a carregar no botão.
        onClick={(e) => e.preventDefault()}
        onMouseDown={(e) => e.preventDefault()}
        className="opcoes-lista vidro-forte fixed m-0 overflow-y-auto overscroll-contain rounded-[26px] p-2 text-left text-white"
      >
        {aberta &&
          opcoes.map((o, i) => {
            const escolhida = i === escolhidaEm
            return (
              <div
                key={i}
                id={`${uid}-${i}`}
                data-i={i}
                role="option"
                aria-selected={escolhida}
                aria-disabled={o.inativa || undefined}
                onClick={() => escolher(i)}
                onPointerMove={() => !o.inativa && ativa !== i && setAtiva(i)}
                className={cn(
                  'flex mt-0.5 min-h-11 cursor-pointer items-center justify-between gap-4 rounded-[19px] px-4 py-2 text-[15px] font-semibold first:mt-0',
                  ativa === i && 'bg-white/10',
                  escolhida && 'bg-accent text-on-accent',
                  o.inativa && 'cursor-default text-text-dim',
                )}
              >
                <span className="min-w-0 break-words">{o.texto}</span>
                {escolhida && <Logo crop="icon" mono className="h-[15px] shrink-0" />}
              </div>
            )
          })}
      </div>
    </span>
  )
}
