import type { NextConfig } from 'next'

/**
 * `next dev` schriebe sonst bei jedem Start eine `AGENTS.md` mit eigenen Anweisungen für
 * KI-Agenten ins Repository. Was hier für Agenten gilt, steht in `CLAUDE.md`.
 */
const config: NextConfig = {
  agentRules: false,
  experimental: { agentUpgrade: false },
}

export default config
