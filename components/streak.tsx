"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { motion } from "framer-motion"
import { Flame } from "lucide-react"
import { studyApi, type StudyStatus } from "@/lib/study"
import { cn } from "@/lib/utils"

const CACHE_KEY = "bsai-streak"
const CACHE_MS = 60_000

/** Small flame with the current streak, cached for a minute across page changes. */
export function StreakBadge() {
    const [status, setStatus] = useState<StudyStatus | null>(null)
    useEffect(() => {
        try {
            const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || "null")
            if (cached && Date.now() - cached.at < CACHE_MS) { setStatus(cached.status); return }
        } catch { /* ignore */ }
        studyApi.streak().then((s) => {
            setStatus(s)
            sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), status: s }))
        }).catch(() => {})
    }, [])
    if (!status) return null
    return (
        <Link
            href="/today"
            title={`${status.streak}-day streak · ${status.pointsToday}/${status.dailyGoal} points today`}
            className={cn(
                "flex items-center gap-1 rounded-full border px-2.5 py-1 text-sm font-semibold tabular-nums transition hover:-translate-y-0.5",
                status.activeToday ? "border-amber-400/50 bg-amber-400/10 text-amber-300" : "border-border/70 text-muted-foreground",
            )}
        >
            <Flame className={cn("h-4 w-4", status.activeToday && "fill-amber-400/40")} />
            {status.streak}
        </Link>
    )
}

/** Clears the cached streak so the badge refreshes after practice. */
export function invalidateStreak() {
    try { sessionStorage.removeItem(CACHE_KEY) } catch { /* ignore */ }
}

/** Circular progress ring for the daily goal. */
export function GoalRing({ value, goal, size = 132 }: { value: number; goal: number; size?: number }) {
    const pct = Math.min(1, goal > 0 ? value / goal : 0)
    const r = (size - 14) / 2
    const c = 2 * Math.PI * r
    return (
        <div className="relative" style={{ width: size, height: size }}>
            <svg width={size} height={size} className="-rotate-90">
                <circle cx={size / 2} cy={size / 2} r={r} stroke="currentColor" strokeWidth={10} className="text-muted" fill="none" />
                <motion.circle
                    cx={size / 2} cy={size / 2} r={r} strokeWidth={10} fill="none" strokeLinecap="round"
                    stroke="url(#goal-gradient)"
                    strokeDasharray={c}
                    initial={{ strokeDashoffset: c }}
                    animate={{ strokeDashoffset: c * (1 - pct) }}
                    transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
                />
                <defs>
                    <linearGradient id="goal-gradient" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="hsl(262 83% 66%)" />
                        <stop offset="100%" stopColor="hsl(190 90% 55%)" />
                    </linearGradient>
                </defs>
            </svg>
            <div className="absolute inset-0 grid place-items-center text-center">
                <div>
                    <p className="text-3xl font-bold tabular-nums">{value}</p>
                    <p className="text-xs text-muted-foreground">of {goal} pts</p>
                </div>
            </div>
        </div>
    )
}

/** Last 14 days as small bars. */
export function ActivityBars({ history, goal }: { history: { day: string; points: number }[]; goal: number }) {
    const max = Math.max(goal, ...history.map((h) => h.points), 1)
    return (
        <div className="flex h-20 items-end gap-1.5">
            {history.map((h, i) => (
                <div key={h.day} className="group relative flex-1">
                    <motion.div
                        className={cn("w-full rounded-t-md", h.points >= goal ? "bg-brand-gradient" : h.points > 0 ? "bg-primary/50" : "bg-muted")}
                        initial={{ height: 0 }}
                        animate={{ height: `${Math.max(6, (h.points / max) * 72)}px` }}
                        transition={{ delay: i * 0.03, duration: 0.5 }}
                    />
                    <span className="pointer-events-none absolute -top-7 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-popover px-1.5 py-0.5 text-[10px] shadow group-hover:block">
                        {new Date(`${h.day}T00:00:00`).toLocaleDateString([], { month: "short", day: "numeric" })}: {h.points}
                    </span>
                </div>
            ))}
        </div>
    )
}
