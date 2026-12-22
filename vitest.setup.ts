import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach } from 'vitest'

afterEach(cleanup)

/**
 * ProseMirror liest seine DOM-Beobachtungen über einen eigenen Zeitgeber nach. Endet die Datei
 * vorher, baut Vitest das `document` ab, und der Zeitgeber wirft in den fertigen Testlauf. Der
 * echte Zeitgeber wird hier festgehalten, weil manche Tests ihn durch einen falschen ersetzen.
 */
const realSetTimeout = globalThis.setTimeout
afterAll(() => new Promise<void>((resolve) => void realSetTimeout(resolve, 50)))

/**
 * jsdom kennt die Geometrie eines Bereichs nicht. ProseMirror fragt sie ab, sobald es zur
 * Auswahl scrollen will — ohne diese Angabe wirft jeder Test, der eine Auswahl über das DOM
 * setzt, einen Fehler neben dem Testlauf.
 */
Range.prototype.getClientRects = () => Object.assign([], { item: () => null }) as DOMRectList
Range.prototype.getBoundingClientRect = () => new DOMRect()
