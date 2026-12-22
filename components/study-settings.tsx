"use client"

import { useEffect, useState } from "react"
import toast from "react-hot-toast"
import { Bell, Clock, Loader2, Target } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { apiError, studyApi, type StudySettings as Settings } from "@/lib/study"
import { invalidateStreak } from "@/components/streak"

const GOALS = [10, 20, 40, 60]

/** Daily goal, time zone and reminder emails. */
export function StudySettings() {
    const [s, setS] = useState<Settings | null>(null)
    const [busy, setBusy] = useState(false)
    useEffect(() => { studyApi.settings().then(setS).catch(() => {}) }, [])

    const save = async (patch: Partial<Pick<Settings, "dailyGoal" | "timezone" | "reminderEmails">>) => {
        setBusy(true)
        try {
            setS(await studyApi.updateSettings(patch))
            invalidateStreak()
            toast.success("Saved")
        } catch (e) { toast.error(apiError(e)) } finally { setBusy(false) }
    }
    const browserTz = typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "Asia/Bangkok"

    return (
        <Card>
            <CardHeader>
                <CardTitle>Study habits</CardTitle>
                <CardDescription>Your daily goal, which day counts as &ldquo;today&rdquo;, and reminders</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
                {!s ? <Loader2 className="h-5 w-5 animate-spin" /> : (
                    <>
                        <div>
                            <p className="mb-2 flex items-center gap-2 text-sm font-medium"><Target className="h-4 w-4 text-primary" /> Daily goal (points)</p>
                            <div className="flex flex-wrap items-center gap-2">
                                {GOALS.map((g) => (
                                    <Button key={g} size="sm" variant={s.dailyGoal === g ? "default" : "outline"} disabled={busy} onClick={() => save({ dailyGoal: g })}>
                                        {g}{g === 10 ? " · casual" : g === 20 ? " · regular" : g === 40 ? " · serious" : " · intense"}
                                    </Button>
                                ))}
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">1 point per flashcard or question, 5 per lesson exercise, 2 per speaking turn.</p>
                        </div>
                        <div>
                            <p className="mb-2 flex items-center gap-2 text-sm font-medium"><Clock className="h-4 w-4 text-primary" /> Time zone</p>
                            <div className="flex flex-wrap items-center gap-2">
                                <Input className="max-w-xs" defaultValue={s.timezone} onBlur={(e) => e.target.value !== s.timezone && save({ timezone: e.target.value })} />
                                {browserTz !== s.timezone && <Button size="sm" variant="ghost" onClick={() => save({ timezone: browserTz })}>Use {browserTz}</Button>}
                            </div>
                        </div>
                        <div className="flex items-center justify-between gap-4 rounded-xl border border-border/60 px-4 py-3">
                            <div className="flex items-start gap-3">
                                <Bell className="mt-0.5 h-4 w-4 text-primary" />
                                <div>
                                    <p className="text-sm font-medium">Study reminder emails</p>
                                    <p className="text-xs text-muted-foreground">
                                        {s.canEmail
                                            ? "At most one email a day (around 7 pm Thai time), only if you haven't studied yet and have reviews due or a streak to keep."
                                            : "Verify your email address (or link Google) to get reminders."}
                                    </p>
                                </div>
                            </div>
                            <Switch checked={s.reminderEmails} disabled={busy || !s.canEmail} onCheckedChange={(v) => save({ reminderEmails: v })} />
                        </div>
                    </>
                )}
            </CardContent>
        </Card>
    )
}
