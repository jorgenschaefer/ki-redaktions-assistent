/**
 * Der Seed-Läufer. Er läuft unter `tsx` in Node und deshalb ohne Browser — die Demo-Inhalte
 * entstehen über dieselben Kommandos wie in der Anwendung, nicht aus geschriebenem JSON.
 *
 * Er wird über `npx prisma db seed` aufgerufen; `prisma migrate dev` führt in Prisma 7 keinen
 * Seed mehr aus.
 */
import { seedDemoDraft } from '../src/demo/demo-draft'

const seeded = await seedDemoDraft()

console.log(
  seeded
    ? 'Demo-Draft eingespielt — er steht auf der Startseite.'
    : 'Demo-Draft steht schon da, nichts zu tun.',
)
