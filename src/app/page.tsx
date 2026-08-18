/**
 * Platzhalter, damit das Gerüst etwas darstellt: ohne eine Seite im App Router rendert
 * Next das Wurzel-Layout nie, und die Gestaltungssprache erzeugt kein Stylesheet.
 * Die Startseite mit der Draft-Liste ersetzt diese Datei.
 */
export default function HomePage() {
  return (
    <main className="max-w-reading mx-auto px-6 py-24">
      <h1 className="font-serif text-3xl font-semibold tracking-tight">KI-Redaktions-Assistent</h1>
      <p className="text-muted text-note mt-3">Das Gerüst steht.</p>
    </main>
  )
}
