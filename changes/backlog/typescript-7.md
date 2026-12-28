---
effort: S
value: S
---

# TypeScript auf Version 7 heben

Installiert ist TypeScript 6.0.3, aktuell ist 7.1.2 (Stand 2026-12-28). Das Update wurde nicht
versucht, weil die Lint-Werkzeuge es noch nicht zulassen: `typescript-eslint` und
`eslint-config-next` 16.5.3 verlangen beide `typescript >=4.8.4 <6.1.0`.

Es kann losgehen, sobald beide Version 7 unterstützen. Das zeigt
`npm view typescript-eslint peerDependencies`.

Version 7 entfernt alles, was Version 6 als veraltet meldet. Mit 6.0.3 läuft `npm run typecheck`
ohne Meldung, und `tsconfig.json` schaltet keine Warnung über `ignoreDeprecations` ab.
