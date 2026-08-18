/**
 * Die einzige Stelle, die den Prisma-Client erzeugt. Prisma 7 verlangt dafür einen
 * Treiber-Adapter; `libsql` bringt seine Binärdateien als Paket mit, statt sie beim
 * `npm install` zu übersetzen — davon hängt der voraussetzungslose Start ab.
 *
 * `server-only` lässt den Bau scheitern, sobald eine Client-Komponente diesen Weg
 * mitzieht — statt den Client im Browser-Bündel als undurchsichtigen Fehler zu finden.
 */
import 'server-only'
import { PrismaLibSql } from '@prisma/adapter-libsql'
import { PrismaClient } from '@/generated/prisma/client'
import { databaseUrl } from './database-url'

/**
 * `DATABASE_URL` ist der Zugang der Tests, nicht ein Schalter für den Betrieb: die
 * Migrationen laufen über `prisma.config.ts` und folgen ihm nicht. Wer die Variable im
 * Betrieb setzt, zeigt auf eine Datenbank, die keine Migration je angefasst hat.
 */
const activeDatabaseUrl = process.env.DATABASE_URL ?? databaseUrl

/**
 * Der Entwicklungsserver lädt Module bei jeder Änderung neu. Ohne diese Ablage entstünde
 * je Neuladen eine weitere Verbindung, bis SQLite keine mehr annimmt.
 */
const clientRegistry = globalThis as { prismaClient?: PrismaClient }

export const prisma =
  clientRegistry.prismaClient ?? new PrismaClient({ adapter: new PrismaLibSql({ url: activeDatabaseUrl }) })

if (process.env.NODE_ENV !== 'production') clientRegistry.prismaClient = prisma
