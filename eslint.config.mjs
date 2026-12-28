import coreWebVitals from 'eslint-config-next/core-web-vitals'
import typescript from 'eslint-config-next/typescript'

const config = [
  // Erzeugte Dateien: next-env.d.ts und der Prisma Client entstehen aus Werkzeugen, nicht von Hand.
  { ignores: ['.next/**', 'node_modules/**', 'src/generated/**', 'next-env.d.ts'] },
  ...coreWebVitals,
  ...typescript,
  {
    // Beide Regeln sichern Voraussetzungen des React Compilers, den dieses Projekt nicht benutzt.
    // `useDraft` schreibt seinen Schreibweg mit Absicht beim Rendern in einen Verweis: in einem
    // Effekt nachgezogen, könnte ein Speichern davor noch den Editor von damals schreiben.
    files: ['src/editor/use-draft.ts'],
    rules: {
      'react-hooks/refs': 'off',
      'react-hooks/preserve-manual-memoization': 'off',
    },
  },
]

export default config
