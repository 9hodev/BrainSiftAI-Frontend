"use client"

import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import toast from "react-hot-toast"
import { BookmarkPlus, Check, Loader2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { SpeakButton } from "@/components/speak-button"
import { apiError, cardsApi, englishApi, type WordEntry } from "@/lib/study"
import { cn } from "@/lib/utils"

type Selected = { word: string; context: string; x: number; y: number }

/** Splits a paragraph into clickable words; punctuation and spaces stay as text. */
export function InteractiveText({ text, onWord, highlight, className }: {
    text: string
    onWord: (word: string, context: string, rect: DOMRect) => void
    /** Character range [start, end) to highlight (e.g. the sentence being read). */
    highlight?: [number, number] | null
    className?: string
}) {
    const parts = text.split(/([A-Za-z][A-Za-z'’-]*)/)
    let offset = 0
    return (
        <span className={className}>
            {parts.map((part, i) => {
                const start = offset
                offset += part.length
                const lit = highlight && start < highlight[1] && start + part.length > highlight[0]
                if (i % 2 === 1) {
                    return (
                        <span
                            key={i}
                            role="button"
                            tabIndex={0}
                            onClick={(e) => {
                                const sentence = text.slice(Math.max(0, text.lastIndexOf(".", start) + 1), text.indexOf(".", start) + 1 || undefined).trim()
                                onWord(part.replace(/’/g, "'"), sentence, (e.currentTarget as HTMLElement).getBoundingClientRect())
                            }}
                            className={cn("cursor-pointer rounded px-[1px] transition hover:bg-primary/20 hover:text-primary", lit && "bg-amber-300/25")}
                        >
                            {part}
                        </span>
                    )
                }
                return <span key={i} className={cn(lit && "bg-amber-300/25")}>{part}</span>
            })}
        </span>
    )
}

/** Popup with the meaning of a tapped word and a button to save it as a flashcard. */
export function useWordPopup() {
    const [selected, setSelected] = useState<Selected | null>(null)
    const open = (word: string, context: string, rect: DOMRect) =>
        setSelected({ word, context, x: rect.left + rect.width / 2, y: Math.min(rect.bottom, window.innerHeight - 280) })
    const popup = <WordPopup selected={selected} onClose={() => setSelected(null)} />
    return { open, popup }
}

function WordPopup({ selected, onClose }: { selected: Selected | null; onClose: () => void }) {
    const [entry, setEntry] = useState<WordEntry | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [saved, setSaved] = useState(false)
    const [saving, setSaving] = useState(false)
    const ref = useRef<HTMLDivElement>(null)

    useEffect(() => {
        if (!selected) return
        setEntry(null); setError(null); setSaved(false)
        let cancelled = false
        englishApi.lookup(selected.word, selected.context)
            .then((r) => { if (!cancelled) setEntry(r.entry) })
            .catch((e) => { if (!cancelled) setError(apiError(e, "No entry found")) })
        return () => { cancelled = true }
    }, [selected])

    useEffect(() => {
        if (!selected) return
        const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose() }
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose() }
        const onScroll = () => onClose()
        setTimeout(() => document.addEventListener("mousedown", onDown), 0)
        document.addEventListener("keydown", onKey)
        window.addEventListener("scroll", onScroll, { passive: true })
        return () => {
            document.removeEventListener("mousedown", onDown)
            document.removeEventListener("keydown", onKey)
            window.removeEventListener("scroll", onScroll)
        }
    }, [selected, onClose])

    const save = async () => {
        if (!selected) return
        setSaving(true)
        try {
            const res = await cardsApi.saveWord(selected.word, selected.context)
            setSaved(true)
            toast.success(res.alreadySaved ? "Already in My words" : `Saved "${res.entry.word}" to My words`)
        } catch (e) {
            toast.error(apiError(e))
        } finally {
            setSaving(false)
        }
    }

    const left = selected ? Math.min(Math.max(selected.x - 160, 12), (typeof window !== "undefined" ? window.innerWidth : 800) - 332) : 0

    return (
        <AnimatePresence>
            {selected && (
                <motion.div
                    ref={ref}
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    style={{ position: "fixed", top: selected.y + 8, left, width: 320 }}
                    className="z-50 rounded-2xl border border-border/80 bg-popover p-4 shadow-2xl"
                >
                    <div className="flex items-start justify-between gap-2">
                        <div>
                            <p className="flex items-center gap-1 text-lg font-bold">{entry?.word ?? selected.word}<SpeakButton text={entry?.word ?? selected.word} /></p>
                            {entry && <p className="font-mono text-xs text-muted-foreground">{[entry.phonetic, entry.partOfSpeech, entry.level].filter(Boolean).join(" · ")}</p>}
                        </div>
                        <button onClick={onClose} className="rounded p-1 text-muted-foreground hover:bg-accent" aria-label="Close"><X className="h-4 w-4" /></button>
                    </div>
                    {!entry && !error && <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Looking up…</p>}
                    {error && <p className="mt-3 text-sm text-muted-foreground">{error}</p>}
                    {entry && (
                        <div className="mt-2 space-y-1.5 text-sm">
                            {entry.meaning && <p className="text-base font-medium">{entry.meaning}</p>}
                            {entry.definition && <p className="text-muted-foreground">{entry.definition}</p>}
                            {entry.example && <p className="italic">“{entry.example}”</p>}
                            {entry.exampleTranslation && <p className="text-xs text-muted-foreground">{entry.exampleTranslation}</p>}
                        </div>
                    )}
                    <Button size="sm" className="mt-3 w-full" variant={saved ? "outline" : "default"} disabled={saving || saved || (!entry && !error)} onClick={save}>
                        {saved ? <><Check /> Saved</> : saving ? <Loader2 className="animate-spin" /> : <><BookmarkPlus /> Save to flashcards</>}
                    </Button>
                </motion.div>
            )}
        </AnimatePresence>
    )
}
