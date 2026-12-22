"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import toast from "react-hot-toast"
import { ArrowLeft, ArrowRight, Globe, Lock, Pencil, Plus, Trash2, X, Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { AppPage, LevelBadge, Pill, Spinner, useRequireAuth } from "@/components/page-shell"
import { Field } from "@/components/form-bits"
import { SpeakButton } from "@/components/speak-button"
import { apiError, cardsApi, parseCardLines, type CardData, type CardInput, type DeckDetail } from "@/lib/study"
import { cn } from "@/lib/utils"

const LEVEL_STYLE: Record<string, string> = {
    new: "bg-muted text-muted-foreground",
    learning: "bg-amber-400/15 text-amber-300",
    reviewing: "bg-sky-400/15 text-sky-300",
    mastered: "bg-emerald-400/15 text-emerald-300",
}

const EMPTY: CardInput = { front: "", back: "", definition: null, phonetic: null, partOfSpeech: null, example: null, exampleTranslation: null }

function CardEditor({ initial, onSave, onCancel }: { initial: CardInput; onSave: (c: CardInput) => Promise<void>; onCancel: () => void }) {
    const [card, setCard] = useState<CardInput>(initial)
    const [busy, setBusy] = useState(false)
    const set = (k: keyof CardInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setCard({ ...card, [k]: e.target.value || null })
    return (
        <div className="space-y-3 rounded-2xl border border-primary/40 bg-primary/5 p-4">
            <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Front"><Input value={card.front ?? ""} onChange={set("front")} placeholder="Word or question" /></Field>
                <Field label="Back"><Input value={card.back ?? ""} onChange={set("back")} placeholder="Meaning or answer" /></Field>
                <Field label="Phonetic (optional)"><Input value={card.phonetic ?? ""} onChange={set("phonetic")} placeholder="/ˈwɜːrd/" /></Field>
                <Field label="Part of speech (optional)"><Input value={card.partOfSpeech ?? ""} onChange={set("partOfSpeech")} placeholder="noun" /></Field>
            </div>
            <Field label="Definition (optional)"><Input value={card.definition ?? ""} onChange={set("definition")} /></Field>
            <Field label="Example (optional)"><Textarea rows={2} value={card.example ?? ""} onChange={set("example")} /></Field>
            <div className="flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={onCancel}><X /> Cancel</Button>
                <Button size="sm" disabled={!card.front?.trim() || !card.back?.trim() || busy} onClick={async () => { setBusy(true); try { await onSave(card) } finally { setBusy(false) } }}>
                    <Check /> Save
                </Button>
            </div>
        </div>
    )
}

function CardRow({ card, owner, onEdit, onDelete }: { card: CardData; owner: boolean; onEdit: () => void; onDelete: () => void }) {
    return (
        <div className="group flex items-start gap-3 rounded-2xl border border-border/70 glass p-4">
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{card.front}</p>
                    {card.phonetic && <span className="font-mono text-xs text-muted-foreground">{card.phonetic}</span>}
                    {card.partOfSpeech && <Pill>{card.partOfSpeech}</Pill>}
                    <SpeakButton text={card.front} />
                </div>
                <p className="mt-0.5 whitespace-pre-line text-sm">{card.back}</p>
                {card.definition && <p className="mt-1 text-xs text-muted-foreground">{card.definition}</p>}
                {card.example && <p className="mt-1 text-xs italic text-muted-foreground">“{card.example}”</p>}
            </div>
            <div className="flex shrink-0 flex-col items-end gap-2">
                {card.review && <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", LEVEL_STYLE[card.review.level])}>{card.review.level}</span>}
                {owner && (
                    <div className="flex gap-1 opacity-60 transition group-hover:opacity-100">
                        <button onClick={onEdit} className="rounded-lg p-1.5 hover:bg-accent" aria-label="Edit card"><Pencil className="h-4 w-4" /></button>
                        <button onClick={onDelete} className="rounded-lg p-1.5 text-red-400 hover:bg-red-400/10" aria-label="Delete card"><Trash2 className="h-4 w-4" /></button>
                    </div>
                )}
            </div>
        </div>
    )
}

export default function DeckPage() {
    const { id } = useParams<{ id: string }>()
    const ready = useRequireAuth(`/flashcards/${id}`)
    const router = useRouter()
    const [deck, setDeck] = useState<DeckDetail | null>(null)
    const [missing, setMissing] = useState(false)
    const [editing, setEditing] = useState<string | null>(null)
    const [adding, setAdding] = useState(false)
    const [bulk, setBulk] = useState("")

    const load = useCallback(() => cardsApi.deck(id).then(setDeck).catch(() => setMissing(true)), [id])
    useEffect(() => { if (ready) load() }, [ready, load])

    if (!ready) return null
    if (missing) return <AppPage title="Deck not found"><Link href="/flashcards" className="text-primary underline">Back to flashcards</Link></AppPage>
    if (!deck) return <AppPage><Spinner /></AppPage>

    const run = async (fn: () => Promise<unknown>, ok?: string) => {
        try { await fn(); if (ok) toast.success(ok); await load() } catch (err) { toast.error(apiError(err)) }
    }
    const p = deck.progress
    const toReview = p.due + Math.min(p.fresh, 20)
    const bulkCards = parseCardLines(bulk)

    return (
        <AppPage
            width="max-w-4xl"
            title={<span className="flex flex-wrap items-center gap-3">{deck.title} <LevelBadge level={deck.level} /></span>}
            subtitle={deck.description ?? `${deck.cardCount} cards`}
            actions={
                <>
                    <Button variant="outline" asChild><Link href="/flashcards"><ArrowLeft /> All decks</Link></Button>
                    {p.studying > 0 ? (
                        toReview > 0 && <Button asChild><Link href={`/flashcards/review?deck=${deck.id}`}>Review {toReview} <ArrowRight /></Link></Button>
                    ) : (
                        <Button onClick={() => run(async () => { await cardsApi.study(deck.id); router.push(`/flashcards/review?deck=${deck.id}`) })}>Start learning <ArrowRight /></Button>
                    )}
                </>
            }
        >
            <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-border/70 glass p-4 text-sm">
                <span>{deck.cardCount} cards</span>
                {p.studying > 0 && <span className="text-muted-foreground">· {p.due} due · {p.fresh} new · {p.mastered} mastered</span>}
                <div className="ml-auto flex items-center gap-3">
                    {deck.isOwner && (
                        <label className="flex items-center gap-2">
                            {deck.visibility ? <Globe className="h-4 w-4 text-primary" /> : <Lock className="h-4 w-4 text-muted-foreground" />}
                            <span>{deck.visibility ? "Public" : "Private"}</span>
                            <Switch checked={deck.visibility} onCheckedChange={(v) => run(() => cardsApi.update(deck.id, { visibility: v }), v ? "Shared in the library" : "Now private")} />
                        </label>
                    )}
                    {p.studying > 0 && (
                        <Button variant="ghost" size="sm" onClick={() => { if (confirm("Stop studying this deck? Your progress on its cards will be removed.")) run(() => cardsApi.unstudy(deck.id), "Removed from your queue") }}>
                            Stop studying
                        </Button>
                    )}
                    {deck.isOwner && (
                        <Button variant="ghost" size="sm" className="text-red-400" onClick={() => { if (confirm("Delete this deck and all its cards?")) cardsApi.remove(deck.id).then(() => router.push("/flashcards")).catch((e) => toast.error(apiError(e))) }}>
                            <Trash2 /> Delete
                        </Button>
                    )}
                </div>
            </div>

            {deck.isOwner && (
                <div className="mb-4">
                    {adding ? (
                        <div className="space-y-3">
                            <CardEditor initial={EMPTY} onCancel={() => setAdding(false)} onSave={(c) => run(async () => { await cardsApi.addCards(deck.id, [c]); setAdding(false) }, "Card added")} />
                            <details className="rounded-2xl border border-border/70 p-4 text-sm">
                                <summary className="cursor-pointer font-medium">Add many at once</summary>
                                <Textarea className="mt-3" rows={5} value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={"front ; back\nfront ⇥ back"} />
                                <div className="mt-2 flex items-center justify-between">
                                    <span className="text-muted-foreground">{bulkCards.length} cards detected</span>
                                    <Button size="sm" disabled={!bulkCards.length} onClick={() => run(async () => { await cardsApi.addCards(deck.id, bulkCards); setBulk(""); setAdding(false) }, `${bulkCards.length} cards added`)}>Add {bulkCards.length}</Button>
                                </div>
                            </details>
                        </div>
                    ) : (
                        <Button variant="outline" onClick={() => setAdding(true)}><Plus /> Add cards</Button>
                    )}
                </div>
            )}

            <div className="space-y-2">
                {deck.cards.length === 0 && <p className="text-muted-foreground">No cards yet.</p>}
                {deck.cards.map((card) => editing === card.id ? (
                    <CardEditor
                        key={card.id}
                        initial={card}
                        onCancel={() => setEditing(null)}
                        onSave={(c) => run(async () => { await cardsApi.updateCard(card.id, c); setEditing(null) }, "Saved")}
                    />
                ) : (
                    <CardRow
                        key={card.id}
                        card={card}
                        owner={deck.isOwner}
                        onEdit={() => setEditing(card.id)}
                        onDelete={() => { if (confirm(`Delete "${card.front}"?`)) run(() => cardsApi.deleteCard(card.id), "Deleted") }}
                    />
                ))}
            </div>
        </AppPage>
    )
}
