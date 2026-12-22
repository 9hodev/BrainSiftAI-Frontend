"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import toast from "react-hot-toast"
import { motion } from "framer-motion"
import { ArrowRight, BookMarked, CalendarClock, Library, Loader2, Plus, Sparkles, Trophy, Layers } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { AppPage, LevelBadge, Pill, Spinner, useRequireAuth } from "@/components/page-shell"
import { Field, LevelSelect, Segmented } from "@/components/form-bits"
import { Reveal } from "@/components/motion"
import { apiError, cardsApi, parseCardLines, type DeckProgress, type DeckSummary } from "@/lib/study"
import { cn } from "@/lib/utils"

function DeckCard({ deck, onStudy }: { deck: DeckSummary; onStudy?: () => void }) {
    const p = deck.progress
    const masteredPct = deck.cardCount ? Math.round((p.mastered / deck.cardCount) * 100) : 0
    return (
        <motion.div whileHover={{ y: -3 }} className="flex flex-col rounded-2xl border border-border/70 glass p-5">
            <div className="flex items-start justify-between gap-2">
                <Link href={`/flashcards/${deck.id}`} className="font-semibold leading-snug hover:text-primary">{deck.title}</Link>
                <LevelBadge level={deck.level} />
            </div>
            {deck.description && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{deck.description}</p>}
            <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                <Pill>{deck.cardCount} cards</Pill>
                {deck.source === "starter" && <Pill className="bg-primary/15 text-primary">Starter</Pill>}
                {deck.source.startsWith("ai") && <Pill>AI</Pill>}
                {deck.visibility && deck.isOwner && <Pill>Public</Pill>}
            </div>
            {p.studying > 0 && (
                <div className="mt-4">
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-emerald-400" style={{ width: `${masteredPct}%` }} /></div>
                    <p className="mt-1.5 text-xs text-muted-foreground">{p.due} due · {p.fresh} new · {p.mastered} mastered</p>
                </div>
            )}
            <div className="mt-auto flex gap-2 pt-4">
                {p.studying > 0 ? (
                    <Button size="sm" className="flex-1" disabled={p.due + p.fresh === 0} asChild={p.due + p.fresh > 0}>
                        {p.due + p.fresh > 0 ? <Link href={`/flashcards/review?deck=${deck.id}`}>Review {p.due + Math.min(p.fresh, 20)}</Link> : <span>All caught up</span>}
                    </Button>
                ) : onStudy ? (
                    <Button size="sm" className="flex-1" onClick={onStudy}>Start learning</Button>
                ) : null}
                <Button size="sm" variant="outline" asChild><Link href={`/flashcards/${deck.id}`}>Open</Link></Button>
            </div>
        </motion.div>
    )
}

type CreateMode = "ai-topic" | "ai-text" | "paste" | "mistakes"

function CreateDeckDialog({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (v: boolean) => void; onCreated: (id: string) => void }) {
    const [mode, setMode] = useState<CreateMode>("ai-topic")
    const [topic, setTopic] = useState("")
    const [level, setLevel] = useState("B1")
    const [count, setCount] = useState(15)
    const [text, setText] = useState("")
    const [purpose, setPurpose] = useState<"english" | "concepts">("english")
    const [title, setTitle] = useState("")
    const [paste, setPaste] = useState("")
    const [busy, setBusy] = useState(false)
    const parsed = parseCardLines(paste)

    const submit = async () => {
        setBusy(true)
        try {
            let deck
            if (mode === "ai-topic") deck = await cardsApi.generate({ mode: "topic", topic, level, count })
            else if (mode === "ai-text") deck = await cardsApi.generate({ mode: "text", text, count, purpose, level, title: title || undefined })
            else if (mode === "paste") deck = await cardsApi.create({ title: title || "My deck", level: null, cards: parsed })
            else deck = await cardsApi.fromMistakes()
            toast.success(`Deck ready: ${deck.title} (${deck.cardCount} cards)`)
            onCreated(deck.id)
        } catch (err) {
            toast.error(apiError(err))
        } finally {
            setBusy(false)
        }
    }

    const canSubmit = mode === "ai-topic" ? topic.trim().length > 1 : mode === "ai-text" ? text.trim().length >= 50 : mode === "paste" ? parsed.length > 0 : true

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
                <DialogHeader>
                    <DialogTitle>New flashcard deck</DialogTitle>
                    <DialogDescription>New decks go straight into your review queue.</DialogDescription>
                </DialogHeader>
                <Segmented value={mode} onChange={setMode} options={[
                    { value: "ai-topic", label: "AI: topic" },
                    { value: "ai-text", label: "AI: from text" },
                    { value: "paste", label: "Paste / import" },
                    { value: "mistakes", label: "From mistakes" },
                ]} />
                <div className="space-y-4">
                    {mode === "ai-topic" && (
                        <>
                            <Field label="Topic" hint="e.g. job interviews, hotel check-in, software engineering, negotiation">
                                <Input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Business meetings" maxLength={200} />
                            </Field>
                            <div className="grid grid-cols-2 gap-3">
                                <Field label="Level"><LevelSelect value={level} onChange={setLevel} /></Field>
                                <Field label="Cards"><Input type="number" min={5} max={30} value={count} onChange={(e) => setCount(Number(e.target.value))} /></Field>
                            </div>
                        </>
                    )}
                    {mode === "ai-text" && (
                        <>
                            <Segmented value={purpose} onChange={setPurpose} options={[
                                { value: "english", label: "English vocabulary" },
                                { value: "concepts", label: "Key terms (any subject)" },
                            ]} />
                            <Field label="Text" hint={purpose === "english" ? "An English article, email or notes. The AI picks the most useful words." : "Your study notes, in any language. The AI makes term/answer cards."}>
                                <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={7} maxLength={30000} placeholder="Paste text here…" />
                            </Field>
                            <div className="grid grid-cols-2 gap-3">
                                <Field label="Title (optional)"><Input value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
                                <Field label="Cards"><Input type="number" min={5} max={30} value={count} onChange={(e) => setCount(Number(e.target.value))} /></Field>
                            </div>
                        </>
                    )}
                    {mode === "paste" && (
                        <>
                            <Field label="Title"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="My deck" /></Field>
                            <Field label="Cards, one per line" hint="front ⇥ back, or front ; back, or front - back. Works with Excel/Sheets copy-paste and Anki/Quizlet exports.">
                                <Textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={8} placeholder={"agenda\tวาระการประชุม\ndeadline ; กำหนดส่ง"} />
                            </Field>
                            <p className="text-sm text-muted-foreground">{parsed.length} card{parsed.length === 1 ? "" : "s"} detected · no AI needed</p>
                        </>
                    )}
                    {mode === "mistakes" && (
                        <p className="rounded-xl border border-border/70 bg-background/40 p-4 text-sm text-muted-foreground">
                            Turns every question in your mistake notebook into a card: the question on the front, the right answer and explanation on the back. Running it again adds new mistakes to the same deck. No AI needed.
                        </p>
                    )}
                    {mode.startsWith("ai") && <p className="text-xs text-muted-foreground">Uses 1 of your daily AI flashcard decks.</p>}
                    <Button className="w-full" onClick={submit} disabled={!canSubmit || busy}>
                        {busy ? <><Loader2 className="animate-spin" /> {mode.startsWith("ai") ? "The AI is writing your cards (up to a minute)…" : "Creating…"}</> : <>Create deck <Sparkles /></>}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    )
}

export default function FlashcardsPage() {
    const ready = useRequireAuth("/flashcards")
    const router = useRouter()
    const [mine, setMine] = useState<{ totals: DeckProgress; decks: DeckSummary[] } | null>(null)
    const [library, setLibrary] = useState<DeckSummary[] | null>(null)
    const [tab, setTab] = useState<"mine" | "library">("mine")
    const [level, setLevel] = useState("")
    const [search, setSearch] = useState("")
    const [creating, setCreating] = useState(false)

    const loadMine = useCallback(() => cardsApi.myDecks().then(setMine).catch(() => setMine({ totals: { due: 0, fresh: 0, studying: 0, mastered: 0 }, decks: [] })), [])
    const loadLibrary = useCallback(() => cardsApi.library({ level: level || undefined, search: search || undefined }).then(setLibrary).catch(() => setLibrary([])), [level, search])

    useEffect(() => { if (ready) loadMine() }, [ready, loadMine])
    useEffect(() => {
        if (!ready) return
        const t = setTimeout(loadLibrary, 250)
        return () => clearTimeout(t)
    }, [ready, loadLibrary])

    const study = async (deck: DeckSummary) => {
        try {
            const res = await cardsApi.study(deck.id)
            toast.success(`${res.added} cards added to your queue`)
            router.push(`/flashcards/review?deck=${deck.id}`)
        } catch (err) {
            toast.error(apiError(err))
        }
    }

    if (!ready) return null
    const totals = mine?.totals
    const toReview = totals ? totals.due + Math.min(totals.fresh, 20) : 0

    return (
        <AppPage
            title={<>Flash<span className="text-gradient">cards</span></>}
            subtitle="Spaced repetition for words and facts. A few minutes a day beats hours of cramming."
            actions={<Button onClick={() => setCreating(true)}><Plus /> New deck</Button>}
        >
            <div className="mb-8 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
                <Reveal className="relative overflow-hidden rounded-3xl border-gradient p-7">
                    <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-primary/30 blur-3xl" />
                    <Layers className="mb-3 h-8 w-8 text-primary" />
                    {!totals ? <Loader2 className="h-6 w-6 animate-spin" /> : toReview > 0 ? (
                        <>
                            <h2 className="text-2xl font-semibold">{totals.due} due · {Math.min(totals.fresh, 20)} new</h2>
                            <p className="mt-1 text-muted-foreground">Flip, listen, type or say each card, then rate how well you knew it.</p>
                            <Button size="lg" className="mt-5" asChild><Link href="/flashcards/review">Review all <ArrowRight /></Link></Button>
                        </>
                    ) : totals.studying === 0 ? (
                        <>
                            <h2 className="text-2xl font-semibold">Start with a starter deck</h2>
                            <p className="mt-1 text-muted-foreground">Pick a deck from the library below, or make your own with AI in seconds.</p>
                            <Button size="lg" className="mt-5" onClick={() => setTab("library")}>Browse library <Library /></Button>
                        </>
                    ) : (
                        <>
                            <h2 className="text-2xl font-semibold">All caught up 🎉</h2>
                            <p className="mt-1 text-muted-foreground">Come back later, or add new words while you read in the English hub.</p>
                        </>
                    )}
                </Reveal>
                <div className="grid grid-cols-3 gap-3">
                    {[
                        { icon: CalendarClock, label: "Due", value: totals?.due ?? "–" },
                        { icon: BookMarked, label: "Learning", value: totals?.studying ?? "–" },
                        { icon: Trophy, label: "Mastered", value: totals?.mastered ?? "–" },
                    ].map((s) => (
                        <div key={s.label} className="rounded-2xl border border-border/70 glass p-4">
                            <s.icon className="h-4 w-4 text-primary" />
                            <p className="mt-3 text-2xl font-bold tabular-nums">{s.value}</p>
                            <p className="text-xs text-muted-foreground">{s.label}</p>
                        </div>
                    ))}
                </div>
            </div>

            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <Segmented value={tab} onChange={setTab} options={[{ value: "mine", label: "My decks" }, { value: "library", label: "Library" }]} />
                {tab === "library" && (
                    <div className="flex gap-2">
                        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search decks" className="w-48" />
                        <LevelSelect value={level} onChange={setLevel} includeAll className="w-32" />
                    </div>
                )}
            </div>

            {tab === "mine" ? (
                !mine ? <Spinner /> : mine.decks.length === 0 ? (
                    <div className="rounded-3xl border border-dashed border-border p-10 text-center text-muted-foreground">
                        No decks yet. <button className="text-primary underline" onClick={() => setTab("library")}>Browse the library</button> or <button className="text-primary underline" onClick={() => setCreating(true)}>create one</button>.
                    </div>
                ) : (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {mine.decks.map((d) => <DeckCard key={d.id} deck={d} />)}
                    </div>
                )
            ) : !library ? <Spinner /> : library.length === 0 ? (
                <p className="text-muted-foreground">No decks match.</p>
            ) : (
                <div className={cn("grid gap-4 sm:grid-cols-2 lg:grid-cols-3")}>
                    {library.map((d) => {
                        const mineDeck = mine?.decks.find((m) => m.id === d.id)
                        return <DeckCard key={d.id} deck={mineDeck ?? d} onStudy={() => study(d)} />
                    })}
                </div>
            )}

            <CreateDeckDialog open={creating} onOpenChange={setCreating} onCreated={(id) => { setCreating(false); router.push(`/flashcards/${id}`) }} />
        </AppPage>
    )
}
