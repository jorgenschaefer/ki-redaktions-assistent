import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { Instrument_Sans, Newsreader } from 'next/font/google'
import './globals.css'

const newsreader = Newsreader({
  subsets: ['latin'],
  variable: '--font-newsreader',
  display: 'swap',
})

const instrumentSans = Instrument_Sans({
  subsets: ['latin'],
  variable: '--font-instrument-sans',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'KI-Redaktions-Assistent',
  description: 'Drafts schreiben, Änderungen vorschlagen, einzeln entscheiden.',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="de" className={`${newsreader.variable} ${instrumentSans.variable} bg-paper`}>
      <body className="bg-paper text-ink min-h-screen font-sans antialiased">{children}</body>
    </html>
  )
}
