"use client"

import { Infinity as InfinityIcon, Sparkles, Zap } from "lucide-react"
import { motion } from "framer-motion"
import { cn } from "@/lib/utils"
import { resetClock, timeUntil, useSystemQuota, type SystemQuota, type UserQuota } from "@/lib/quota"

/** Compact pill: how many AI exams the whole platform can still make today. */
export function SystemQuotaPill({ className }: { className?: string }) {
    const { quota } = useSystemQuota()
    if (!quota) return null
    const left = quota.generations.estimatedRemaining
    const tone = left === 0 ? "bg-red-500" : left <= 3 ? "bg-amber-400" : "bg-emerald-400"

    return (
        <div
            title={`AI requests today: ${quota.requests.used}/${quota.requests.limit}. Resets at ${resetClock(quota.resetsAt)}.`}
            className={cn("inline-flex items-center gap-2 rounded-full border border-border/70 glass px-3 py-1 text-xs text-muted-foreground", className)}
        >
            <span className="relative flex h-2 w-2">
                <span className={cn("absolute inline-flex h-full w-full rounded-full opacity-60 animate-ping", tone)} />
                <span className={cn("relative inline-flex h-2 w-2 rounded-full", tone)} />
            </span>
            {left > 0 ? (
                <span><span className="font-semibold text-foreground">{left}</span> AI exams left today</span>
            ) : (
                <span>AI quota resets in {timeUntil(quota.resetsAt)}</span>
            )}
        </div>
    )
}

function Meter({ value, max }: { value: number; max: number }) {
    const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
    return (
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <motion.div
                className="h-full rounded-full bg-brand-gradient"
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            />
        </div>
    )
}

/** Card with the user's daily allowance and the platform's remaining quota. */
export function QuotaCard({ user, system, className }: { user: UserQuota; system: SystemQuota; className?: string }) {
    const systemLeft = system.generations.estimatedRemaining
    return (
        <div className={cn("rounded-2xl border border-border/70 glass p-5 space-y-5", className)}>
            <div className="flex items-start justify-between gap-4">
                <div>
                    <p className="text-sm text-muted-foreground">Your AI generations today</p>
                    {user.unlimited ? (
                        <p className="mt-1 flex items-center gap-2 text-2xl font-semibold">
                            <InfinityIcon className="h-6 w-6 text-primary" /> Unlimited
                        </p>
                    ) : (
                        <p className="mt-1 text-2xl font-semibold">
                            {user.remaining}<span className="text-base font-normal text-muted-foreground"> / {user.limit} left</span>
                        </p>
                    )}
                </div>
                <div className="rounded-xl bg-brand-gradient p-2.5 text-white shadow-lg">
                    {user.unlimited ? <Sparkles className="h-5 w-5" /> : <Zap className="h-5 w-5" />}
                </div>
            </div>
            {!user.unlimited && user.limit !== null && <Meter value={user.used} max={user.limit} />}
            {user.unlimited && (
                <p className="text-xs text-muted-foreground">Thanks for being an early member: your account has no daily limit.</p>
            )}

            <div className="border-t border-border/60 pt-4">
                <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Platform AI quota today</span>
                    <span className="font-medium">{system.requests.remaining}/{system.requests.limit} requests</span>
                </div>
                <div className="mt-2"><Meter value={system.requests.remaining} max={system.requests.limit} /></div>
                <p className="mt-2 text-xs text-muted-foreground">
                    {systemLeft > 0
                        ? `About ${systemLeft} more AI exams can be made today across BrainSiftAI.`
                        : "Today's free AI quota is used up."}{" "}
                    Resets in {timeUntil(user.resetsAt)} ({resetClock(user.resetsAt)}).
                </p>
            </div>
        </div>
    )
}
