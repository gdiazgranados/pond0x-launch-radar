import Link from "next/link"

const destinations = [
  { key: "dashboard", href: "/", label: "Dashboard" },
  { key: "statistics", href: "/statistics", label: "Ecosystem Statistics" },
  { key: "guide", href: "/guide", label: "Guía / Q&A" },
] as const

export function RadarNavigation({ active }: { active: typeof destinations[number]["key"] }) {
  return (
    <nav aria-label="Radar navigation" className="mb-5 flex flex-wrap gap-2 sm:gap-3">
      {destinations.map(({ key, href, label }) => (
        <Link
          key={key}
          href={href}
          prefetch={false}
          aria-current={active === key ? "page" : undefined}
          className={`inline-flex min-h-11 items-center rounded-xl border px-4 py-2 text-sm focus-visible:outline-2 focus-visible:outline-cyan-400 ${active === key ? "border-cyan-500/40 bg-cyan-500/10 text-cyan-200" : "border-white/15 text-slate-200 hover:border-cyan-400"}`}
        >
          {label}
        </Link>
      ))}
    </nav>
  )
}
