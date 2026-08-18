/**
 * Die eine Angabe, wo die Datenbank liegt: die Migrationen über `prisma.config.ts` und der
 * Client der Anwendung lesen sie aus derselben Zeile. Hartkodiert und nicht aus der Umgebung,
 * damit ein frischer Clone ohne Vorbereitung migrieren und starten kann.
 */
export const databaseUrl = 'file:./prisma/dev.db'
