"use client"

import { Suspense, useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import toast from "react-hot-toast"
import { motion } from "framer-motion"
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Ear, Eye, EyeOff, Headphones, Mic, Pause, Play, Repeat, Square, Trash2, Turtle, XCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { AppPage, LevelBadge, Spinner, useRequireAuth } from "@/components/page-shell"
import { Segmented } from "@/components/form-bits"
import { SpeakButton } from "@/components/speak-button"
import { InteractiveText, useWordPopup } from "@/components/word-popup"
import { invalidateStreak } from "@/components/streak"
import { apiError, cardsApi, englishApi, type Lesson, type PracticeKind, type PracticeResult } from "@/lib/study"
import { canListen, compareWords, listen, speak, stopSpeaking, type Accent, type Listener, type WordMark } from "@/lib/speech"
import { cn } from "@/lib/utils"

type Mode = PracticeKind

function Marks({ marks }: { marks: WordMark[] }) {
    return (
        <p className="leading-relaxed">
            {marks.map((m, i) => (
                <span key={i} className={cn("mr-1 rounded px-0.5", m.ok ? "text-emerald-300" : "bg-red-400/15 text-red-300 line-through decoration-red-400/60")}>{m.word}</span>
            ))}
        </p>
    )
}

function Questions({ lesson, kind, onDone }: { lesson: Lesson; kind: "reading" | "listening"; onDone: () => void }) {
    const [answers, setAnswers] = useState<number[]>(() => lesson.questions.map(() => -1))
    const [result, setResult] = useState<PracticeResult | null>(null)
    const [busy, setBusy] = useState(false)
    if (!lesson.questions.length) return <p className="text-sm text-muted-foreground">This lesson has no questions.</p>
    const submit = async () => {
        setBusy(true)
        try {
            const r = await englishApi.submit(lesson.id, { kind, answers })
            setResult(r)
            invalidateStreak()
            onDone()
        } catch (e) {
            toast.error(apiError(e))
        } finally {
            setBusy(false)
        }
    }
    return (
        <div className="space-y-5">
            {lesson.questions.map((q, qi) => {
                const r = result?.results?.[qi]
                return (
                    <div key={qi} className="rounded-2xl border border-border/70 bg-background/30 p-4">
                        <p className="mb-3 font-medium">{qi + 1}. {q.question}</p>
                        <div className="grid gap-2 sm:grid-cols-2">
                            {q.options.map((o, oi) => {
                                const chosen = answers[qi] === oi
                                const right = r && r.correctAnswer === oi
                                const wrong = r && chosen && !r.correct
                                return (
                                    <button
                                        key={oi}
                                        disabled={!!result}
                                        onClick={() => setAnswers(answers.map((a, i) => (i === qi ? oi : a)))}
                                        className={cn(
                                            "rounded-xl border px-3 py-2 text-left text-sm transition",
                                            right ? "border-emerald-400/60 bg-emerald-400/10" : wrong ? "border-red-400/60 bg-red-400/10" : chosen ? "border-primary bg-primary/10" : "border-border/70 hover:border-primary/50",
                                        )}
                                    >
                                        {o}
                                    </button>
                                )
                            })}
                        </div>
                        {r?.explanation && <p className="mt-2 text-sm text-muted-foreground">💡 {r.explanation}</p>}
                    </div>
                )
            })}
            {result ? (
                <div className={cn("rounded-2xl border p-4 font-semibold", result.percent >= 80 ? "border-emerald-400/40 bg-emerald-400/5 text-emerald-300" : "border-amber-400/40 bg-amber-400/5 text-amber-200")}>
                    {result.score}/{result.total} correct ({result.percent}%)
                </div>
            ) : (
                <Button onClick={submit} disabled={busy || answers.some((a) => a < 0)}>Check answers</Button>
            )}
        </div>
    )
}

function ReadingMode({ lesson, onWord }: { lesson: Lesson; onWord: (w: string, c: string, r: DOMRect) => void }) {
    return (
        <div className="space-y-8">
            <div className="rounded-3xl border border-border/70 glass p-6 md:p-8">
                <p className="mb-4 text-xs text-muted-foreground">Tap any word for its meaning. Save useful ones to your flashcards.</p>
                <div className="space-y-4 text-lg leading-relaxed">
                    {lesson.text.split(/\n\s*\n/).map((para, i) => <p key={i}><InteractiveText text={para} onWord={onWord} /></p>)}
                </div>
            </div>
            {lesson.vocabulary.length > 0 && <Vocabulary lesson={lesson} />}
            <section>
                <h2 className="mb-3 text-lg font-semibold">Comprehension</h2>
                <Questions lesson={lesson} kind="reading" onDone={() => {}} />
            </section>
        </div>
    )
}

function Vocabulary({ lesson }: { lesson: Lesson }) {
    const [saved, setSaved] = useState<Set<string>>(new Set())
    const save = async (word: string) => {
        try {
            await cardsApi.saveWord(word)
            setSaved(new Set(saved).add(word))
            toast.success(`Saved "${word}"`)
        } catch (e) {
            toast.error(apiError(e))
        }
    }
    return (
        <section>
            <h2 className="mb-3 text-lg font-semibold">Key vocabulary</h2>
            <div className="grid gap-2 sm:grid-cols-2">
                {lesson.vocabulary.map((v) => (
                    <div key={v.word} className="rounded-2xl border border-border/70 glass p-4">
                        <div className="flex items-start justify-between gap-2">
                            <div>
                                <p className="flex items-center gap-1 font-semibold">{v.word}<SpeakButton text={v.word} /></p>
                                <p className="font-mono text-xs text-muted-foreground">{[v.phonetic, v.partOfSpeech].filter(Boolean).join(" · ")}</p>
                            </div>
                            <Button size="sm" variant="ghost" disabled={saved.has(v.word)} onClick={() => save(v.word)}>{saved.has(v.word) ? "Saved" : "+ Save"}</Button>
                        </div>
                        <p className="mt-1 text-sm">{v.meaning}</p>
                        {v.example && <p className="mt-1 text-xs italic text-muted-foreground">“{v.example}”</p>}
                    </div>
                ))}
            </div>
        </section>
    )
}

const RATES = [0.75, 0.9, 1, 1.15]

function ListeningMode({ lesson, accent, onWord }: { lesson: Lesson; accent: Accent; onWord: (w: string, c: string, r: DOMRect) => void }) {
    const [playing, setPlaying] = useState(false)
    const [current, setCurrent] = useState(-1)
    const [rate, setRate] = useState(1)
    const [showText, setShowText] = useState(false)
    const stopRef = useRef(false)

    useEffect(() => () => { stopRef.current = true; stopSpeaking() }, [])

    const play = async (from = 0) => {
        stopRef.current = false
        setPlaying(true)
        for (let i = from; i < lesson.sentences.length; i++) {
            if (stopRef.current) break
            setCurrent(i)
            await speak(lesson.sentences[i], { rate, accent })
            if (stopRef.current) break
            await new Promise((r) => setTimeout(r, 250))
        }
        setPlaying(false)
        if (!stopRef.current) setCurrent(-1)
    }
    const pause = () => { stopRef.current = true; stopSpeaking(); setPlaying(false) }

    return (
        <div className="space-y-8">
            <div className="rounded-3xl border-gradient p-1">
                <div className="rounded-[1.35rem] bg-card/80 p-6">
                    <div className="flex flex-wrap items-center gap-3">
                        {playing ? (
                            <Button size="lg" onClick={pause}><Pause /> Pause</Button>
                        ) : (
                            <Button size="lg" onClick={() => play(current >= 0 ? current : 0)}><Play /> {current >= 0 ? "Resume" : "Play"}</Button>
                        )}
                        <Button variant="outline" onClick={() => { pause(); setCurrent(-1); setTimeout(() => play(0), 50) }}><Repeat /> From start</Button>
                        <div className="flex items-center gap-1 rounded-xl border border-border/70 p-1">
                            <Turtle className="mx-1 h-4 w-4 text-muted-foreground" />
                            {RATES.map((r) => (
                                <button key={r} onClick={() => setRate(r)} className={cn("rounded-lg px-2 py-1 text-xs font-medium", rate === r ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>{r}×</button>
                            ))}
                        </div>
                        <Button variant="ghost" onClick={() => setShowText(!showText)}>{showText ? <><EyeOff /> Hide text</> : <><Eye /> Show text</>}</Button>
                    </div>
                    <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-muted">
                        <motion.div className="h-full bg-brand-gradient" animate={{ width: `${current < 0 ? 0 : ((current + 1) / lesson.sentences.length) * 100}%` }} />
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">Sentence {Math.max(current + 1, 0)} of {lesson.sentences.length}. Try listening without the text first, then answer the questions.</p>
                    {showText && (
                        <div className="mt-6 space-y-1 text-lg leading-relaxed">
                            {lesson.sentences.map((s, i) => (
                                <span key={i} className={cn("mr-1 rounded transition", i === current && "bg-amber-300/20")}>
                                    <InteractiveText text={s} onWord={onWord} />{" "}
                                </span>
                            ))}
                        </div>
                    )}
                </div>
            </div>
            <section>
                <h2 className="mb-3 text-lg font-semibold">Listening questions</h2>
                <Questions lesson={lesson} kind="listening" onDone={() => setShowText(true)} />
            </section>
        </div>
    )
}

function DictationMode({ lesson, accent }: { lesson: Lesson; accent: Accent }) {
    const [i, setI] = useState(0)
    const [typed, setTyped] = useState("")
    const [marks, setMarks] = useState<WordMark[] | null>(null)
    const [score, setScore] = useState({ correct: 0, total: 0 })
    const [done, setDone] = useState<PracticeResult | null>(null)
    const inputRef = useRef<HTMLInputElement>(null)
    const sentence = lesson.sentences[i]

    useEffect(() => {
        if (sentence && !done) { speak(sentence, { accent, rate: 0.9 }); setTimeout(() => inputRef.current?.focus(), 50) }
    }, [i]) // eslint-disable-line react-hooks/exhaustive-deps

    const check = () => {
        const r = compareWords(sentence, typed)
        setMarks(r.marks)
        setScore((s) => ({ correct: s.correct + r.correct, total: s.total + r.total }))
    }
    const next = async () => {
        if (i + 1 < lesson.sentences.length) { setI(i + 1); setTyped(""); setMarks(null); return }
        try {
            const r = await englishApi.submit(lesson.id, { kind: "dictation", score: score.correct, total: Math.max(score.total, 1) })
            setDone(r)
            invalidateStreak()
        } catch (e) { toast.error(apiError(e)) }
    }

    if (done) return <Finished result={done} label="Dictation" />
    return (
        <div className="mx-auto max-w-2xl rounded-3xl border-gradient p-1">
            <div className="rounded-[1.35rem] bg-card/80 p-6 md:p-8">
                <div className="mb-4 flex items-center justify-between text-sm text-muted-foreground">
                    <span>Sentence {i + 1} / {lesson.sentences.length}</span>
                    <span className="tabular-nums">{score.total ? Math.round((score.correct / score.total) * 100) : 0}% words right</span>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={() => speak(sentence, { accent, rate: 0.9 })}><Play /> Play</Button>
                    <Button variant="outline" onClick={() => speak(sentence, { accent, rate: 0.65 })}><Turtle /> Slow</Button>
                </div>
                <form className="mt-5 flex gap-2" onSubmit={(e) => { e.preventDefault(); marks ? next() : check() }}>
                    <Input ref={inputRef} value={typed} onChange={(e) => setTyped(e.target.value)} disabled={!!marks} placeholder="Type exactly what you hear" autoComplete="off" spellCheck={false} />
                    <Button type="submit">{marks ? <>Next <ArrowRight /></> : "Check"}</Button>
                </form>
                {marks && (
                    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-5 rounded-2xl border border-border/70 bg-background/40 p-4 text-lg">
                        <Marks marks={marks} />
                        <p className="mt-2 text-xs text-muted-foreground">Green: you got it. Red: missed or misspelled. Punctuation and capitals don&apos;t count.</p>
                    </motion.div>
                )}
            </div>
        </div>
    )
}

function ShadowingMode({ lesson, accent }: { lesson: Lesson; accent: Accent }) {
    const [i, setI] = useState(0)
    const [listener, setListener] = useState<Listener | null>(null)
    const [interim, setInterim] = useState("")
    const [attempt, setAttempt] = useState<{ marks: WordMark[]; correct: number; total: number; said: string } | null>(null)
    const best = useRef<Map<number, { correct: number; total: number }>>(new Map())
    const [done, setDone] = useState<PracticeResult | null>(null)
    const sentence = lesson.sentences[i]
    const supported = canListen()

    const record = () => {
        setAttempt(null)
        setInterim("")
        try {
            const l = listen({ onInterim: setInterim, lang: accent })
            setListener(l)
            l.result.then((said) => {
                const r = compareWords(sentence, said)
                setAttempt({ ...r, said })
                const prev = best.current.get(i)
                if (!prev || r.correct > prev.correct) best.current.set(i, { correct: r.correct, total: r.total })
            }).catch((e) => toast.error(e.message)).finally(() => setListener(null))
        } catch (e: any) { toast.error(e.message) }
    }
    const next = async () => {
        if (i + 1 < lesson.sentences.length) { setI(i + 1); setAttempt(null); setInterim(""); return }
        const all = [...best.current.values()]
        const correct = all.reduce((s, x) => s + x.correct, 0)
        const total = lesson.sentences.reduce((s, x) => s + compareWords(x, "").total, 0)
        try {
            const r = await englishApi.submit(lesson.id, { kind: "shadowing", score: Math.min(correct, total), total: Math.max(total, 1) })
            setDone(r)
            invalidateStreak()
        } catch (e) { toast.error(apiError(e)) }
    }

    if (!supported) return <p className="rounded-2xl border border-amber-400/40 bg-amber-400/5 p-4 text-sm">Shadowing needs speech recognition, which this browser does not have. Use Chrome, Edge or Safari.</p>
    if (done) return <Finished result={done} label="Shadowing" />
    const pct = attempt && attempt.total ? Math.round((attempt.correct / attempt.total) * 100) : null

    return (
        <div className="mx-auto max-w-2xl rounded-3xl border-gradient p-1">
            <div className="rounded-[1.35rem] bg-card/80 p-6 md:p-8">
                <div className="mb-4 flex items-center justify-between text-sm text-muted-foreground">
                    <span>Sentence {i + 1} / {lesson.sentences.length}</span>
                    <span>Listen, then repeat out loud</span>
                </div>
                <p className="text-xl font-medium leading-relaxed">{sentence}</p>
                <div className="mt-5 flex flex-wrap gap-2">
                    <Button variant="outline" onClick={() => speak(sentence, { accent })}><Play /> Listen</Button>
                    <Button variant="outline" onClick={() => speak(sentence, { accent, rate: 0.7 })}><Turtle /> Slow</Button>
                    {listener ? (
                        <Button variant="destructive" onClick={() => listener.stop()}><Square /> Stop</Button>
                    ) : (
                        <Button onClick={record}><Mic /> {attempt ? "Try again" : "Record"}</Button>
                    )}
                </div>
                {listener && <p className="mt-4 animate-pulse text-muted-foreground">🎙️ {interim || "Listening…"}</p>}
                {attempt && (
                    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-5 space-y-2 rounded-2xl border border-border/70 bg-background/40 p-4">
                        <p className={cn("font-semibold", (pct ?? 0) >= 80 ? "text-emerald-400" : (pct ?? 0) >= 50 ? "text-amber-300" : "text-red-400")}>{pct}% of words recognised</p>
                        <Marks marks={attempt.marks} />
                        <p className="text-xs text-muted-foreground">Heard: “{attempt.said || "nothing"}”. Red words were not recognised: listen again and focus on them.</p>
                    </motion.div>
                )}
                <div className="mt-6 flex justify-end">
                    <Button variant={attempt ? "default" : "ghost"} onClick={next}>{i + 1 < lesson.sentences.length ? <>Next sentence <ArrowRight /></> : "Finish"}</Button>
                </div>
            </div>
        </div>
    )
}

function Finished({ result, label }: { result: PracticeResult; label: string }) {
    return (
        <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="mx-auto max-w-xl rounded-3xl border-gradient p-8 text-center">
            {result.percent >= 70 ? <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" /> : <XCircle className="mx-auto h-12 w-12 text-amber-300" />}
            <h2 className="mt-3 text-2xl font-semibold">{label}: {result.percent}%</h2>
            <p className="mt-1 text-muted-foreground">{result.score} of {result.total} words. Saved to your progress.</p>
            <Button className="mt-5" asChild><Link href="/today">Back to today&apos;s plan</Link></Button>
        </motion.div>
    )
}

function LessonPage() {
    const { id } = useParams<{ id: string }>()
    const params = useSearchParams()
    const router = useRouter()
    const ready = useRequireAuth(`/english/lessons/${id}`)
    const [lesson, setLesson] = useState<Lesson | null>(null)
    const [missing, setMissing] = useState(false)
    const [mode, setMode] = useState<Mode>((params.get("mode") as Mode) || "reading")
    const [accent, setAccent] = useState<Accent>("en-US")
    const { open, popup } = useWordPopup()

    useEffect(() => { if (ready) englishApi.lesson(id).then(setLesson).catch(() => setMissing(true)) }, [ready, id])
    const changeMode = useCallback((m: Mode) => {
        stopSpeaking()
        setMode(m)
        router.replace(`/english/lessons/${id}?mode=${m}`, { scroll: false })
    }, [id, router])

    if (!ready) return null
    if (missing) return <AppPage title="Lesson not found"><Link href="/english" className="text-primary underline">Back to the English hub</Link></AppPage>
    if (!lesson) return <AppPage><Spinner /></AppPage>

    return (
        <AppPage
            width="max-w-4xl"
            title={<span className="flex flex-wrap items-center gap-3">{lesson.title} <LevelBadge level={lesson.level} /></span>}
            subtitle={`${lesson.topic ?? "General"} · ${lesson.words} words · ${lesson.sentences.length} sentences`}
            actions={
                <>
                    <Button variant="outline" asChild><Link href="/english"><ArrowLeft /> Library</Link></Button>
                    {lesson.isOwner && (
                        <Button variant="ghost" className="text-red-400" onClick={() => { if (confirm("Delete this lesson?")) englishApi.deleteLesson(lesson.id).then(() => router.push("/english")).catch((e) => toast.error(apiError(e))) }}>
                            <Trash2 />
                        </Button>
                    )}
                </>
            }
        >
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <Segmented value={mode} onChange={changeMode} options={[
                    { value: "reading", label: <span className="flex items-center gap-1"><BookOpen className="h-3.5 w-3.5" /> Read</span> },
                    { value: "listening", label: <span className="flex items-center gap-1"><Headphones className="h-3.5 w-3.5" /> Listen</span> },
                    { value: "dictation", label: <span className="flex items-center gap-1"><Ear className="h-3.5 w-3.5" /> Dictation</span> },
                    { value: "shadowing", label: <span className="flex items-center gap-1"><Mic className="h-3.5 w-3.5" /> Shadowing</span> },
                ]} />
                <Segmented value={accent} onChange={setAccent} options={[{ value: "en-US", label: "🇺🇸 US" }, { value: "en-GB", label: "🇬🇧 UK" }]} />
            </div>
            {mode === "reading" && <ReadingMode lesson={lesson} onWord={open} />}
            {mode === "listening" && <ListeningMode lesson={lesson} accent={accent} onWord={open} />}
            {mode === "dictation" && <DictationMode key={`d-${lesson.id}`} lesson={lesson} accent={accent} />}
            {mode === "shadowing" && <ShadowingMode key={`s-${lesson.id}`} lesson={lesson} accent={accent} />}
            {popup}
        </AppPage>
    )
}

export default function Page() {
    return <Suspense fallback={null}><LessonPage /></Suspense>
}
