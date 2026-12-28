import coreWebVitals from 'eslint-config-next/core-web-vitals'
import typescript from 'eslint-config-next/typescript'

const config = [
  // Erzeugte Dateien: next-env.d.ts und der Prisma Client entstehen aus Werkzeugen, nicht von Hand.
  { ignores: ['.next/**', 'node_modules/**', 'src/generated/**', 'next-env.d.ts'] },
  ...coreWebVitals,
  ...typescript,
]

export default config
