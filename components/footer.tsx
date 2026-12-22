import Link from "next/link"
import { Logo } from "@/components/navbar"

const COLUMNS = [
  {
    title: "Product",
    links: [
      { href: "/features", label: "Features" },
      { href: "/pricing", label: "Free plan" },
      { href: "/explore", label: "Explore exams" },
      { href: "/create-exam", label: "Create an exam" },
      { href: "/connect", label: "Connect AI (MCP)" },
    ],
  },
  {
    title: "Resources",
    links: [
      { href: "/help", label: "Help center" },
      { href: "/tutorials", label: "Tutorials" },
      { href: "/blog", label: "Blog" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About" },
      { href: "/contact", label: "Contact" },
      { href: "/security", label: "Data protection" },
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" },
    ],
  },
]

const SOCIAL = [
  { href: "https://www.instagram.com/9hodev/", label: "Instagram" },
  { href: "https://github.com/ScriptBloxX", label: "GitHub" },
  { href: "https://vrchat.com/home/user/usr_bd672ab2-ed85-491d-8529-b1327eee83dc", label: "VRChat" },
]

export default function Footer() {
  return (
    <footer className="relative mt-24 border-t border-border/60">
      <div className="pointer-events-none absolute inset-x-0 -top-px h-px bg-gradient-to-r from-transparent via-primary/60 to-transparent" />
      <div className="container mx-auto max-w-6xl px-4 py-14 md:px-6">
        <div className="grid grid-cols-2 gap-10 md:grid-cols-5">
          <div className="col-span-2 space-y-4">
            <Logo />
            <p className="max-w-xs text-sm text-muted-foreground">
              Turn PDFs and notes into verified practice exams with explanations. Free for everyone.
            </p>
            <Link
              href="https://stats.uptimerobot.com/Ekv3b8E0x5"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-border/70 glass px-3 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse-glow" />
              System status
            </Link>
          </div>
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <h4 className="mb-4 text-sm font-semibold">{col.title}</h4>
              <ul className="space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-sm text-muted-foreground transition-colors hover:text-foreground">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-border/60 pt-8 md:flex-row">
          <p className="text-sm text-muted-foreground">© {new Date().getFullYear()} BrainSiftAI. All rights reserved.</p>
          <div className="flex items-center gap-5">
            {SOCIAL.map((s) => (
              <Link key={s.href} href={s.href} target="_blank" rel="noopener noreferrer" className="text-sm text-muted-foreground transition-colors hover:text-foreground">
                {s.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  )
}
