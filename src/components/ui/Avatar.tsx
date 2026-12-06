import { cn } from '@/lib/utils'

/** Iniciais: "Arthur Florenço" → "AF". */
const iniciais = (nome: string) =>
  nome
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

/**
 * Foto de perfil. As pessoas não põem fotos suas: mostra-se o logótipo da empresa (`imagem`) num
 * círculo de vidro; sem logótipo, as iniciais.
 */
export function Avatar({
  nome,
  imagem,
  tamanho = 36,
  className,
}: {
  nome: string
  imagem?: string | null
  tamanho?: number
  className?: string
}) {
  return (
    <span
      className={cn('grid shrink-0 place-items-center overflow-hidden rounded-full bg-[#fff] shadow-suave', className)}
      style={{ width: tamanho, height: tamanho }}
      title={nome}
    >
      {imagem ? (
        // Logótipo da empresa (URL externo): <img> simples, sem otimização do Next.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imagem} alt="" className="h-[72%] w-[72%] object-contain" />
      ) : (
        <span className="text-[12px] font-semibold text-[#212D22]">{iniciais(nome)}</span>
      )}
    </span>
  )
}
