import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'

describe('Prisma-Client', () => {
  /**
   * `server-only` ist eine Zeichenkette, die kein Typ prüft. Fällt der Import weg, meldet
   * erst `next build` etwas — und der läuft nicht in `npm run check`.
   */
  it('hält sich mit `server-only` vom Browser-Bündel fern', async () => {
    const source = await readFile(new URL('./prisma.ts', import.meta.url), 'utf8')

    expect(source).toMatch(/^import 'server-only'$/m)
  })
})
