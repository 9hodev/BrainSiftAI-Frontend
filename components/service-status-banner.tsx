"use client"

import { useEffect, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { DatabaseZap, Loader2, RefreshCw, WifiOff } from "lucide-react"
import {
    getServiceState,
    installServiceStatusInterceptor,
    recheckService,
    subscribeServiceState,
    type ServiceState,
} from "@/lib/service-status"

installServiceStatusInterceptor()

const RECHECK_MS = 30_000

const COPY: Record<Exclude<ServiceState, "ok">, { title: string; text: string }> = {
    "db-down": {
        title: "Our database is temporarily unavailable",
        text: "Your exams and progress are safe. Saving, loading and generating are paused; we'll reconnect automatically.",
    },
    offline: {
        title: "Can't reach BrainSiftAI right now",
        text: "Check your connection. If it's fine, our server may be restarting; we'll keep trying.",
    },
}

/** Site-wide banner shown while the API or its database is unreachable. */
export function ServiceStatusBanner() {
    const [state, setState] = useState<ServiceState>(getServiceState())
    const [checking, setChecking] = useState(false)
    const [wasDown, setWasDown] = useState(false)

    useEffect(() => subscribeServiceState(setState), [])

    useEffect(() => {
        if (state === "ok") return
        setWasDown(true)
        const timer = setInterval(() => { recheckService() }, RECHECK_MS)
        return () => clearInterval(timer)
    }, [state])

    // Reload once things work again so pages fetch their data.
    useEffect(() => {
        if (state === "ok" && wasDown) {
            setWasDown(false)
            window.location.reload()
        }
    }, [state, wasDown])

    const retry = async () => {
        setChecking(true)
        await recheckService()
        setChecking(false)
    }

    return (
        <AnimatePresence>
            {state !== "ok" && (
                <motion.div
                    role="status"
                    aria-live="polite"
                    initial={{ opacity: 0, y: -12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    className="fixed inset-x-0 top-20 z-[60] px-3 md:px-6"
                >
                    <div className="mx-auto flex max-w-3xl items-start gap-3 rounded-2xl border border-amber-400/40 bg-background/95 p-4 shadow-2xl backdrop-blur-xl">
                        <span className="mt-0.5 rounded-lg bg-amber-400/15 p-2 text-amber-300">
                            {state === "db-down" ? <DatabaseZap className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
                        </span>
                        <div className="min-w-0 flex-1">
                            <p className="font-medium">{COPY[state].title}</p>
                            <p className="mt-0.5 text-sm text-muted-foreground">{COPY[state].text}</p>
                        </div>
                        <button
                            onClick={retry}
                            disabled={checking}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border/70 px-3 py-1.5 text-sm hover:bg-accent disabled:opacity-60"
                        >
                            {checking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                            Retry
                        </button>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    )
}
