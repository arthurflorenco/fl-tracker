import { cn } from '@/lib/utils'

/** Desenho para as obras ainda sem fotografias: uma fachada com caixilharia, nas cores da marca. */
function Fachada({ variante }: { variante: number }) {
  const vidro = 'var(--forma-1)'
  const caixilho = 'var(--serie-2)'
  const janela = (x: number, y: number, w: number, h: number, folhas = 2) => (
    <g key={`${x}-${y}`}>
      <rect x={x} y={y} width={w} height={h} fill={vidro} />
      <path d={`M${x} ${y + h}L${x + w * 0.7} ${y}H${x + w}L${x + w * 0.3} ${y + h}Z`} fill="var(--forma-2)" />
      <rect x={x} y={y} width={w} height={h} fill="none" stroke={caixilho} strokeWidth="9" />
      {Array.from({ length: folhas - 1 }, (_, i) => (
        <path key={i} d={`M${x + (w * (i + 1)) / folhas} ${y}V${y + h}`} stroke={caixilho} strokeWidth="7" />
      ))}
    </g>
  )
  return (
    <svg viewBox="0 0 800 800" preserveAspectRatio="xMidYMid slice" aria-hidden className="size-full">
      <rect width="800" height="800" fill="var(--forma-2)" />
      <circle cx={variante === 1 ? 170 : 640} cy="170" r="105" fill="var(--forma-3)" />
      {variante === 0 && (
        <>
          <path d="M120 360L370 150L620 360V640H120Z" fill="var(--accent)" />
          <path d="M620 400H760V640H620Z" fill="var(--accent-dk)" />
          <path d="M80 375L370 130L660 375" fill="none" stroke={caixilho} strokeWidth="30" strokeLinejoin="round" />
          <path d="M600 400H790" stroke={caixilho} strokeWidth="24" />
          {janela(190, 380, 210, 260, 3)}
          {janela(450, 380, 110, 130)}
          {janela(650, 450, 80, 110, 1)}
        </>
      )}
      {variante === 1 && (
        <>
          <path d="M270 90H620V640H270Z" fill="var(--accent)" />
          <path d="M620 220H760V640H620Z" fill="var(--accent-dk)" />
          <path d="M250 90H640" stroke={caixilho} strokeWidth="24" />
          {[130, 260, 390].flatMap((y) => [janela(310, y, 120, 85), janela(465, y, 120, 85)])}
          {janela(310, 520, 275, 120, 4)}
          {janela(655, 280, 70, 85, 1)}
          {janela(655, 410, 70, 85, 1)}
        </>
      )}
      {variante === 2 && (
        <>
          <path d="M70 250H560V640H70Z" fill="var(--accent)" />
          <path d="M430 360H740V640H430Z" fill="var(--accent-dk)" />
          <path d="M40 250H590" stroke={caixilho} strokeWidth="28" />
          <path d="M410 360H770" stroke={caixilho} strokeWidth="24" />
          {janela(120, 320, 250, 320, 3)}
          {janela(480, 430, 210, 150, 2)}
        </>
      )}
      <path d="M0 625Q220 590 430 630T800 615V800H0Z" fill="var(--forma-3)" />
    </svg>
  )
}

/** Capa da obra: a fotografia mais recente ou, enquanto não há nenhuma, um desenho. Enche o elemento pai. */
export function CapaObra({ obraId, foto, mini, className }: { obraId: string; foto?: string; mini?: boolean; className?: string }) {
  if (foto)
    return (
      // eslint-disable-next-line @next/next/no-img-element -- exige sessão (o otimizador do Next não a tem)
      <img src={`/admin/fotografias/${foto}${mini ? '?m=1' : ''}`} alt="" className={cn('size-full object-cover', className)} />
    )
  const variante = [...obraId].reduce((s, c) => s + c.charCodeAt(0), 0) % 3
  return (
    <div className={cn('size-full', className)}>
      <Fachada variante={variante} />
    </div>
  )
}

/** Sombra por baixo do texto que assenta na capa (o texto é sempre claro, nos dois temas). */
export const sombraCapa = 'absolute inset-0 bg-[linear-gradient(to_top,rgba(20,17,15,0.92),rgba(20,17,15,0.74)_28%,rgba(20,17,15,0)_60%)]'
