"use client"

import { useState } from "react"
import Link from "next/link"
import toast from "react-hot-toast"
import { motion } from "framer-motion"
import { ArrowLeft, Copy, Loader2, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { AppPage, LevelBadge, useRequireAuth } from "@/components/page-shell"
import { Segmented } from "@/components/form-bits"
import { invalidateStreak } from "@/components/streak"
import { apiError, englishApi, type WritingResult } from "@/lib/study"
import { cn } from "@/lib/utils"

const TYPE_STYLE: Record<string, string> = {
    grammar: "bg-red-400/15 text-red-300", vocabulary: "bg-sky-400/15 text-sky-300", spelling: "bg-amber-400/15 text-amber-300",
    style: "bg-violet-400/15 text-violet-300", tone: "bg-emerald-400/15 text-emerald-300",
}

export default function WritingPage() {
    const ready = useRequireAuth("/english/writing")
    const [kind, setKind] = useState<"email" | "general">("email")
    const [text, setText] = useState("")
    const [busy, setBusy] = useState(false)
    const [result, setResult] = useState<WritingResult | null>(null)

    const check = async () => {
        setBusy(true)
        try {
            setResult(await englishApi.writing(text, kind))
            invalidateStreak()
        } catch (e) { toast.error(apiError(e)) } finally { setBusy(false) }
    }

    if (!ready) return null
    const words = text.split(/\s+/).filter(Boolean).length

    return (
        <AppPage
            width="max-w-4xl"
            title={<>Writing <span className="text-gradient">check</span></>}
            subtitle="Paste something you wrote. Get a natural, professional version and learn from each fix."
            actions={<Button variant="outline" asChild><Link href="/english"><ArrowLeft /> English hub</Link></Button>}
        >
            <div className="space-y-4">
                <Segmented value={kind} onChange={setKind} options={[{ value: "email", label: "Work email" }, { value: "general", label: "Any text" }]} />
                <Textarea
                    rows={10}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    maxLength={4000}
                    placeholder={kind === "email" ? "Hi Mr. John,\n\nI want to inform that the report will late because we have some problem with data..." : "Write a few sentences in English…"}
                    className="text-base"
                />
                <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">{words} words · {text.length}/4000 · uses 1 of your daily AI writing checks</span>
                    <Button onClick={check} disabled={busy || words < 5}>{busy ? <><Loader2 className="animate-spin" /> Checking…</> : <>Check my writing <Sparkles /></>}</Button>
                </div>
            </div>

            {result && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-8 space-y-6">
                    <div className="flex flex-wrap items-center gap-4 rounded-3xl border-gradient p-6">
                        <div className={cn("text-5xl font-bold tabular-nums", result.score >= 80 ? "text-emerald-400" : result.score >= 60 ? "text-amber-300" : "text-red-400")}>{result.score}</div>
                        <div>
                            <p className="font-semibold">Overall score</p>
                            <p className="flex items-center gap-2 text-sm text-muted-foreground">Writing level <LevelBadge level={result.level} /> · {result.issues.length} suggestions</p>
                        </div>
                    </div>
                    <section className="rounded-3xl border border-border/70 glass p-6">
                        <div className="mb-3 flex items-center justify-between">
                            <h2 className="text-lg font-semibold">Improved version</h2>
                            <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(result.corrected); toast.success("Copied") }}><Copy /> Copy</Button>
                        </div>
                        <p className="whitespace-pre-wrap leading-relaxed">{result.corrected}</p>
                    </section>
                    {result.issues.length > 0 && (
                        <section className="space-y-2">
                            <h2 className="text-lg font-semibold">What to fix</h2>
                            {result.issues.map((i, n) => (
                                <div key={n} className="rounded-2xl border border-border/70 glass p-4 text-sm">
                                    <span className={cn("mb-2 inline-block rounded-full px-2 py-0.5 text-xs font-medium", TYPE_STYLE[i.type] ?? "bg-muted")}>{i.type}</span>
                                    <p><span className="text-red-300 line-through decoration-red-400/50">{i.original}</span> → <span className="text-emerald-300">{i.suggestion}</span></p>
                                    {i.explanation && <p className="mt-1 text-muted-foreground">{i.explanation}</p>}
                                </div>
                            ))}
                        </section>
                    )}
                    {result.tips.length > 0 && (
                        <section className="rounded-3xl border border-border/70 glass p-6">
                            <h2 className="mb-2 text-lg font-semibold">Tips</h2>
                            <ul className="list-disc space-y-1 pl-5 text-sm">{result.tips.map((t, i) => <li key={i}>{t}</li>)}</ul>
                        </section>
                    )}
                </motion.div>
            )}
        </AppPage>
    )
}
