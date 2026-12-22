import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { describe, expect, it } from 'vitest'

describe('Der Setupweg eines frischen Clones', () => {
  /**
   * `/src/generated` ist nicht versioniert, und weder `@prisma/client` noch `prisma migrate dev`
   * erzeugen den Client von sich aus: ohne diesen Haken findet ein frischer Clone ihn nicht.
   */
  it('erzeugt den Prisma-Client beim Installieren', async () => {
    const packageJson = JSON.parse(await projectFile('./package.json'))

    expect(packageJson.scripts.postinstall).toBe('prisma generate')
  })

  /**
   * Wer die Befehle nicht in der README findet, findet sie nirgends. Die Anleitung steht auf
   * Englisch und auf Deutsch, und beide müssen vollständig sein. Der Seed gehört dazu:
   * `prisma migrate dev` spielt ihn in Prisma 7 nicht mehr mit ein.
   */
  it.each(['npm install', 'npx prisma migrate dev', 'npx prisma db seed', 'npm run dev'])(
    'nennt „%s“ in beiden Fassungen der README',
    async (command) => {
      expect(await projectFile('./README.md')).toContain(command)
      expect(await projectFile('./README.de.md')).toContain(command)
    },
  )
})

describe('Die Notizen zur Nutzung agentischer Werkzeuge', () => {
  /**
   * Die README soll sagen, wie das Projekt mit KI-Werkzeugen entstanden ist. Ein
   * stehengebliebener Platzhalter fiele sonst niemandem auf.
   */
  it('trägt die Notizen zur Nutzung agentischer Werkzeuge aus, statt sie anzukündigen', async () => {
    const readme = await projectFile('./README.de.md')

    expect(await projectFile('./README.md')).toContain('## Built with AI')
    expect(readme).toContain('## Nutzung agentischer Coding-Tools')
    expect(readme).not.toContain('Wird mit der Implementierung ergänzt')
  })
})

/**
 * Der Schlüssel steht in einer `.env`-Datei, und die sind nicht versioniert. Geprüft wird
 * trotzdem der Inhalt: eine ausgeschriebene Zeichenkette in einer Quelldatei fiele sonst
 * niemandem auf, bis sie öffentlich steht.
 */
describe('Keine Geheimnisse im Repository', () => {
  /**
   * Der lange Schwanz gehört zur Gestalt: das Präfix allein steht auch in einer Anleitung.
   * `sk-` und nicht `sk-proj-`, weil OpenAI mehrere Formen vergibt — persönliche Schlüssel,
   * Projektschlüssel, Dienstkonten. Eine Form zu bewachen hieße, die anderen durchzulassen.
   */
  const keyShape = /sk-[\w-]{20,}/

  it('führt keine versionierte Datei mit der Gestalt eines API-Schlüssels', async () => {
    const versioned = (await git(['ls-files', '-z'])).split('\0').filter(Boolean)

    const withKeyShape: string[] = []
    for (const file of versioned) {
      if (keyShape.test(await projectFile(`./${file}`))) withKeyShape.push(file)
    }

    expect(withKeyShape).toEqual([])
  })

  /**
   * Next lädt `.env` **und** `.env.local`; die README nennt die zweite, das Repository führt
   * die erste. Ein Wächter, der nur einen der beiden Namen deckte, ließe den anderen offen —
   * und es ist der Zufall der Gewohnheit, welcher davon den Schlüssel trägt.
   */
  it.each(['.env', '.env.local', '.env.development.local', '.env.production.local'])(
    'hält „%s" aus der Versionierung heraus',
    async (name) => {
      await expect(git(['check-ignore', name])).resolves.toContain(name)
    },
  )
})

async function git(argv: string[]): Promise<string> {
  const { stdout } = await promisify(execFile)('git', argv, {
    cwd: fileURLToPath(new URL('.', import.meta.url)),
    maxBuffer: 32 * 1024 * 1024,
  })

  return stdout
}

async function projectFile(name: string): Promise<string> {
  return readFile(new URL(name, import.meta.url), 'utf8')
}
