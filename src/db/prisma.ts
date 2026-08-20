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
 * Der Zugang der Tests zu ihrer Datenbank im Arbeitsspeicher, und sonst nichts — kein
 * Schalter für den Betrieb: die Migrationen laufen über `prisma.config.ts` und folgen ihm
 * nicht. Wer ihm im Betrieb folgte, öffnete eine Datenbank, die keine Migration je angefasst
 * hat.
 *
 * Der Name ist bewusst nicht `DATABASE_URL`. Den schreiben `prisma init` und jede Anleitung
 * in die `.env`, und die lädt Next von selbst — die Variable wäre also gesetzt, ohne dass es
 * jemand für diese Anwendung gemeint hätte.
 */
const activeDatabaseUrl = process.env.TEST_DATABASE_URL ?? databaseUrl

/**
 * Der Entwicklungsserver lädt Module bei jeder Änderung neu. Ohne diese Ablage entstünde
 * je Neuladen eine weitere Verbindung, bis SQLite keine mehr annimmt.
 */
const clientRegistry = globalThis as { prismaClient?: PrismaClient }

export const prisma =
  clientRegistry.prismaClient ?? new PrismaClient({ adapter: new PrismaLibSql({ url: activeDatabaseUrl }) })

if (process.env.NODE_ENV !== 'production') clientRegistry.prismaClient = prisma
