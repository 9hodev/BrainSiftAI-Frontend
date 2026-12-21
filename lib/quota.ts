"use client"

import { useCallback, useEffect, useState } from "react"
import axiosInstance from "@/lib/axios"

/** Shared free AI quota for today (GET /api/server/quota). */
export type SystemQuota = {
    day: string
    resetsAt: string
    requests: { used: number; limit: number; remaining: number }
    generations: { today: number; inProgress: number; estimatedRemaining: number }
    averageRequestsPerGeneration: number
}

/** The signed-in user's daily generation allowance. */
export type UserQuota = {
    unlimited: boolean
    used: number
    limit: number | null
    remaining: number | null
    resetsAt: string
}

/** Polls the public system quota. */
export function useSystemQuota(refreshMs = 60_000) {
    const [quota, setQuota] = useState<SystemQuota | null>(null)
    const [error, setError] = useState(false)

    const refresh = useCallback(async () => {
        try {
            const { data } = await axiosInstance.get<SystemQuota>("/api/server/quota")
            setQuota(data)
            setError(false)
        } catch {
            setError(true)
        }
    }, [])

    useEffect(() => {
        refresh()
        const timer = setInterval(refresh, refreshMs)
        return () => clearInterval(timer)
    }, [refresh, refreshMs])

    return { quota, error, refresh }
}

/** The user's quota plus the system's (requires sign-in). */
export function useMyQuota(enabled: boolean) {
    const [data, setData] = useState<{ user: UserQuota; system: SystemQuota } | null>(null)
    const [loading, setLoading] = useState(enabled)

    const refresh = useCallback(async () => {
        if (!enabled) return
        try {
            const res = await axiosInstance.get<{ user: UserQuota; system: SystemQuota }>("/api/exam/generate/quota")
            setData(res.data)
        } catch {
            // keep the last known value
        } finally {
            setLoading(false)
        }
    }, [enabled])

    useEffect(() => { refresh() }, [refresh])

    return { data, loading, refresh }
}

/** "in 5h 12m" until the daily reset. */
export function timeUntil(iso: string, now = Date.now()): string {
    const ms = Math.max(0, new Date(iso).getTime() - now)
    const h = Math.floor(ms / 3_600_000)
    const m = Math.floor((ms % 3_600_000) / 60_000)
    return h > 0 ? `${h}h ${m}m` : `${m}m`
}

/** Local clock time of the reset, e.g. "07:00". */
export function resetClock(iso: string): string {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
}
