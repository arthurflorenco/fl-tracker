/**
 * Compressão no dispositivo antes de enviar (fotografias de tablet têm 3–8 MB).
 * Reduz para no máximo 1600 px no lado maior, JPEG, e baixa a qualidade até caber.
 * Também vai ser útil no modo offline (menos espaço no IndexedDB).
 */
function paraJpeg(bitmap: ImageBitmap, maxBytes: number, maxLado: number): string {
  const escala = Math.min(1, maxLado / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * escala)
  canvas.height = Math.round(bitmap.height * escala)
  const ctx = canvas.getContext('2d')!
  // Uma imagem com transparência (captura de ecrã) ficaria com o fundo preto em JPEG.
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)

  for (let q = 0.82; q >= 0.3; q -= 0.12) {
    const url = canvas.toDataURL('image/jpeg', q)
    if ((url.length * 3) / 4 <= maxBytes) return url
  }
  // Com muito detalhe nem a qualidade mais baixa chega: reduz o tamanho.
  if (maxLado > 200) return paraJpeg(bitmap, maxBytes, Math.round(maxLado * 0.75))
  throw new Error('Não foi possível reduzir a fotografia.')
}

/** A fotografia para guardar e a miniatura para as listas. */
export async function prepararFotografia(ficheiro: File, maxBytes: number, maxMiniatura: number) {
  const bitmap = await createImageBitmap(ficheiro, { imageOrientation: 'from-image' })
  try {
    return { dataUrl: paraJpeg(bitmap, maxBytes, 1600), miniatura: paraJpeg(bitmap, maxMiniatura, 560) }
  } finally {
    bitmap.close()
  }
}
