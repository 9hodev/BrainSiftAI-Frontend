"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { Toaster } from "react-hot-toast"
import { Loader2 } from "lucide-react"
import NavbarWrapper from "@/components/navbar-wrapper"
import Footer from "@/components/footer"
import { useAuth } from "@/components/auth-context"
import { cn } from "@/lib/utils"

export const toastStyle = { background: "hsl(240 24% 9%)", color: "#fff", border: "1px solid hsl(240 14% 18%)" }

/** Redirects to login when signed out. Returns true once the page may render. */
export function useRequireAuth(path: string) {
    const { isAuthenticated, isLoading } = useAuth()
    const router = useRouter()
    useEffect(() => {
        if (!isLoading && !isAuthenticated) router.push(`/login?redirect=${encodeURIComponent(path)}`)
    }, [isAuthenticated, isLoading, router, path])
    return !isLoading && isAuthenticated
}

export function AppPage({ title, subtitle, actions, children, width = "max-w-6xl" }: {
    title?: React.ReactNode; subtitle?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; width?: string
}) {
    return (
        <div className="flex min-h-screen flex-col">
            <NavbarWrapper />
            <main className="flex-1 px-4 pb-12 pt-28">
                <div className={cn("mx-auto", width)}>
                    {title && (
                        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mb-8 flex flex-wrap items-end justify-between gap-4">
                            <div>
                                <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{title}</h1>
                                {subtitle && <p className="mt-2 text-muted-foreground">{subtitle}</p>}
                            </div>
                            {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
                        </motion.div>
                    )}
                    {children}
                </div>
            </main>
            <Footer />
            <Toaster position="bottom-right" toastOptions={{ style: toastStyle }} />
        </div>
    )
}

export function Spinner({ className }: { className?: string }) {
    return <div className={cn("grid h-64 place-items-center", className)}><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
}

export function LevelBadge({ level, className }: { level: string | null | undefined; className?: string }) {
    if (!level) return null
    const tone = level.startsWith("A") ? "bg-emerald-400/15 text-emerald-300" : level.startsWith("B") ? "bg-sky-400/15 text-sky-300" : "bg-fuchsia-400/15 text-fuchsia-300"
    return <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", tone, className)}>{level}</span>
}

export function Pill({ children, className }: { children: React.ReactNode; className?: string }) {
    return <span className={cn("rounded-full bg-accent px-2 py-0.5 text-xs text-accent-foreground", className)}>{children}</span>
}
