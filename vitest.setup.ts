import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(cleanup)

/**
 * jsdom kennt die Geometrie eines Bereichs nicht. ProseMirror fragt sie ab, sobald es zur
 * Auswahl scrollen will — ohne diese Angabe wirft jeder Test, der eine Auswahl über das DOM
 * setzt, einen Fehler neben dem Testlauf.
 */
Range.prototype.getClientRects = () => Object.assign([], { item: () => null }) as DOMRectList
Range.prototype.getBoundingClientRect = () => new DOMRect()
