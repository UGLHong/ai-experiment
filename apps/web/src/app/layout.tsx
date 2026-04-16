import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Lattice GenKB',
  description: 'Generative Knowledge Base for Lattice Semiconductor Hardware Documentation',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className="dark">
      <body className="bg-white text-zinc-900 antialiased dark:bg-zinc-950 dark:text-zinc-100">
        {children}
      </body>
    </html>
  )
}
