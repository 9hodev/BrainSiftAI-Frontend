"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import { ArrowRight, BookOpen, Brain, CheckCircle2, Circle, Flame, Headphones, Layers, Mic, Sparkles, Trophy } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AppPage, LevelBadge, Spinner, useRequireAuth } from "@/components/page-shell"
import { ActivityBars, GoalRing } from "@/components/streak"
import { Reveal } from "@/components/motion"
import { studyApi, type TodayData } from "@/lib/study"
import { cn } from "@/lib/utils"

const ICONS: Record<string, any> = { cards: Layers, questions: Brain, reading: BookOpen, listening: Headphones, speaking: Mic }

function greeting() {
    const h = new Date().getHours()
    return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"
}

export default function TodayPage() {
    const ready = useRequireAuth("/today")
    const [data, setData] = useState<TodayData | null>(null)
    const [error, setError] = useState(false)

    useEffect(() => {
        if (ready) studyApi.today().then(setData).catch(() => setError(true))
    }, [ready])

    if (!ready) return null
    const done = data ? data.plan.filter((p) => p.done).length : 0

    return (
        <AppPage
            title={<>{greeting()} <span className="text-gradient">👋</span></>}
            subtitle="Your plan for today: a little of everything, about 15–20 minutes."
        >
            {error ? (
                <p className="text-muted-foreground">Could not load today&apos;s plan. Please refresh.</p>
            ) : !data ? <Spinner /> : (
                <div className="space-y-6">
                    <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
                        <Reveal className="relative overflow-hidden rounded-3xl border-gradient p-6">
                            <div className="absolute -right-12 -top-12 h-44 w-44 rounded-full bg-amber-400/20 blur-3xl" />
                            <div className="flex items-center gap-6">
                                <GoalRing value={data.status.pointsToday} goal={data.status.dailyGoal} />
                                <div>
                                    <p className="flex items-center gap-2 text-4xl font-bold tabular-nums">
                                        <Flame className={cn("h-9 w-9", data.status.activeToday ? "fill-amber-400/50 text-amber-300" : "text-muted-foreground")} />
                                        {data.status.streak}
                                    </p>
                                    <p className="text-sm text-muted-foreground">day streak · best {data.status.longestStreak}</p>
                                    <p className={cn("mt-3 text-sm font-medium", data.status.goalMet ? "text-emerald-400" : "text-foreground")}>
                                        {data.status.goalMet ? "Daily goal reached 🎉" : data.status.activeToday ? "Keep going to hit your goal" : "Study anything today to keep your streak"}
                                    </p>
                                </div>
                            </div>
                            <div className="mt-6">
                                <p className="mb-2 text-xs text-muted-foreground">Last 14 days</p>
                                <ActivityBars history={data.status.history} goal={data.status.dailyGoal} />
                            </div>
                            <p className="mt-4 text-xs text-muted-foreground">
                                Points: 1 per flashcard or question, 5 per lesson exercise, 2 per speaking turn. Change your goal in <Link href="/settings" className="underline">Settings</Link>.
                            </p>
                        </Reveal>

                        <Reveal delay={0.06} className="rounded-3xl border border-border/70 glass p-6">
                            <div className="mb-4 flex items-center justify-between">
                                <h2 className="text-lg font-semibold">Today&apos;s plan</h2>
                                <span className="text-sm text-muted-foreground tabular-nums">{done}/{data.plan.length} done</span>
                            </div>
                            <ul className="space-y-2">
                                {data.plan.map((item, i) => {
                                    const Icon = ICONS[item.key] ?? Sparkles
                                    return (
                                        <motion.li key={item.key} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }}>
                                            <Link
                                                href={item.href}
                                                className={cn(
                                                    "group flex items-center gap-4 rounded-2xl border p-4 transition hover:-translate-y-0.5 hover:border-primary/60",
                                                    item.done ? "border-emerald-400/30 bg-emerald-400/5" : "border-border/70 bg-background/30",
                                                )}
                                            >
                                                <span className={cn("rounded-xl p-2.5", item.done ? "bg-emerald-400/15 text-emerald-400" : "bg-accent text-accent-foreground")}>
                                                    <Icon className="h-5 w-5" />
                                                </span>
                                                <div className="min-w-0 flex-1">
                                                    <p className="font-medium">{item.title}</p>
                                                    <p className="truncate text-sm text-muted-foreground">{item.detail}</p>
                                                </div>
                                                {item.done ? <CheckCircle2 className="h-5 w-5 text-emerald-400" /> : (
                                                    <>
                                                        <Circle className="h-5 w-5 text-muted-foreground group-hover:hidden" />
                                                        <ArrowRight className="hidden h-5 w-5 text-primary group-hover:block" />
                                                    </>
                                                )}
                                            </Link>
                                        </motion.li>
                                    )
                                })}
                            </ul>
                        </Reveal>
                    </div>

                    {data.needsPlacement ? (
                        <Reveal className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-primary/40 bg-primary/5 p-6">
                            <div className="flex items-center gap-4">
                                <Trophy className="h-9 w-9 text-primary" />
                                <div>
                                    <p className="font-semibold">Find your English level (5 minutes)</p>
                                    <p className="text-sm text-muted-foreground">20 questions from A1 to C1, including listening. Lessons and conversations then match your level.</p>
                                </div>
                            </div>
                            <Button asChild><Link href="/english/placement">Take the placement test <ArrowRight /></Link></Button>
                        </Reveal>
                    ) : (
                        <Reveal className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-border/70 glass p-6">
                            <div>
                                <p className="flex items-center gap-2 font-semibold">Your English level <LevelBadge level={data.level} /></p>
                                <p className="text-sm text-muted-foreground">Lessons are picked at this level. Retake the test any time to move up.</p>
                            </div>
                            <div className="flex gap-2">
                                <Button variant="outline" asChild><Link href="/english/placement">Retake test</Link></Button>
                                <Button asChild><Link href="/english">English hub <ArrowRight /></Link></Button>
                            </div>
                        </Reveal>
                    )}
                </div>
            )}
        </AppPage>
    )
}
