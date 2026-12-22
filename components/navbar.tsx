"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { Button } from "@/components/ui/button"
import { ModeToggle } from "@/components/mode-toggle"
import { Menu, X, LogOut, LayoutDashboard, Settings, Sparkles, Plus, Plug } from "lucide-react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useAuth } from "@/components/auth-context"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { cn } from "@/lib/utils"
import { StreakBadge } from "@/components/streak"

const PUBLIC_LINKS = [
  { href: "/explore", label: "Explore" },
  { href: "/features", label: "Features" },
  { href: "/pricing", label: "Free plan" },
]

const APP_LINKS = [
  { href: "/today", label: "Today" },
  { href: "/dashboard", label: "Exams" },
  { href: "/learn", label: "Review" },
  { href: "/flashcards", label: "Flashcards" },
  { href: "/english", label: "English" },
  { href: "/classrooms", label: "Classes" },
  { href: "/explore", label: "Explore" },
]

const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`)

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("group flex items-center gap-2", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo.png"
        alt=""
        width={32}
        height={32}
        className="h-8 w-8 rounded-xl shadow-[0_6px_20px_-6px_hsl(262_83%_60%/0.9)] transition-transform group-hover:rotate-6"
      />
      <span className="text-lg font-bold tracking-tight">
        BrainSift<span className="text-gradient">AI</span>
      </span>
    </Link>
  )
}

export default function Navbar() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const pathname = usePathname()
  const router = useRouter()
  const searchParams = useSearchParams()
  const { user, isAuthenticated, logout } = useAuth()
  const LINKS = isAuthenticated ? APP_LINKS : PUBLIC_LINKS

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  useEffect(() => setIsMenuOpen(false), [pathname])

  const redirect = searchParams.get("redirect")
  const authQuery = redirect ? `?redirect=${encodeURIComponent(redirect)}` : ""

  const handleLogout = () => {
    logout()
    router.push("/")
  }

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 md:px-6">
      <div
        className={cn(
          "mx-auto flex h-14 max-w-6xl items-center justify-between rounded-2xl border px-3 transition-all duration-300 md:px-4",
          scrolled || isMenuOpen
            ? "border-border/70 bg-background/92 backdrop-blur-xl backdrop-saturate-150 shadow-[0_10px_40px_-15px_hsl(240_40%_2%/0.8)]"
            : "border-transparent bg-transparent"
        )}
      >
        <Logo />

        <nav className="hidden items-center gap-0.5 lg:flex">
          {LINKS.map((link) => {
            const active = isActive(pathname, link.href)
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "relative rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="nav-active"
                    className="absolute inset-0 -z-10 rounded-lg bg-accent"
                    transition={{ type: "spring", stiffness: 400, damping: 32 }}
                  />
                )}
                {link.label}
              </Link>
            )
          })}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <ModeToggle />
          {isAuthenticated ? (
            <>
              <StreakBadge />
              <Button size="sm" asChild>
                <Link href="/create-exam"><Plus /> New exam</Link>
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="rounded-full ring-2 ring-transparent transition hover:ring-primary/50">
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={user?.profile?.avatar} alt={user?.name} />
                      <AvatarFallback className="bg-brand-gradient text-white">{user?.name?.charAt(0)?.toUpperCase()}</AvatarFallback>
                    </Avatar>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56 glass">
                  <DropdownMenuLabel>
                    <p className="font-medium">{user?.name}</p>
                    <p className="truncate text-xs font-normal text-muted-foreground">{user?.email}</p>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/dashboard"><LayoutDashboard className="mr-2 h-4 w-4" />Dashboard</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/settings"><Settings className="mr-2 h-4 w-4" />Settings</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/connect"><Plug className="mr-2 h-4 w-4" />Connect AI (MCP)</Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout} className="text-destructive">
                    <LogOut className="mr-2 h-4 w-4" />Log out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" asChild>
                <Link href={`/login${authQuery}`}>Log in</Link>
              </Button>
              <Button size="sm" asChild>
                <Link href={`/signup${authQuery}`}>Get started free</Link>
              </Button>
            </>
          )}
        </div>

        <div className="flex items-center gap-1 lg:hidden">
          <ModeToggle />
          <Button variant="ghost" size="icon" onClick={() => setIsMenuOpen((v) => !v)} aria-label="Menu">
            {isMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="mx-auto mt-2 max-w-6xl rounded-2xl border border-border/70 glass p-3 lg:hidden"
          >
            <div className="flex flex-col">
              {LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "rounded-lg px-3 py-2.5 text-sm font-medium",
                    isActive(pathname, link.href) ? "bg-accent text-foreground" : "text-muted-foreground"
                  )}
                >
                  {link.label}
                </Link>
              ))}
            </div>
            <div className="mt-3 border-t border-border/60 pt-3">
              {isAuthenticated ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-3 px-1 pb-1">
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={user?.profile?.avatar} alt={user?.name} />
                      <AvatarFallback className="bg-brand-gradient text-white">{user?.name?.charAt(0)?.toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{user?.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
                    </div>
                  </div>
                  <Button asChild><Link href="/create-exam"><Plus /> New exam</Link></Button>
                  <Button variant="outline" asChild><Link href="/settings">Settings</Link></Button>
                  <Button variant="outline" asChild><Link href="/connect">Connect AI (MCP)</Link></Button>
                  <Button variant="ghost" className="text-destructive" onClick={handleLogout}>
                    <LogOut /> Log out
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" asChild><Link href={`/login?redirect=${encodeURIComponent(pathname)}`}>Log in</Link></Button>
                  <Button asChild><Link href={`/signup?redirect=${encodeURIComponent(pathname)}`}>Sign up</Link></Button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
