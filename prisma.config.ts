import { defineConfig } from 'prisma/config'
import { databaseUrl } from './src/db/database-url'

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: { url: databaseUrl },
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx --conditions=react-server prisma/seed.ts',
  },
})
