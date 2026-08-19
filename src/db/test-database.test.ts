import { describe, expect, it } from 'vitest'
import './test-database'
import { prisma } from './prisma'

/**
 * Die Testdatenbank ist selbst eine Zusage, und eine, die still bricht: liegt sie im
 * Arbeitsspeicher ohne `cache=shared`, gehört sie der einen Verbindung, die sie geöffnet hat.
 * Prisma öffnet für eine Transaktion eine weitere — und ab da meldet jede Abfrage „no such
 * table“, obwohl die Migrationen gelaufen sind. Diese Prüfung hält das fest, damit die
 * Verbindungszeichenfolge nicht als Zierrat gilt und wegvereinfacht wird.
 */
describe('Testdatenbank', () => {
  it('bleibt dieselbe, wenn Prisma eine zweite Verbindung öffnet', async () => {
    await prisma.$transaction(async (transaction) => {
      await transaction.draft.create({
        data: {
          id: 'transaktion',
          title: 'In einer Transaktion angelegt',
          targetFormat: 'linkedin-post',
          doc: '{"type":"doc","content":[{"type":"paragraph"}]}',
        },
      })
    })

    expect(await prisma.draft.findUnique({ where: { id: 'transaktion' } })).not.toBeNull()
  })
})
