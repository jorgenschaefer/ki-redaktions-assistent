'use client'

import type { FormEvent } from 'react'
import { useState } from 'react'
import { Button } from '@/ui/button'
import { Dialog } from '@/ui/dialog'
import { HintBar } from '@/ui/hint-bar'
import { TextField } from '@/ui/text-field'
import { targetFormatLabels, targetFormats, titleMaxLength } from './draft'
import { useCreateDraft } from './use-create-draft'

export function NewDraftDialog() {
  const [isOpen, setIsOpen] = useState(false)
  const { createDraft, forget, fieldErrors, hasFailed, isCreating } = useCreateDraft()

  function createDraftFromForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)

    void createDraft({
      title: formData.get('title'),
      targetFormat: formData.get('targetFormat'),
    })
  }

  function changeOpenState(open: boolean) {
    forget()
    setIsOpen(open)
  }

  return (
    <>
      <Button variant="primary" onClick={() => changeOpenState(true)}>
        Neuer Draft
      </Button>
      <Dialog
        open={isOpen}
        onOpenChange={changeOpenState}
        title="Neuer Draft"
        description="Das Zielformat wird jetzt gewählt und lässt sich später nicht mehr ändern."
      >
        <form onSubmit={createDraftFromForm} className="flex flex-col gap-4">
          <TextField
            label="Titel"
            name="title"
            autoFocus
            maxLength={titleMaxLength}
            error={fieldErrors.title}
          />
          <fieldset className="flex flex-col gap-1.5">
            <legend className="text-muted text-label font-semibold tracking-wider uppercase">
              Zielformat
            </legend>
            <div className="mt-1.5 flex gap-2">
              {targetFormats.map((targetFormat, index) => (
                <label
                  key={targetFormat}
                  className="border-rule bg-paper text-note has-checked:border-ink has-checked:bg-paper-raised has-checked:text-ink text-ink-soft rounded-control flex flex-1 cursor-pointer items-center gap-2 border px-3 py-2 transition-colors"
                >
                  <input
                    type="radio"
                    name="targetFormat"
                    value={targetFormat}
                    defaultChecked={index === 0}
                    className="accent-ink"
                  />
                  {targetFormatLabels[targetFormat]}
                </label>
              ))}
            </div>
            {fieldErrors.targetFormat ? (
              <p className="text-deletion text-label">{fieldErrors.targetFormat}</p>
            ) : null}
          </fieldset>
          {hasFailed ? (
            <HintBar role="alert">
              Der Draft konnte nicht angelegt werden. Bitte versuchen Sie es erneut.
            </HintBar>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button onClick={() => changeOpenState(false)}>Abbrechen</Button>
            <Button type="submit" variant="primary" disabled={isCreating}>
              Anlegen
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  )
}
