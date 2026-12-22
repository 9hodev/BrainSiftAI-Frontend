"use client"

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { AnimatePresence, motion } from "framer-motion"
import toast from "react-hot-toast"
import { ArrowLeft, Ear, Keyboard, Mic, PartyPopper, RotateCcw, Square, Volume2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { AppPage, Pill, Spinner, useRequireAuth } from "@/components/page-shell"
import { Segmented } from "@/components/form-bits"
import { SpeakButton } from "@/components/speak-button"
import { invalidateStreak } from "@/components/streak"
import { apiError, cardsApi, type Grade, type QueueCard } from "@/lib/study"
import { canListen, compareWords, listen, speak, type Accent, type Listener } from "@/lib/speech"
import { cn } from "@/lib/utils"

type Mode = "flip" | "type" | "listen" | "speak"

const GRADES: { grade: Grade; label: string; key: string; className: string }[] = [
    { grade: "again", label: "Again", key: "1", className: "border-red-400/50 hover:bg-red-400/10 text-red-300" },
    { grade: "hard", label: "Hard", key: "2", className: "border-amber-400/50 hover:bg-amber-400/10 text-amber-300" },
    { grade: "good", label: "Good", key: "3", className: "border-sky-400/50 hover:bg-sky-400/10 text-sky-300" },
    { grade: "easy", label: "Easy", key: "4", className: "border-emerald-400/50 hover:bg-emerald-400/10 text-emerald-300" },
]

const MODE_HELP: Record<Mode, string> = {
    flip: "See the word, recall the meaning, then flip.",
    type: "See the meaning, type the word.",
    listen: "Listen, then type what you hear.",
    speak: "See the meaning, say the word out loud.",
}

function Review() {
    const params = useSearchParams()
    const deckId = params.get("deck") ?? undefined
    const ready = useRequireAuth(deckId ? `/flashcards/review?deck=${deckId}` : "/flashcards/review")
    const [queue, setQueue] = useState<QueueCard[] | null>(null)
    const [index, setIndex] = useState(0)
    const [revealed, setRevealed] = useState(false)
    const [typed, setTyped] = useState("")
    const [checked, setChecked] = useState<null | { ok: boolean; said?: string }>(null)
    const [mode, setMode] = useState<Mode>("flip")
    const [accent, setAccent] = useState<Accent>("en-US")
    const [autoplay, setAutoplay] = useState(true)
    const [stats, setStats] = useState({ reviewed: 0, again: 0 })
    const [listening, setListening] = useState<Listener | null>(null)
    const [interim, setInterim] = useState("")
    const repeats = useRef(new Map<string, number>())
    const inputRef = useRef<HTMLInputElement>(null)

    useEffect(() => {
        try {
            const saved = JSON.parse(localStorage.getItem("bsai-card-prefs") || "{}")
            if (saved.mode) setMode(saved.mode)
            if (saved.accent) setAccent(saved.accent)
            if (typeof saved.autoplay === "boolean") setAutoplay(saved.autoplay)
        } catch { /* ignore */ }
    }, [])
    // Saved only when the learner changes a setting, so loading never overwrites it.
    const savePrefs = (patch: Partial<{ mode: Mode; accent: Accent; autoplay: boolean }>) => {
        try {
            const saved = JSON.parse(localStorage.getItem("bsai-card-prefs") || "{}")
            localStorage.setItem("bsai-card-prefs", JSON.stringify({ ...saved, ...patch }))
        } catch { /* ignore */ }
    }
    const chooseMode = (m: Mode) => { setMode(m); savePrefs({ mode: m }) }
    const chooseAccent = (a: Accent) => { setAccent(a); savePrefs({ accent: a }) }
    const chooseAutoplay = (v: boolean) => { setAutoplay(v); savePrefs({ autoplay: v }) }

    useEffect(() => {
        if (ready) cardsApi.queue(deckId, 50).then((q) => setQueue(q.items)).catch((e) => { toast.error(apiError(e)); setQueue([]) })
    }, [ready, deckId])

    const card = queue?.[index]
    const isEnglish = card?.language === "en"
    const effectiveMode: Mode = isEnglish ? mode : "flip"

    // New card: reset state, play audio for listen mode (and flip when autoplay is on).
    useEffect(() => {
        if (!card) return
        setRevealed(false)
        setTyped("")
        setChecked(null)
        setInterim("")
        if (isEnglish && (effectiveMode === "listen" || (autoplay && effectiveMode === "flip"))) speak(card.front, { accent })
        if (effectiveMode === "type" || effectiveMode === "listen") setTimeout(() => inputRef.current?.focus(), 50)
    }, [card?.id, index]) // eslint-disable-line react-hooks/exhaustive-deps

    // Switching to a typing mode focuses the answer box.
    useEffect(() => {
        if (!revealed && (effectiveMode === "type" || effectiveMode === "listen")) setTimeout(() => inputRef.current?.focus(), 50)
    }, [effectiveMode]) // eslint-disable-line react-hooks/exhaustive-deps

    const grade = useCallback(async (g: Grade) => {
        if (!card || !queue) return
        try {
            await cardsApi.review(card.id, g)
        } catch (err) {
            toast.error(apiError(err))
            return
        }
        invalidateStreak()
        setStats((s) => ({ reviewed: s.reviewed + 1, again: s.again + (g === "again" ? 1 : 0) }))
        // Missed cards come back at the end of this session (up to twice).
        const seen = repeats.current.get(card.id) ?? 0
        if (g === "again" && seen < 2) {
            repeats.current.set(card.id, seen + 1)
            setQueue([...queue, card])
        }
        setIndex((i) => i + 1)
    }, [card, queue])

    const check = () => {
        if (!card) return
        const target = card.front
        const { correct, total } = compareWords(target, typed)
        const ok = total > 0 && correct === total && typed.trim().split(/\s+/).length <= total + 1
        setChecked({ ok })
        setRevealed(true)
        if (isEnglish) speak(card.front, { accent })
    }

    const startListening = () => {
        if (!card) return
        try {
            const l = listen({ onInterim: setInterim })
            setListening(l)
            l.result.then((said) => {
                const { correct, total } = compareWords(card.front, said)
                setChecked({ ok: total > 0 && correct === total, said })
                setRevealed(true)
            }).catch((e) => toast.error(e.message)).finally(() => setListening(null))
        } catch (e: any) {
            toast.error(e.message)
        }
    }

    // Keys: Space/Enter flips, 1-4 grade.
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (!card) return
            const inField = (e.target as HTMLElement)?.tagName === "INPUT"
            if (!revealed) {
                if (effectiveMode === "flip" && (e.key === " " || e.key === "Enter")) { e.preventDefault(); setRevealed(true) }
                return
            }
            if (inField && !["1", "2", "3", "4"].includes(e.key)) return
            const g = GRADES.find((x) => x.key === e.key)
            if (g) { e.preventDefault(); grade(g.grade) }
            if (e.key === "Enter" && checked) { e.preventDefault(); grade(checked.ok ? "good" : "again") }
        }
        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)
    }, [card, revealed, effectiveMode, grade, checked])

    const total = queue?.length ?? 0
    const progress = total ? (index / total) * 100 : 0
    const prompt = useMemo(() => {
        if (!card) return null
        if (effectiveMode === "flip") return { main: card.front, sub: card.phonetic }
        if (effectiveMode === "listen") return { main: "🎧", sub: "Type what you hear" }
        return { main: card.back, sub: card.partOfSpeech }
    }, [card, effectiveMode])

    if (!ready) return null

    return (
        <AppPage width="max-w-2xl">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <Button variant="ghost" size="sm" asChild><Link href={deckId ? `/flashcards/${deckId}` : "/flashcards"}><ArrowLeft /> Back</Link></Button>
                <div className="flex flex-wrap items-center gap-2">
                    <Segmented value={mode} onChange={chooseMode} options={[
                        { value: "flip", label: <span className="flex items-center gap-1"><RotateCcw className="h-3.5 w-3.5" /> Flip</span> },
                        { value: "type", label: <span className="flex items-center gap-1"><Keyboard className="h-3.5 w-3.5" /> Type</span> },
                        { value: "listen", label: <span className="flex items-center gap-1"><Ear className="h-3.5 w-3.5" /> Listen</span> },
                        ...(canListen() ? [{ value: "speak" as Mode, label: <span className="flex items-center gap-1"><Mic className="h-3.5 w-3.5" /> Speak</span> }] : []),
                    ]} />
                    <Segmented value={accent} onChange={chooseAccent} options={[{ value: "en-US", label: "US" }, { value: "en-GB", label: "UK" }]} />
                </div>
            </div>

            {!queue ? <Spinner /> : !card ? (
                <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="rounded-3xl border-gradient p-10 text-center">
                    <PartyPopper className="mx-auto h-12 w-12 text-amber-300" />
                    <h2 className="mt-4 text-2xl font-semibold">{stats.reviewed ? "Session complete!" : "Nothing to review right now"}</h2>
                    {stats.reviewed > 0 && <p className="mt-2 text-muted-foreground">{stats.reviewed} reviews · {stats.reviewed - stats.again} remembered</p>}
                    <div className="mt-6 flex justify-center gap-2">
                        <Button variant="outline" asChild><Link href="/flashcards">Decks</Link></Button>
                        <Button asChild><Link href="/today">Today&apos;s plan</Link></Button>
                    </div>
                </motion.div>
            ) : (
                <>
                    <div className="mb-3 flex items-center justify-between text-sm text-muted-foreground">
                        <span className="flex items-center gap-2 truncate">{card.isNew && <Pill className="bg-primary/15 text-primary">New</Pill>}{card.deckTitle}</span>
                        <span className="tabular-nums">{index + 1} / {total}</span>
                    </div>
                    <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-muted">
                        <motion.div className="h-full bg-brand-gradient" animate={{ width: `${progress}%` }} />
                    </div>
                    <p className="mb-3 text-center text-xs text-muted-foreground">{MODE_HELP[effectiveMode]}{!isEnglish && mode !== "flip" ? " (This deck is not English vocabulary, so it uses Flip.)" : ""}</p>

                    <AnimatePresence mode="wait">
                        <motion.div
                            key={`${card.id}-${index}`}
                            initial={{ opacity: 0, rotateX: -8, y: 10 }}
                            animate={{ opacity: 1, rotateX: 0, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            transition={{ duration: 0.2 }}
                            className="rounded-3xl border-gradient p-1"
                        >
                            <div
                                className={cn("min-h-[300px] rounded-[1.35rem] bg-card/80 p-8 text-center", effectiveMode === "flip" && !revealed && "cursor-pointer")}
                                onClick={() => effectiveMode === "flip" && !revealed && setRevealed(true)}
                            >
                                <div className="flex items-center justify-center gap-2">
                                    <h2 className="whitespace-pre-line text-3xl font-bold leading-tight md:text-4xl">{prompt?.main}</h2>
                                    {isEnglish && (effectiveMode === "flip" || effectiveMode === "listen") && (
                                        <button onClick={(e) => { e.stopPropagation(); speak(card.front, { accent }) }} className="rounded-full p-2 text-primary hover:bg-accent" aria-label="Play">
                                            <Volume2 className="h-6 w-6" />
                                        </button>
                                    )}
                                </div>
                                {prompt?.sub && <p className="mt-2 font-mono text-sm text-muted-foreground">{prompt.sub}</p>}

                                {(effectiveMode === "type" || effectiveMode === "listen") && !revealed && (
                                    <form className="mx-auto mt-8 flex max-w-sm gap-2" onSubmit={(e) => { e.preventDefault(); check() }} onClick={(e) => e.stopPropagation()}>
                                        <Input ref={inputRef} value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Type the English word" autoComplete="off" autoCapitalize="off" spellCheck={false} />
                                        <Button type="submit">Check</Button>
                                    </form>
                                )}
                                {effectiveMode === "speak" && !revealed && (
                                    <div className="mt-8" onClick={(e) => e.stopPropagation()}>
                                        {listening ? (
                                            <Button size="lg" variant="destructive" onClick={() => listening.stop()}><Square /> Stop</Button>
                                        ) : (
                                            <Button size="lg" onClick={startListening}><Mic /> Say it</Button>
                                        )}
                                        {interim && <p className="mt-3 text-muted-foreground">“{interim}”</p>}
                                        <button className="mt-4 block w-full text-xs text-muted-foreground underline" onClick={() => setRevealed(true)}>Show answer</button>
                                    </div>
                                )}
                                {effectiveMode === "flip" && !revealed && <p className="mt-10 text-sm text-muted-foreground">Tap or press Space to flip</p>}

                                {revealed && (
                                    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-6 space-y-2 border-t border-border/60 pt-6">
                                        {checked && (
                                            <p className={cn("text-sm font-semibold", checked.ok ? "text-emerald-400" : "text-red-400")}>
                                                {checked.ok ? "Correct!" : checked.said !== undefined ? `Heard: “${checked.said || "nothing"}”` : `You typed: “${typed || "nothing"}”`}
                                            </p>
                                        )}
                                        {effectiveMode !== "flip" && (
                                            <p className="flex items-center justify-center gap-2 text-2xl font-bold">{card.front}<SpeakButton text={card.front} accent={accent} /></p>
                                        )}
                                        {card.phonetic && effectiveMode !== "flip" && <p className="font-mono text-sm text-muted-foreground">{card.phonetic}</p>}
                                        {effectiveMode === "flip" && <p className="whitespace-pre-line text-xl font-semibold">{card.back}</p>}
                                        {effectiveMode !== "flip" && effectiveMode !== "type" && effectiveMode !== "speak" && <p className="text-lg">{card.back}</p>}
                                        {card.definition && <p className="text-sm text-muted-foreground">{card.definition}</p>}
                                        {card.example && (
                                            <p className="text-sm italic">“{card.example}” {isEnglish && <SpeakButton text={card.example} accent={accent} />}</p>
                                        )}
                                        {card.exampleTranslation && <p className="text-xs text-muted-foreground">{card.exampleTranslation}</p>}
                                    </motion.div>
                                )}
                            </div>
                        </motion.div>
                    </AnimatePresence>

                    <div className={cn("mt-5 grid grid-cols-4 gap-2 transition", !revealed && "pointer-events-none opacity-30")}>
                        {GRADES.map((g) => (
                            <button
                                key={g.grade}
                                onClick={() => grade(g.grade)}
                                className={cn(
                                    "rounded-2xl border bg-background/40 py-3 text-sm font-semibold transition",
                                    g.className,
                                    checked && ((checked.ok && g.grade === "good") || (!checked.ok && g.grade === "again")) && "ring-2 ring-primary",
                                )}
                            >
                                {g.label}<span className="ml-1 text-xs opacity-60">{g.key}</span>
                            </button>
                        ))}
                    </div>
                    <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                        <label className="flex items-center gap-2"><input type="checkbox" checked={autoplay} onChange={(e) => chooseAutoplay(e.target.checked)} /> Read words aloud</label>
                        <span className="hidden md:inline">Space: flip · 1–4: rate · Enter: accept suggestion</span>
                    </div>
                </>
            )}
        </AppPage>
    )
}

export default function ReviewPage() {
    return <Suspense fallback={null}><Review /></Suspense>
}
