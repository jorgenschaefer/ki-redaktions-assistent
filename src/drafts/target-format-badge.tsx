import { targetFormatLabels, type TargetFormat } from './draft'

/** Anzeige, keine Bedienfläche: das Zielformat wird beim Anlegen gewählt und bleibt dann. */
export function TargetFormatBadge({ targetFormat }: { targetFormat: TargetFormat }) {
  return (
    <span className="border-rule-strong text-muted text-label rounded-control inline-flex items-center border px-2 py-0.5 font-semibold tracking-wide uppercase">
      {targetFormatLabels[targetFormat]}
    </span>
  )
}
