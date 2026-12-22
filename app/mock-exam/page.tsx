"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import toast from "react-hot-toast"
import { ArrowRight, Check, Loader2, Shuffle, Target } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { AppPage, Spinner, useRequireAuth } from "@/components/page-shell"
import { Field } from "@/components/form-bits"
import axiosInstance from "@/lib/axios"
import { apiError, mockApi, type BlueprintTopic } from "@/lib/study"
import { cn } from "@/lib/utils"

type ExamItem = { id: string; title: string; questionsCount: number; creator?: { username: string } }

export default function MockExamPage() {
    const ready = useRequireAuth("/mock-exam")
    const router = useRouter()
    const [mine, setMine] = useState<ExamItem[] | null>(null)
    const [search, setSearch] = useState("")
    const [found, setFound] = useState<ExamItem[]>([])
    const [chosen, setChosen] = useState<Map<string, ExamItem>>(new Map())
    const [topics, setTopics] = useState<BlueprintTopic[] | null>(null)
    const [counts, setCounts] = useState<Record<string, number>>({})
    const [title, setTitle] = useState("")
    const [timer, setTimer] = useState<number | "">("")
    const [shuffle, setShuffle] = useState(true)
    const [busy, setBusy] = useState(false)

    useEffect(() => {
        if (ready) axiosInstance.get("/api/exam/dashboard", { params: { limit: 50 } }).then((r) => setMine(r.data.data ?? [])).catch(() => setMine([]))
    }, [ready])
    useEffect(() => {
        if (!search.trim()) { setFound([]); return }
        const t = setTimeout(() => axiosInstance.get("/api/exam/explore", { params: { search, limit: 10 } }).then((r) => setFound(r.data.data ?? [])).catch(() => {}), 300)
        return () => clearTimeout(t)
    }, [search])

    // Load topics whenever the chosen exams change.
    useEffect(() => {
        const ids = [...chosen.keys()]
        if (!ids.length) { setTopics(null); return }
        mockApi.topics(ids).then((r) => {
            setTopics(r.topics)
            setCounts((prev) => Object.fromEntries(r.topics.map((t) => [t.topic, Math.min(prev[t.topic] ?? Math.min(3, t.available), t.available)])))
        }).catch((e) => toast.error(apiError(e)))
    }, [chosen])

    const toggle = (e: ExamItem) => {
        const next = new Map(chosen)
        if (next.has(e.id)) next.delete(e.id)
        else if (next.size < 20) next.set(e.id, e)
        setChosen(next)
    }
    const total = useMemo(() => Object.values(counts).reduce((a, b) => a + (b || 0), 0), [counts])

    const weakFirst = () => {
        if (!topics) return
        // More questions from topics you answer worst (unknown accuracy counts as weak).
        setCounts(Object.fromEntries(topics.map((t) => {
            const acc = t.accuracy ?? 40
            const want = acc < 50 ? 5 : acc < 80 ? 3 : 1
            return [t.topic, Math.min(want, t.available)]
        })))
    }

    const create = async () => {
        setBusy(true)
        try {
            const blueprint = Object.entries(counts).filter(([, c]) => c > 0).map(([topic, count]) => ({ topic, count }))
            const res = await mockApi.create({ title: title || undefined, examIds: [...chosen.keys()], blueprint, timerMinutes: timer ? Number(timer) : undefined, shuffle })
            if (res.shortfall.length) toast(`Some topics had fewer questions than asked: ${res.shortfall.map((s) => `${s.topic} ${s.available}/${s.requested}`).join(", ")}`)
            toast.success(`Mock exam created with ${res.questions} questions`)
            router.push(`/exam/${res.examId}`)
        } catch (e) { toast.error(apiError(e)) } finally { setBusy(false) }
    }

    if (!ready) return null
    const examRow = (e: ExamItem) => (
        <button key={e.id} onClick={() => toggle(e)} className={cn("flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left text-sm transition", chosen.has(e.id) ? "border-primary bg-primary/10" : "border-border/70 hover:border-primary/50")}>
            <span className="truncate">{e.title}</span>
            <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">{e.questionsCount} q{chosen.has(e.id) && <Check className="h-4 w-4 text-primary" />}</span>
        </button>
    )

    return (
        <AppPage
            width="max-w-5xl"
            title={<>Mock exam <span className="text-gradient">builder</span></>}
            subtitle="Pick exams you have, set how many questions per topic (your blueprint), and get a fresh exam drawn at random."
        >
            <div className="grid gap-6 lg:grid-cols-2">
                <section className="space-y-3 rounded-3xl border border-border/70 glass p-5">
                    <h2 className="font-semibold">1. Source exams ({chosen.size})</h2>
                    <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search public exams to add…" />
                    {found.length > 0 && <div className="space-y-1.5">{found.map(examRow)}</div>}
                    <p className="pt-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">My exams</p>
                    {!mine ? <Spinner className="h-24" /> : mine.length === 0 ? <p className="text-sm text-muted-foreground">You have no exams yet. Search public ones above.</p> : (
                        <div className="max-h-[420px] space-y-1.5 overflow-y-auto pr-1">{mine.map(examRow)}</div>
                    )}
                </section>

                <section className="space-y-4 rounded-3xl border border-border/70 glass p-5">
                    <div className="flex items-center justify-between">
                        <h2 className="font-semibold">2. Blueprint</h2>
                        {topics && topics.length > 0 && <Button size="sm" variant="outline" onClick={weakFirst}><Target /> Focus weak topics</Button>}
                    </div>
                    {!topics ? <p className="text-sm text-muted-foreground">Choose at least one exam to see its topics.</p> : topics.length === 0 ? <p className="text-sm text-muted-foreground">No questions found.</p> : (
                        <div className="space-y-2">
                            {topics.map((t) => (
                                <div key={t.topic} className="flex items-center gap-3 rounded-xl border border-border/70 px-3 py-2">
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm font-medium">{t.topic}</p>
                                        <p className="text-xs text-muted-foreground">{t.available} available{t.accuracy !== null ? ` · your accuracy ${t.accuracy}%` : ""}</p>
                                    </div>
                                    <Input type="number" min={0} max={t.available} value={counts[t.topic] ?? 0} onChange={(e) => setCounts({ ...counts, [t.topic]: Math.max(0, Math.min(t.available, Number(e.target.value) || 0)) })} className="w-20" />
                                </div>
                            ))}
                        </div>
                    )}
                    <div className="grid grid-cols-2 gap-3 border-t border-border/60 pt-4">
                        <Field label="Title (optional)"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Midterm mock #1" /></Field>
                        <Field label="Timer (minutes)" hint="Default: 1 min per question"><Input type="number" min={1} max={600} value={timer} onChange={(e) => setTimer(e.target.value ? Number(e.target.value) : "")} /></Field>
                    </div>
                    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={shuffle} onChange={(e) => setShuffle(e.target.checked)} /> <Shuffle className="h-4 w-4" /> Mix topics (otherwise grouped by topic)</label>
                    <Button className="w-full" size="lg" disabled={busy || total === 0} onClick={create}>
                        {busy ? <Loader2 className="animate-spin" /> : <>Create mock exam ({total} questions) <ArrowRight /></>}
                    </Button>
                    <p className="text-xs text-muted-foreground">The mock exam is private to you and uses no AI.</p>
                </section>
            </div>
        </AppPage>
    )
}
