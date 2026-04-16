import Link from 'next/link'
import { MessageSquare, BookOpen, Upload } from 'lucide-react'

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-12 p-8">
      <div className="text-center">
        <h1 className="mb-2 text-4xl font-bold tracking-tight">Lattice GenKB</h1>
        <p className="text-lg text-zinc-500">
          Generative Knowledge Base for Lattice Semiconductor Hardware Documentation
        </p>
      </div>

      <div className="grid max-w-3xl grid-cols-1 gap-6 sm:grid-cols-3">
        <NavCard
          href="/chat"
          icon={<MessageSquare className="h-8 w-8" />}
          title="Chat"
          description="Ask questions about Lattice hardware with AI-powered retrieval"
        />
        <NavCard
          href="/wiki"
          icon={<BookOpen className="h-8 w-8" />}
          title="Knowledge Inspector"
          description="Browse and audit the generated Markdown knowledge base"
        />
        <NavCard
          href="/chat"
          icon={<Upload className="h-8 w-8" />}
          title="Ingest PDF"
          description="Upload RTL specs, pinout sheets, and DSL manuals"
        />
      </div>
    </main>
  )
}

function NavCard({
  href,
  icon,
  title,
  description,
}: {
  href: string
  icon: React.ReactNode
  title: string
  description: string
}) {
  return (
    <Link
      href={href}
      className="flex flex-col items-center gap-3 rounded-2xl border border-zinc-200 p-6 text-center transition hover:border-blue-400 hover:shadow-lg dark:border-zinc-800 dark:hover:border-blue-600"
    >
      <div className="text-blue-600">{icon}</div>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="text-sm text-zinc-500">{description}</p>
    </Link>
  )
}
