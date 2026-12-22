"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import toast from "react-hot-toast"
import { motion } from "framer-motion"
import { ArrowRight, BookOpen, Ear, Headphones, Loader2, Mic, PenLine, Plus, Repeat, Sparkles, Trophy, Layers } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { AppPage, LevelBadge, Pill, Spinner, useRequireAuth } from "@/components/page-shell"
import { Field, LevelSelect, Segmented, selectClass } from "@/components/form-bits"
import { Reveal } from "@/components/motion"
import { apiError, englishApi, type EnglishProgress, type LessonSummary } from "@/lib/study"
import { cn } from "@/lib/utils"

const SKILL_META: Record<string, { label: string; icon: any; href?: string }> = {
    reading: { label: "Reading", icon: BookOpen },
    listening: { label: "Listening", icon: Headphones },
    dictation: { label: "Dictation", icon: Ear },
    shadowing: { label: "Shadowing", icon: Repeat },
    speaking: { label: "Speaking", icon: Mic, href: "/english/speaking" },
    writing: { label: "Writing", icon: PenLine, href: "/english/writing" },
}

function NewLessonDialog({ open, onOpenChange, defaultLevel, onCreated }: { open: boolean; onOpenChange: (v: boolean) => void; defaultLevel: string; onCreated: (id: string) => void }) {
    const [mode, setMode] = useState<"ai" | "text">("ai")
    const [topic, setTopic] = useState("")
    const [level, setLevel] = useState(defaultLevel)
    const [length, setLength] = useState("medium")
    const [title, setTitle] = useState("")
    const [text, setText] = useState("")
    const [withQuestions, setWithQuestions] = useState(true)
    const [busy, setBusy] = useState(false)
    useEffect(() => setLevel(defaultLevel), [defaultLevel])

    const submit = async () => {
        setBusy(true)
        try {
            const lesson = mode === "ai"
                ? await englishApi.generateLesson({ topic, level, length })
                : await englishApi.lessonFromText({ title: title || undefined, text, level, withQuestions })
            toast.success(`Lesson ready: ${lesson.title}`)
            onCreated(lesson.id)
        } catch (e) {
            toast.error(apiError(e))
        } finally {
            setBusy(false)
        }
    }
    const words = text.split(/\s+/).filter(Boolean).length

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
                <DialogHeader>
                    <DialogTitle>New lesson</DialogTitle>
                    <DialogDescription>Every lesson works for reading, listening, dictation and shadowing.</DialogDescription>
                </DialogHeader>
                <Segmented value={mode} onChange={setMode} options={[{ value: "ai", label: "AI writes it" }, { value: "text", label: "Use my own text" }]} />
                {mode === "ai" ? (
                    <div className="space-y-4">
                        <Field label="Topic" hint="Anything: your job, a news topic, a hobby. e.g. 'onboarding a new developer', 'electric cars in Thailand'">
                            <Input value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={200} placeholder="Giving feedback to a colleague" />
                        </Field>
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Level"><LevelSelect value={level} onChange={setLevel} /></Field>
                            <Field label="Length">
                                <select value={length} onChange={(e) => setLength(e.target.value)} className={selectClass}>
                                    <option value="short">Short (~150 words)</option>
                                    <option value="medium">Medium (~260 words)</option>
                                    <option value="long">Long (~400 words)</option>
                                </select>
                            </Field>
                        </div>
                        <p className="text-xs text-muted-foreground">Uses 1 of your daily AI lessons. AI lessons are shared in the library so other learners can use them too.</p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        <Field label="Title (optional)"><Input value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
                        <Field label={`Text (${words} words)`} hint="An article, an email, a speech… 20+ words, up to 6000 characters. It stays private.">
                            <Textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} maxLength={6000} />
                        </Field>
                        <div className="grid grid-cols-2 items-end gap-3">
                            <Field label="Level"><LevelSelect value={level} onChange={setLevel} /></Field>
                            <label className="flex items-center gap-2 pb-2 text-sm">
                                <input type="checkbox" checked={withQuestions} onChange={(e) => setWithQuestions(e.target.checked)} />
                                AI questions + vocabulary
                            </label>
                        </div>
                        <p className="text-xs text-muted-foreground">{withQuestions ? "Uses 1 of your daily AI lessons." : "No AI: listening, dictation and shadowing only."}</p>
                    </div>
                )}
                <Button className="w-full" disabled={busy || (mode === "ai" ? topic.trim().length < 2 : words < 20)} onClick={submit}>
                    {busy ? <><Loader2 className="animate-spin" /> Preparing your lesson (can take 1–3 minutes)…</> : <>Create lesson <Sparkles /></>}
                </Button>
            </DialogContent>
        </Dialog>
    )
}

function LessonCard({ lesson }: { lesson: LessonSummary }) {
    const best = lesson.best
    return (
        <motion.div whileHover={{ y: -3 }} className="flex flex-col rounded-2xl border border-border/70 glass p-5">
            <div className="flex items-start justify-between gap-2">
                <Link href={`/english/lessons/${lesson.id}`} className="font-semibold leading-snug hover:text-primary">{lesson.title}</Link>
                <LevelBadge level={lesson.level} />
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{lesson.topic ?? "General"} · {lesson.words} words</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
                {lesson.source === "starter" && <Pill className="bg-primary/15 text-primary">Starter</Pill>}
                {lesson.isOwner && <Pill>{lesson.visibility ? "Yours · shared" : "Yours · private"}</Pill>}
                {Object.entries(best).map(([k, v]) => <Pill key={k} className="bg-emerald-400/10 text-emerald-300">{k} {v}%</Pill>)}
            </div>
            <div className="mt-auto flex gap-2 pt-4">
                <Button size="sm" variant="outline" className="flex-1" asChild><Link href={`/english/lessons/${lesson.id}?mode=reading`}><BookOpen /> Read</Link></Button>
                <Button size="sm" variant="outline" className="flex-1" asChild><Link href={`/english/lessons/${lesson.id}?mode=listening`}><Headphones /> Listen</Link></Button>
            </div>
        </motion.div>
    )
}

export default function EnglishHub() {
    const ready = useRequireAuth("/english")
    const router = useRouter()
    const [progress, setProgress] = useState<EnglishProgress | null>(null)
    const [lessons, setLessons] = useState<LessonSummary[] | null>(null)
    const [level, setLevel] = useState<string | null>(null)
    const [search, setSearch] = useState("")
    const [creating, setCreating] = useState(false)

    useEffect(() => {
        if (!ready) return
        englishApi.progress().then((p) => { setProgress(p); setLevel((l) => l ?? p.level ?? "") }).catch(() => setLevel(""))
    }, [ready])

    const loadLessons = useCallback(() => {
        if (level === null) return
        englishApi.lessons({ level: level || undefined, search: search || undefined }).then(setLessons).catch(() => setLessons([]))
    }, [level, search])
    useEffect(() => {
        if (!ready) return
        const t = setTimeout(loadLessons, 250)
        return () => clearTimeout(t)
    }, [ready, loadLessons])

    if (!ready) return null
    const ai = progress?.ai.actions

    return (
        <AppPage
            title={<>English <span className="text-gradient">for work</span></>}
            subtitle="Read, listen, speak and build vocabulary at your level, with an AI coach when you need one."
            actions={<Button onClick={() => setCreating(true)}><Plus /> New lesson</Button>}
        >
            {!progress ? <Spinner /> : (
                <div className="space-y-8">
                    <div className="grid gap-4 lg:grid-cols-[1fr_2fr]">
                        <Reveal className="relative overflow-hidden rounded-3xl border-gradient p-6">
                            <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-primary/30 blur-3xl" />
                            <Trophy className="h-8 w-8 text-primary" />
                            {progress.level ? (
                                <>
                                    <p className="mt-3 text-sm text-muted-foreground">Your level</p>
                                    <p className="text-5xl font-bold">{progress.level}</p>
                                    <p className="mt-2 text-sm text-muted-foreground">{progress.words.studied} words studied · {progress.words.mastered} mastered</p>
                                    <Button variant="outline" size="sm" className="mt-4" asChild><Link href="/english/placement">Retake placement test</Link></Button>
                                </>
                            ) : (
                                <>
                                    <h2 className="mt-3 text-xl font-semibold">What&apos;s your level?</h2>
                                    <p className="mt-1 text-sm text-muted-foreground">A 5-minute test (A1–C1) with listening. Lessons and conversations then match you.</p>
                                    <Button className="mt-4" asChild><Link href="/english/placement">Take the test <ArrowRight /></Link></Button>
                                </>
                            )}
                        </Reveal>

                        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                            {progress.skills.map((s, i) => {
                                const meta = SKILL_META[s.skill]
                                const Inner = (
                                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className="h-full rounded-2xl border border-border/70 glass p-4 transition hover:border-primary/50">
                                        <div className="flex items-center justify-between">
                                            <meta.icon className="h-5 w-5 text-primary" />
                                            {s.averagePercent !== null && <span className={cn("text-sm font-semibold tabular-nums", s.averagePercent >= 80 ? "text-emerald-400" : s.averagePercent >= 50 ? "text-amber-300" : "text-red-400")}>{s.averagePercent}%</span>}
                                        </div>
                                        <p className="mt-3 font-medium">{meta.label}</p>
                                        <p className="text-xs text-muted-foreground">{s.sessions ? `${s.sessions} sessions · ${s.last30Days} this month` : "Not started"}</p>
                                    </motion.div>
                                )
                                return meta.href ? <Link key={s.skill} href={meta.href}>{Inner}</Link> : <div key={s.skill}>{Inner}</div>
                            })}
                        </div>
                    </div>

                    <div className="grid gap-4 md:grid-cols-3">
                        <Link href="/english/speaking" className="group rounded-3xl border border-border/70 glass p-6 transition hover:-translate-y-1 hover:border-primary/60">
                            <Mic className="h-7 w-7 text-fuchsia-300" />
                            <h3 className="mt-3 text-lg font-semibold">Speaking coach</h3>
                            <p className="mt-1 text-sm text-muted-foreground">Role-play a job interview, stand-up or client call by voice. The AI corrects you as you go.</p>
                            <span className="mt-3 inline-flex items-center gap-1 text-sm text-primary">Start talking <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" /></span>
                        </Link>
                        <Link href="/english/writing" className="group rounded-3xl border border-border/70 glass p-6 transition hover:-translate-y-1 hover:border-primary/60">
                            <PenLine className="h-7 w-7 text-sky-300" />
                            <h3 className="mt-3 text-lg font-semibold">Writing check</h3>
                            <p className="mt-1 text-sm text-muted-foreground">Paste a work email or paragraph. Get a corrected version and explanations in Thai.</p>
                            <span className="mt-3 inline-flex items-center gap-1 text-sm text-primary">Check my writing <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" /></span>
                        </Link>
                        <Link href="/flashcards" className="group rounded-3xl border border-border/70 glass p-6 transition hover:-translate-y-1 hover:border-primary/60">
                            <Layers className="h-7 w-7 text-emerald-300" />
                            <h3 className="mt-3 text-lg font-semibold">Vocabulary</h3>
                            <p className="mt-1 text-sm text-muted-foreground">Tap any word in a lesson to save it. Review with flashcards: flip, listen, type or say.</p>
                            <span className="mt-3 inline-flex items-center gap-1 text-sm text-primary">Open flashcards <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" /></span>
                        </Link>
                    </div>

                    <section>
                        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                            <div>
                                <h2 className="text-xl font-semibold">Lesson library</h2>
                                <p className="text-sm text-muted-foreground">Each lesson: read with tap-to-translate, listen, take dictation, or shadow sentence by sentence.</p>
                            </div>
                            <div className="flex gap-2">
                                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search lessons" className="w-48" />
                                <LevelSelect value={level ?? ""} onChange={setLevel} includeAll className="w-32" />
                            </div>
                        </div>
                        {!lessons ? <Spinner className="h-32" /> : lessons.length === 0 ? (
                            <div className="rounded-3xl border border-dashed border-border p-8 text-center text-muted-foreground">
                                No lessons at this level yet. <button className="text-primary underline" onClick={() => setCreating(true)}>Create one with AI</button> or <button className="text-primary underline" onClick={() => setLevel("")}>show all levels</button>.
                            </div>
                        ) : (
                            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                {lessons.map((l) => <LessonCard key={l.id} lesson={l} />)}
                            </div>
                        )}
                    </section>

                    {ai && (
                        <p className="text-xs text-muted-foreground">
                            AI left today: {ai.lesson.remaining}/{ai.lesson.limit} lessons · {ai.roleplay.remaining}/{ai.roleplay.limit} conversation turns · {ai.writing.remaining}/{ai.writing.limit} writing checks · {ai.word.remaining}/{ai.word.limit} new word lookups (words already in the dictionary are free).
                        </p>
                    )}
                </div>
            )}
            <NewLessonDialog open={creating} onOpenChange={setCreating} defaultLevel={progress?.level ?? "B1"} onCreated={(id) => router.push(`/english/lessons/${id}`)} />
        </AppPage>
    )
}
