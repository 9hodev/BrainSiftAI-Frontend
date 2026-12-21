"use client"

import type React from "react"
import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { AlertTriangle, ArrowLeft, CheckCircle2, Clock, Loader2, Target, Users } from "lucide-react"
import NavbarWrapper from "@/components/navbar-wrapper"
import Footer from "@/components/footer"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { useAuth } from "@/components/auth-context"
import { cn } from "@/lib/utils"
import { apiError, classroomApi, formatDue, STATUS_LABEL, type AssignmentResults } from "@/lib/classroom"

const rateColor = (rate: number | null) =>
    rate === null ? "text-muted-foreground" : rate < 50 ? "text-red-400" : rate < 80 ? "text-amber-300" : "text-emerald-400"
const rateBar = (rate: number | null) =>
    rate === null ? "bg-muted" : rate < 50 ? "bg-red-400" : rate < 80 ? "bg-amber-300" : "bg-emerald-400"

function Tile({ icon: Icon, label, value }: { icon: any; label: string; value: React.ReactNode }) {
    return (
        <div className="rounded-2xl border border-border/70 glass p-5">
            <div className="flex items-center justify-between text-sm text-muted-foreground">
                {label}
                <Icon className="h-4 w-4" />
            </div>
            <p className="mt-2 text-3xl font-bold">{value}</p>
        </div>
    )
}

export default function AssignmentResultsPage() {
    const { id, assignmentId } = useParams<{ id: string; assignmentId: string }>()
    const { isAuthenticated, isLoading } = useAuth()
    const router = useRouter()
    const [data, setData] = useState<AssignmentResults | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [openQuestion, setOpenQuestion] = useState<string | null>(null)

    useEffect(() => {
        if (!isLoading && !isAuthenticated) router.push(`/login?redirect=${encodeURIComponent(`/classrooms/${id}/assignments/${assignmentId}`)}`)
        if (isAuthenticated) classroomApi.results(id, assignmentId).then(setData).catch((err) => setError(apiError(err, "Could not load the results")))
    }, [isAuthenticated, isLoading, router, id, assignmentId])

    if (isLoading || !isAuthenticated) return null

    return (
        <div className="flex min-h-screen flex-col">
            <NavbarWrapper />
            <main className="flex-1 px-4 pb-10 pt-28">
                <div className="mx-auto max-w-6xl">
                    <Link href={`/classrooms/${id}`} className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
                        <ArrowLeft className="h-4 w-4" /> Back to {data?.classroom.name ?? "classroom"}
                    </Link>

                    {error ? (
                        <div className="rounded-3xl border border-border/70 glass p-10 text-center text-muted-foreground">{error}</div>
                    ) : !data ? (
                        <div className="grid h-60 place-items-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
                    ) : (
                        <div className="space-y-8">
                            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
                                <p className="text-sm text-muted-foreground">Results · {data.assignment.dueAt ? `due ${formatDue(data.assignment.dueAt)}` : "no due date"}</p>
                                <h1 className="mt-1 text-3xl font-bold tracking-tight md:text-4xl">{data.exam.title}</h1>
                            </motion.div>

                            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                                <Tile icon={Users} label="Completed" value={<>{data.summary.done}<span className="text-lg font-normal text-muted-foreground">/{data.summary.students}</span></>} />
                                <Tile icon={Target} label="Average best score" value={data.summary.averageBest === null ? "–" : `${data.summary.averageBest}%`} />
                                <Tile icon={Clock} label="Late" value={data.summary.late} />
                                <Tile icon={AlertTriangle} label="Missing" value={data.summary.missing} />
                            </div>

                            <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
                                <section className="rounded-3xl border border-border/70 glass p-6">
                                    <h2 className="mb-4 font-semibold">Students</h2>
                                    {data.students.length === 0 ? (
                                        <p className="text-sm text-muted-foreground">No students in this class yet.</p>
                                    ) : (
                                        <div className="divide-y divide-border/60">
                                            {[...data.students].sort((a, b) => (b.bestScore ?? -1) - (a.bestScore ?? -1)).map((s) => (
                                                <div key={s.user.id} className="flex items-center gap-3 py-3">
                                                    <Avatar className="h-8 w-8">
                                                        <AvatarImage src={s.user.profileUrl ?? undefined} />
                                                        <AvatarFallback className="bg-brand-gradient text-xs text-white">{s.user.username.charAt(0).toUpperCase()}</AvatarFallback>
                                                    </Avatar>
                                                    <div className="min-w-0 flex-1">
                                                        <p className="truncate text-sm font-medium">{s.user.username}</p>
                                                        <p className="text-xs text-muted-foreground">
                                                            {s.attempts ? `${s.attempts} attempt${s.attempts === 1 ? "" : "s"} · latest ${s.latestScore}%` : "No attempts"}
                                                        </p>
                                                    </div>
                                                    <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", STATUS_LABEL[s.status].className)}>{STATUS_LABEL[s.status].label}</span>
                                                    <span className={cn("w-12 text-right font-semibold tabular-nums", rateColor(s.bestScore))}>
                                                        {s.bestScore === null ? "–" : `${s.bestScore}%`}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </section>

                                <section className="rounded-3xl border border-border/70 glass p-6">
                                    <h2 className="font-semibold">Topics to re-teach</h2>
                                    <p className="mt-1 text-sm text-muted-foreground">Class accuracy by topic, weakest first.</p>
                                    <ul className="mt-5 space-y-4">
                                        {data.topics.map((t) => (
                                            <li key={t.topic}>
                                                <div className="mb-1.5 flex justify-between text-sm">
                                                    <span className="truncate">{t.topic}</span>
                                                    <span className={cn("font-medium tabular-nums", rateColor(t.correctRate))}>{t.correctRate === null ? "–" : `${t.correctRate}%`}</span>
                                                </div>
                                                <div className="h-2 overflow-hidden rounded-full bg-muted">
                                                    <motion.div className={cn("h-full rounded-full", rateBar(t.correctRate))} initial={{ width: 0 }} animate={{ width: `${t.correctRate ?? 0}%` }} transition={{ duration: 0.8 }} />
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                </section>
                            </div>

                            <section className="rounded-3xl border border-border/70 glass p-6">
                                <h2 className="font-semibold">Questions, hardest first</h2>
                                <p className="mt-1 text-sm text-muted-foreground">From each student&apos;s best attempt. Click a question to see how answers were split.</p>
                                <div className="mt-5 space-y-2">
                                    {data.questions.map((q) => {
                                        const open = openQuestion === q.id
                                        return (
                                            <div key={q.id} className="rounded-2xl border border-border/60 bg-background/30">
                                                <button onClick={() => setOpenQuestion(open ? null : q.id)} className="flex w-full items-center gap-4 px-4 py-3 text-left">
                                                    <span className="w-8 shrink-0 text-xs text-muted-foreground">Q{q.number}</span>
                                                    <span className="min-w-0 flex-1 truncate text-sm">{q.questionText}</span>
                                                    {q.topic && <span className="hidden shrink-0 rounded-full bg-accent px-2 py-0.5 text-xs text-accent-foreground md:inline">{q.topic}</span>}
                                                    <span className={cn("w-14 shrink-0 text-right text-sm font-semibold tabular-nums", rateColor(q.correctRate))}>
                                                        {q.correctRate === null ? "–" : `${q.correctRate}%`}
                                                    </span>
                                                </button>
                                                {open && (
                                                    <div className="space-y-2 px-4 pb-4">
                                                        {q.options.map((o, i) => {
                                                            const count = q.optionCounts[i] ?? 0
                                                            const pct = q.responses ? Math.round((count / q.responses) * 100) : 0
                                                            const right = i === q.correctAnswer
                                                            return (
                                                                <div key={i} className="relative overflow-hidden rounded-xl border border-border/60 px-3 py-2 text-sm">
                                                                    <motion.div className={cn("absolute inset-y-0 left-0", right ? "bg-emerald-400/15" : "bg-muted")} initial={{ width: 0 }} animate={{ width: `${pct}%` }} />
                                                                    <div className="relative flex items-center gap-2">
                                                                        {right && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />}
                                                                        <span className="flex-1">{String.fromCharCode(65 + i)}. {o}</span>
                                                                        <span className="tabular-nums text-muted-foreground">{count} · {pct}%</span>
                                                                    </div>
                                                                </div>
                                                            )
                                                        })}
                                                    </div>
                                                )}
                                            </div>
                                        )
                                    })}
                                </div>
                            </section>
                        </div>
                    )}
                </div>
            </main>
            <Footer />
        </div>
    )
}
