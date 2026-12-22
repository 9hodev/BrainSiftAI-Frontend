"use client"

import { Suspense, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import toast from "react-hot-toast"
import { motion } from "framer-motion"
import { ArrowLeft, Flag, Lightbulb, Loader2, Mic, Send, Square, Volume2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { AppPage, LevelBadge, Spinner, useRequireAuth } from "@/components/page-shell"
import { LevelSelect, Segmented } from "@/components/form-bits"
import { invalidateStreak } from "@/components/streak"
import { apiError, englishApi, type Scenario, type SpeakingSession } from "@/lib/study"
import { canListen, listen, speak, stopSpeaking, type Accent, type Listener } from "@/lib/speech"
import { cn } from "@/lib/utils"

function ScorePill({ label, value }: { label: string; value: number }) {
    return (
        <div className="rounded-2xl border border-border/70 bg-background/40 p-3 text-center">
            <p className="text-2xl font-bold">{value}<span className="text-sm text-muted-foreground">/5</span></p>
            <p className="text-xs text-muted-foreground">{label}</p>
        </div>
    )
}

function Conversation({ initial, accent, onExit }: { initial: SpeakingSession; accent: Accent; onExit: () => void }) {
    const [session, setSession] = useState(initial)
    const [text, setText] = useState("")
    const [busy, setBusy] = useState(false)
    const [listener, setListener] = useState<Listener | null>(null)
    const [autoSpeak, setAutoSpeak] = useState(true)
    const [finishing, setFinishing] = useState(false)
    const endRef = useRef<HTMLDivElement>(null)

    useEffect(() => { if (autoSpeak && initial.messages.length === 1) speak(initial.messages[0].text, { accent }) }, []) // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }) }, [session.messages.length, busy])
    useEffect(() => () => stopSpeaking(), [])

    const send = async (value: string) => {
        const msg = value.trim()
        if (!msg || busy) return
        setBusy(true)
        setText("")
        setSession((s) => ({ ...s, messages: [...s.messages, { role: "user", text: msg }] }))
        try {
            const res = await englishApi.turn(session.id, msg)
            setSession(res)
            invalidateStreak()
            if (autoSpeak) speak(res.reply, { accent })
        } catch (e) {
            toast.error(apiError(e))
            setSession((s) => ({ ...s, messages: s.messages.slice(0, -1) }))
            setText(msg)
        } finally {
            setBusy(false)
        }
    }

    const record = () => {
        stopSpeaking()
        try {
            const l = listen({ lang: accent, onInterim: setText })
            setListener(l)
            l.result.then((said) => { if (said) send(said) }).catch((e) => toast.error(e.message)).finally(() => setListener(null))
        } catch (e: any) { toast.error(e.message) }
    }

    const finish = async () => {
        setBusy(true)
        setFinishing(true)
        try {
            setSession(await englishApi.finish(session.id))
            invalidateStreak()
        } catch (e) { toast.error(apiError(e)) } finally { setBusy(false); setFinishing(false) }
    }

    const fb = session.feedback
    const lastHint = [...session.messages].reverse().find((m) => m.role === "assistant")?.hint

    return (
        <div className="mx-auto max-w-3xl">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <Button variant="ghost" size="sm" onClick={onExit}><ArrowLeft /> Scenarios</Button>
                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                    <span>{session.scenario.title} <LevelBadge level={session.level} /></span>
                    <span className="tabular-nums">{session.turns}/{session.maxTurns} turns</span>
                    <label className="flex items-center gap-1"><input type="checkbox" checked={autoSpeak} onChange={(e) => setAutoSpeak(e.target.checked)} /> Voice</label>
                </div>
            </div>

            <div className="space-y-3 rounded-3xl border border-border/70 glass p-4 md:p-6">
                {session.messages.map((m, i) => (
                    <motion.div key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                        <div className={cn("max-w-[85%] rounded-2xl px-4 py-3", m.role === "user" ? "bg-primary text-primary-foreground" : "bg-accent")}>
                            <p className="flex items-start gap-2">
                                <span>{m.text}</span>
                                {m.role === "assistant" && (
                                    <button onClick={() => speak(m.text, { accent })} className="mt-0.5 shrink-0 opacity-60 hover:opacity-100" aria-label="Play"><Volume2 className="h-4 w-4" /></button>
                                )}
                            </p>
                            {m.correction && (
                                <div className="mt-2 rounded-xl bg-background/90 p-2.5 text-sm text-foreground">
                                    <p className="text-emerald-400">✓ {m.correction.corrected}</p>
                                    {m.correction.explanation && <p className="mt-1 text-xs text-muted-foreground">{m.correction.explanation}</p>}
                                </div>
                            )}
                        </div>
                    </motion.div>
                ))}
                {busy && !fb && <div className="flex justify-start"><div className="rounded-2xl bg-accent px-4 py-3"><Loader2 className="h-4 w-4 animate-spin" /></div></div>}
                <div ref={endRef} />
            </div>

            {fb ? (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-6 space-y-5 rounded-3xl border-gradient p-6">
                    <h2 className="text-xl font-semibold">Your feedback</h2>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <ScorePill label="Fluency" value={fb.scores.fluency} />
                        <ScorePill label="Grammar" value={fb.scores.grammar} />
                        <ScorePill label="Vocabulary" value={fb.scores.vocabulary} />
                        <ScorePill label="Task" value={fb.scores.task} />
                    </div>
                    {fb.summary && <p>{fb.summary}</p>}
                    {fb.strengths.length > 0 && (
                        <div><p className="mb-1 font-medium text-emerald-400">What went well</p><ul className="list-disc space-y-1 pl-5 text-sm">{fb.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul></div>
                    )}
                    {fb.improvements.length > 0 && (
                        <div className="space-y-2">
                            <p className="font-medium text-amber-300">Say it better</p>
                            {fb.improvements.map((imp, i) => (
                                <div key={i} className="rounded-2xl border border-border/70 bg-background/40 p-3 text-sm">
                                    <p className="text-red-300 line-through decoration-red-400/50">{imp.original}</p>
                                    <p className="flex items-center gap-1 text-emerald-300">{imp.better}<button onClick={() => speak(imp.better, { accent })} aria-label="Play"><Volume2 className="h-3.5 w-3.5" /></button></p>
                                    {imp.explanation && <p className="mt-1 text-xs text-muted-foreground">{imp.explanation}</p>}
                                </div>
                            ))}
                        </div>
                    )}
                    {fb.usefulPhrases.length > 0 && (
                        <div><p className="mb-1 font-medium">Useful phrases</p><div className="flex flex-wrap gap-2">{fb.usefulPhrases.map((p, i) => <button key={i} onClick={() => speak(p, { accent })} className="rounded-full border border-border/70 px-3 py-1 text-sm hover:border-primary">{p}</button>)}</div></div>
                    )}
                    <Button onClick={onExit}>Practise another scenario</Button>
                </motion.div>
            ) : (
                <div className="mt-4 space-y-3">
                    {lastHint && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Lightbulb className="h-4 w-4 text-amber-300" /> Try: “{lastHint}”</p>}
                    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); send(text) }}>
                        {canListen() && (listener ? (
                            <Button type="button" variant="destructive" size="lg" onClick={() => listener.stop()}><Square /> Stop</Button>
                        ) : (
                            <Button type="button" size="lg" onClick={record} disabled={busy || session.turns >= session.maxTurns}><Mic /> Speak</Button>
                        ))}
                        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={canListen() ? "…or type your answer" : "Type your answer"} disabled={busy || session.turns >= session.maxTurns} className="h-11" />
                        <Button type="submit" size="lg" variant="outline" disabled={busy || !text.trim()}><Send /></Button>
                    </form>
                    <div className="flex justify-end">
                        <Button variant="ghost" onClick={finish} disabled={busy || session.turns === 0}>
                            {finishing ? <><Loader2 className="animate-spin" /> Your coach is reviewing the conversation (up to a minute)…</> : <><Flag /> Finish & get feedback</>}
                        </Button>
                    </div>
                </div>
            )}
        </div>
    )
}

function Speaking() {
    const ready = useRequireAuth("/english/speaking")
    const params = useSearchParams()
    const [scenarios, setScenarios] = useState<Scenario[] | null>(null)
    const [level, setLevel] = useState("B1")
    const [accent, setAccent] = useState<Accent>("en-US")
    const [session, setSession] = useState<SpeakingSession | null>(null)
    const [starting, setStarting] = useState<string | null>(null)
    const [history, setHistory] = useState<Awaited<ReturnType<typeof englishApi.speakingHistory>>>([])

    useEffect(() => {
        if (!ready) return
        englishApi.scenarios().then(setScenarios).catch(() => setScenarios([]))
        englishApi.progress().then((p) => p.level && setLevel(p.level)).catch(() => {})
        englishApi.speakingHistory().then(setHistory).catch(() => {})
    }, [ready])

    const start = async (id: string) => {
        setStarting(id)
        try { setSession(await englishApi.startSpeaking(id, level)) } catch (e) { toast.error(apiError(e)) } finally { setStarting(null) }
    }

    if (!ready) return null
    const highlighted = params.get("scenario")

    return (
        <AppPage
            title={!session ? <>Speaking <span className="text-gradient">coach</span></> : undefined}
            subtitle={!session ? "Pick a work situation and talk. Press Speak, answer out loud, and the AI replies, corrects you, and gives feedback at the end." : undefined}
        >
            {session ? (
                <Conversation key={session.id} initial={session} accent={accent} onExit={() => { setSession(null); englishApi.speakingHistory().then(setHistory).catch(() => {}) }} />
            ) : !scenarios ? <Spinner /> : (
                <div className="space-y-8">
                    <div className="flex flex-wrap items-center gap-3">
                        <span className="text-sm text-muted-foreground">Level</span>
                        <LevelSelect value={level} onChange={setLevel} className="w-28" />
                        <Segmented value={accent} onChange={setAccent} options={[{ value: "en-US", label: "🇺🇸 US" }, { value: "en-GB", label: "🇬🇧 UK" }]} />
                        {!canListen() && <span className="text-sm text-amber-300">This browser cannot listen; you can type instead (Chrome or Edge recommended).</span>}
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {scenarios.map((s) => (
                            <motion.button
                                key={s.id}
                                whileHover={{ y: -3 }}
                                onClick={() => start(s.id)}
                                disabled={starting !== null}
                                className={cn("flex flex-col rounded-2xl border glass p-5 text-left transition hover:border-primary/60", highlighted === s.id ? "border-primary ring-2 ring-primary/40" : "border-border/70")}
                            >
                                <Mic className="h-6 w-6 text-fuchsia-300" />
                                <p className="mt-3 font-semibold">{s.title}</p>
                                <p className="mt-1 text-sm text-muted-foreground">{s.description}</p>
                                <p className="mt-2 text-xs text-muted-foreground">Goal: {s.goal}</p>
                                <span className="mt-auto pt-3 text-sm text-primary">{starting === s.id ? <Loader2 className="h-4 w-4 animate-spin" /> : "Start →"}</span>
                            </motion.button>
                        ))}
                    </div>
                    {history.length > 0 && (
                        <section>
                            <h2 className="mb-3 text-lg font-semibold">Recent conversations</h2>
                            <div className="space-y-2">
                                {history.slice(0, 8).map((h) => (
                                    <button key={h.id} onClick={() => englishApi.speaking(h.id).then(setSession).catch((e) => toast.error(apiError(e)))} className="flex w-full items-center justify-between rounded-2xl border border-border/70 glass px-4 py-3 text-left text-sm hover:border-primary/50">
                                        <span>{h.scenario.title} <LevelBadge level={h.level} className="ml-1" /></span>
                                        <span className="text-muted-foreground">
                                            {h.scores ? `F${h.scores.fluency} G${h.scores.grammar} V${h.scores.vocabulary} T${h.scores.task}` : h.finished ? "Finished" : `${h.turns} turns · continue`} · {new Date(h.createdAt).toLocaleDateString()}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </section>
                    )}
                    <p className="text-xs text-muted-foreground">Each reply and the final feedback use your daily AI conversation turns. Starting a conversation is free. <Link href="/english" className="underline">Back to the English hub</Link></p>
                </div>
            )}
        </AppPage>
    )
}

export default function Page() {
    return <Suspense fallback={null}><Speaking /></Suspense>
}
