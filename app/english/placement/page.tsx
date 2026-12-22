"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import toast from "react-hot-toast"
import { AnimatePresence, motion } from "framer-motion"
import { ArrowRight, Headphones, Trophy, Volume2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AppPage, Spinner, useRequireAuth } from "@/components/page-shell"
import { invalidateStreak } from "@/components/streak"
import { apiError, englishApi, type PlacementQuestion, type PlacementResult } from "@/lib/study"
import { speak } from "@/lib/speech"
import { cn } from "@/lib/utils"

const LEVEL_TEXT: Record<string, string> = {
    A1: "Beginner: simple phrases and everyday words.",
    A2: "Elementary: short, simple conversations about familiar topics.",
    B1: "Intermediate: you can handle most work situations with some effort.",
    B2: "Upper-intermediate: you can work in English with confidence.",
    C1: "Advanced: fluent, flexible English for professional use.",
}

export default function PlacementPage() {
    const ready = useRequireAuth("/english/placement")
    const [questions, setQuestions] = useState<PlacementQuestion[] | null>(null)
    const [index, setIndex] = useState(-1)
    const [answers, setAnswers] = useState<number[]>([])
    const [result, setResult] = useState<PlacementResult | null>(null)
    const [busy, setBusy] = useState(false)

    useEffect(() => { if (ready) englishApi.placement().then((p) => { setQuestions(p.questions); setAnswers(p.questions.map(() => -1)) }).catch((e) => toast.error(apiError(e))) }, [ready])

    const q = questions?.[index]
    useEffect(() => { if (q?.audio) speak(q.audio, { rate: 0.95 }) }, [q?.index]) // eslint-disable-line react-hooks/exhaustive-deps

    const choose = async (i: number) => {
        if (!questions || !q) return
        const next = answers.map((a, n) => (n === index ? i : a))
        setAnswers(next)
        if (index + 1 < questions.length) { setTimeout(() => setIndex(index + 1), 180); return }
        setBusy(true)
        try {
            setResult(await englishApi.submitPlacement(next))
            invalidateStreak()
        } catch (e) { toast.error(apiError(e)) } finally { setBusy(false) }
    }

    if (!ready) return null
    return (
        <AppPage width="max-w-2xl" title={<>Placement <span className="text-gradient">test</span></>} subtitle="20 questions, about 5 minutes. Don't guess wildly: skip-like answers make the result less accurate.">
            {!questions ? <Spinner /> : result ? (
                <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="rounded-3xl border-gradient p-8 text-center">
                    <Trophy className="mx-auto h-12 w-12 text-amber-300" />
                    <p className="mt-4 text-sm text-muted-foreground">Your level</p>
                    <p className="text-6xl font-bold text-gradient">{result.level}</p>
                    <p className="mt-2">{LEVEL_TEXT[result.level]}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{result.correct}/{result.total} correct</p>
                    <div className="mx-auto mt-6 grid max-w-md grid-cols-5 gap-2">
                        {result.bands.map((b) => (
                            <div key={b.level} className={cn("rounded-xl border p-2 text-xs", b.passed ? "border-emerald-400/50 bg-emerald-400/10" : "border-border/70")}>
                                <p className="font-semibold">{b.level}</p><p>{b.correct}/{b.total}</p>
                            </div>
                        ))}
                    </div>
                    <div className="mt-6 flex justify-center gap-2">
                        <Button variant="outline" asChild><Link href="/today">Today&apos;s plan</Link></Button>
                        <Button asChild><Link href="/english">Start learning <ArrowRight /></Link></Button>
                    </div>
                </motion.div>
            ) : index < 0 ? (
                <div className="rounded-3xl border border-border/70 glass p-8">
                    <ul className="space-y-2 text-sm text-muted-foreground">
                        <li>• Grammar, vocabulary and 3 listening questions (turn your sound on).</li>
                        <li>• Questions get harder as you go, from A1 to C1.</li>
                        <li>• Your level is set from the result and used to pick lessons and conversations.</li>
                    </ul>
                    <Button size="lg" className="mt-6" onClick={() => setIndex(0)}>Start <ArrowRight /></Button>
                </div>
            ) : q && (
                <div className="rounded-3xl border-gradient p-1">
                    <div className="rounded-[1.35rem] bg-card/80 p-6 md:p-8">
                        <div className="mb-3 flex items-center justify-between text-sm text-muted-foreground">
                            <span className="capitalize">{q.skill}</span>
                            <span className="tabular-nums">{index + 1} / {questions.length}</span>
                        </div>
                        <div className="mb-6 h-1.5 overflow-hidden rounded-full bg-muted"><motion.div className="h-full bg-brand-gradient" animate={{ width: `${(index / questions.length) * 100}%` }} /></div>
                        <AnimatePresence mode="wait">
                            <motion.div key={q.index} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.18 }}>
                                {q.audio && (
                                    <Button variant="outline" className="mb-4" onClick={() => speak(q.audio!, { rate: 0.95 })}><Headphones /> Play again <Volume2 /></Button>
                                )}
                                <h2 className="mb-5 text-xl font-semibold">{q.question}</h2>
                                <div className="grid gap-2">
                                    {q.options.map((o, i) => (
                                        <button key={i} disabled={busy} onClick={() => choose(i)} className={cn("rounded-2xl border px-4 py-3 text-left transition hover:border-primary/60", answers[index] === i ? "border-primary bg-primary/10" : "border-border/70")}>
                                            {o}
                                        </button>
                                    ))}
                                </div>
                            </motion.div>
                        </AnimatePresence>
                        {index > 0 && <button className="mt-4 text-sm text-muted-foreground hover:text-foreground" onClick={() => setIndex(index - 1)}>← Previous</button>}
                    </div>
                </div>
            )}
        </AppPage>
    )
}
