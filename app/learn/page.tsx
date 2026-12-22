"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AnimatePresence, motion } from "framer-motion"
import { ArrowRight, BookMarked, Brain, CalendarClock, ChevronDown, Flame, GraduationCap, Loader2, PartyPopper, Target, Trophy } from "lucide-react"
import NavbarWrapper from "@/components/navbar-wrapper"
import Footer from "@/components/footer"
import { Button } from "@/components/ui/button"
import { Reveal } from "@/components/motion"
import { ExplanationBox, OptionTiles } from "@/components/answer-feedback"
import { useAuth } from "@/components/auth-context"
import { learnApi, relativeTime, type CheckResult, type LearningOverview, type Mistake, type ReviewItem } from "@/lib/learn"
import { cn } from "@/lib/utils"
import { apiError, cardsApi } from "@/lib/study"

const LEVELS = [
  { key: "learning", label: "Learning", color: "bg-amber-400" },
  { key: "reviewing", label: "Reviewing", color: "bg-brand-indigo" },
  { key: "mastered", label: "Mastered", color: "bg-emerald-400" },
] as const

function StatTile({ icon: Icon, label, value, hint }: { icon: any; label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-2xl border border-border/70 glass p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{label}</p>
        <span className="rounded-lg bg-accent p-2 text-accent-foreground"><Icon className="h-4 w-4" /></span>
      </div>
      <p className="mt-2 text-3xl font-bold tracking-tight">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

/** One review session: due questions one by one with instant feedback. */
function ReviewSession({ items, onDone }: { items: ReviewItem[]; onDone: (stats: { correct: number; total: number }) => void }) {
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<number | undefined>()
  const [result, setResult] = useState<CheckResult | null>(null)
  const [checking, setChecking] = useState(false)
  const [correct, setCorrect] = useState(0)
  const item = items[index]

  const pick = async (i: number) => {
    if (result || checking) return
    setSelected(i)
    setChecking(true)
    try {
      const res = await learnApi.check(item.questionId, i)
      setResult(res)
      if (res.isCorrect) setCorrect((c) => c + 1)
    } finally {
      setChecking(false)
    }
  }

  const next = useCallback(() => {
    if (index + 1 >= items.length) {
      onDone({ correct, total: items.length })
      return
    }
    setIndex((n) => n + 1)
    setSelected(undefined)
    setResult(null)
  }, [index, items.length, correct, onDone])

  // Keyboard: A–H / 1–8 to answer, Enter to continue.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase()
      if (result && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); next(); return }
      let n = -1
      if (/^[1-8]$/.test(key)) n = Number(key) - 1
      else if (/^[a-h]$/.test(key)) n = key.charCodeAt(0) - 97
      if (n >= 0 && n < item.options.length) pick(n)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  return (
    <div className="rounded-3xl border-gradient p-1">
      <div className="rounded-[1.35rem] bg-card/80 p-6 md:p-8">
        <div className="mb-4 flex items-center justify-between text-sm text-muted-foreground">
          <span className="flex items-center gap-2">
            {item.topic && <span className="rounded-full bg-accent px-2 py-0.5 text-xs text-accent-foreground">{item.topic}</span>}
            <Link href={`/exam-preview/${item.exam.id}`} className="truncate hover:text-foreground">{item.exam.title}</Link>
          </span>
          <span className="tabular-nums">{index + 1} / {items.length}</span>
        </div>
        <div className="mb-6 h-1.5 overflow-hidden rounded-full bg-muted">
          <motion.div className="h-full bg-brand-gradient" animate={{ width: `${((index + (result ? 1 : 0)) / items.length) * 100}%` }} />
        </div>

        <AnimatePresence mode="wait">
          <motion.div key={item.questionId} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}>
            <h2 className="mb-6 text-xl font-semibold leading-snug md:text-2xl">{item.questionText}</h2>
            <OptionTiles options={item.options} selected={selected} correctAnswer={result?.correctAnswer} disabled={!!result || checking} onSelect={pick} />
            {result && (
              <ExplanationBox
                isCorrect={result.isCorrect}
                explanation={result.explanation}
                footer={<>Next review {relativeTime(result.nextReviewAt)}{item.lapses > 0 && !result.isCorrect ? ` · missed ${item.lapses + 1}×` : ""}</>}
              />
            )}
          </motion.div>
        </AnimatePresence>

        <div className="mt-6 flex items-center justify-between">
          <p className="hidden text-xs text-muted-foreground md:block">Keys: A–D to answer, Enter to continue</p>
          <Button onClick={next} disabled={!result} className="ml-auto">
            {index + 1 >= items.length ? "Finish" : "Next"} <ArrowRight />
          </Button>
        </div>
      </div>
    </div>
  )
}

function MistakeRow({ m }: { m: Mistake }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="rounded-2xl border border-border/70 glass">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left">
        <div className="min-w-0">
          <p className="truncate font-medium">{m.questionText}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{m.exam.title}{m.topic ? ` · ${m.topic}` : ""} · missed {m.lapses}×</p>
        </div>
        <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform", open && "rotate-180")} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="space-y-2 px-5 pb-5">
              {m.options.map((o, i) => (
                <p key={i} className={cn("rounded-xl px-3 py-2 text-sm", i === m.correctAnswer ? "bg-emerald-400/10 text-emerald-400" : "text-muted-foreground")}>
                  {String.fromCharCode(65 + i)}. {o}
                </p>
              ))}
              {m.explanation && <p className="pt-1 text-sm text-muted-foreground">💡 {m.explanation}</p>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default function StudyHub() {
  const { isAuthenticated, isLoading } = useAuth()
  const router = useRouter()
  const [overview, setOverview] = useState<LearningOverview | null>(null)
  const [queue, setQueue] = useState<ReviewItem[] | null>(null)
  const [nextDueAt, setNextDueAt] = useState<string | null>(null)
  const [mistakes, setMistakes] = useState<Mistake[]>([])
  const [session, setSession] = useState<ReviewItem[] | null>(null)
  const [finished, setFinished] = useState<{ correct: number; total: number } | null>(null)

  const load = useCallback(async () => {
    const [o, q, m] = await Promise.all([learnApi.overview(), learnApi.review(20), learnApi.mistakes()])
    setOverview(o)
    setQueue(q.items)
    setNextDueAt(q.nextDueAt)
    setMistakes(m)
  }, [])

  useEffect(() => {
    if (!isLoading && !isAuthenticated) router.push(`/login?redirect=${encodeURIComponent("/learn")}`)
    if (isAuthenticated) load().catch(() => {})
  }, [isAuthenticated, isLoading, router, load])

  if (isLoading || !isAuthenticated) return null

  const studied = overview?.questionsStudied ?? 0
  const levelTotal = overview ? LEVELS.reduce((sum, l) => sum + overview.levels[l.key], 0) : 0

  return (
    <div className="flex min-h-screen flex-col">
      <NavbarWrapper />
      <main className="flex-1 px-4 pb-10 pt-28">
        <div className="mx-auto max-w-6xl">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
            <h1 className="text-3xl font-bold tracking-tight md:text-4xl">Study <span className="text-gradient">hub</span></h1>
            <p className="mt-2 text-muted-foreground">Spaced repetition brings back each question right before you would forget it.</p>
          </motion.div>

          {!overview ? (
            <div className="grid h-64 place-items-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
          ) : session ? (
            <div className="mx-auto max-w-3xl">
              <ReviewSession
                items={session}
                onDone={(stats) => { setSession(null); setFinished(stats); load().catch(() => {}) }}
              />
              <button onClick={() => { setSession(null); load().catch(() => {}) }} className="mx-auto mt-4 block text-sm text-muted-foreground hover:text-foreground">
                End session
              </button>
            </div>
          ) : (
            <div className="space-y-8">
              {finished && (
                <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="flex items-center gap-4 rounded-2xl border border-emerald-400/40 bg-emerald-400/5 p-5">
                  <PartyPopper className="h-8 w-8 text-emerald-400" />
                  <div>
                    <p className="font-semibold">Session complete: {finished.correct}/{finished.total} correct</p>
                    <p className="text-sm text-muted-foreground">Missed questions will come back in 10 minutes; the rest are scheduled further out.</p>
                  </div>
                </motion.div>
              )}

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatTile icon={CalendarClock} label="Due now" value={overview.dueNow} hint={overview.dueNow ? "Ready to review" : `Next ${relativeTime(nextDueAt)}`} />
                <StatTile icon={Target} label="Accuracy" value={`${overview.accuracy}%`} hint={`${overview.attempts} answers`} />
                <StatTile icon={Trophy} label="Mastered" value={overview.levels.mastered} hint="Remembered for 3+ weeks" />
                <StatTile icon={Brain} label="Questions studied" value={studied} />
              </div>

              <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
                <Reveal className="relative overflow-hidden rounded-3xl border-gradient p-8">
                  <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-primary/30 blur-3xl" />
                  <Flame className="mb-4 h-9 w-9 text-amber-300" />
                  {queue && queue.length > 0 ? (
                    <>
                      <h2 className="text-2xl font-semibold">{overview.dueNow} question{overview.dueNow === 1 ? "" : "s"} to review</h2>
                      <p className="mt-2 text-muted-foreground">A few minutes now keeps them in long-term memory. You get instant feedback and an explanation for each.</p>
                      <Button size="lg" className="mt-6 group" onClick={() => { setFinished(null); setSession(queue) }}>
                        Start review <ArrowRight className="transition-transform group-hover:translate-x-1" />
                      </Button>
                    </>
                  ) : studied === 0 ? (
                    <>
                      <h2 className="text-2xl font-semibold">Start building your review deck</h2>
                      <p className="mt-2 text-muted-foreground">Take any exam, or press &ldquo;Study this exam&rdquo; on an exam page. Every question you answer is scheduled for review here.</p>
                      <Button size="lg" className="mt-6" asChild><Link href="/explore">Find an exam <ArrowRight /></Link></Button>
                    </>
                  ) : (
                    <>
                      <h2 className="text-2xl font-semibold">All caught up 🎉</h2>
                      <p className="mt-2 text-muted-foreground">Nothing is due. Your next review is {relativeTime(nextDueAt)}.</p>
                    </>
                  )}
                </Reveal>

                <Reveal delay={0.08} className="rounded-3xl border border-border/70 glass p-6">
                  <h3 className="flex items-center gap-2 font-semibold"><GraduationCap className="h-5 w-5 text-primary" /> Memory strength</h3>
                  <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-muted">
                    {levelTotal > 0 && LEVELS.map((l) => (
                      <motion.div key={l.key} className={l.color} initial={{ width: 0 }} animate={{ width: `${(overview.levels[l.key] / levelTotal) * 100}%` }} transition={{ duration: 0.8 }} />
                    ))}
                  </div>
                  <ul className="mt-4 space-y-2 text-sm">
                    {LEVELS.map((l) => (
                      <li key={l.key} className="flex items-center justify-between">
                        <span className="flex items-center gap-2 text-muted-foreground"><span className={cn("h-2.5 w-2.5 rounded-full", l.color)} />{l.label}</span>
                        <span className="font-medium tabular-nums">{overview.levels[l.key]}</span>
                      </li>
                    ))}
                  </ul>
                </Reveal>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <Reveal className="rounded-3xl border border-border/70 glass p-6">
                  <h3 className="flex items-center gap-2 font-semibold"><Target className="h-5 w-5 text-primary" /> Topics to work on</h3>
                  <p className="mt-1 text-sm text-muted-foreground">Weakest first, from every question you&apos;ve answered.</p>
                  {overview.topics.length === 0 ? (
                    <p className="mt-6 text-sm text-muted-foreground">No data yet.</p>
                  ) : (
                    <ul className="mt-5 space-y-4">
                      {overview.topics.slice(0, 8).map((t) => (
                        <li key={t.topic}>
                          <div className="mb-1.5 flex items-center justify-between text-sm">
                            <span className="truncate">{t.topic}</span>
                            <span className={cn("tabular-nums font-medium", t.accuracy < 50 ? "text-red-400" : t.accuracy < 80 ? "text-amber-300" : "text-emerald-400")}>{t.accuracy}%</span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-muted">
                            <motion.div
                              className={cn("h-full rounded-full", t.accuracy < 50 ? "bg-red-400" : t.accuracy < 80 ? "bg-amber-300" : "bg-emerald-400")}
                              initial={{ width: 0 }}
                              whileInView={{ width: `${Math.max(t.accuracy, 3)}%` }}
                              viewport={{ once: true }}
                              transition={{ duration: 0.8 }}
                            />
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">{t.correct}/{t.attempts} correct · {t.questions} question{t.questions === 1 ? "" : "s"}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </Reveal>

                <Reveal delay={0.08} className="rounded-3xl border border-border/70 glass p-6">
                  <h3 className="flex items-center gap-2 font-semibold"><BookMarked className="h-5 w-5 text-primary" /> Mistake notebook</h3>
                  <p className="mt-1 text-sm text-muted-foreground">Questions you last got wrong. They&apos;re already in your review queue.</p>
                  {mistakes.length > 0 && (
                    <Button size="sm" variant="outline" className="mt-3" onClick={async () => {
                      try { const deck = await cardsApi.fromMistakes(); router.push(`/flashcards/${deck.id}`) } catch (e) { alert(apiError(e)) }
                    }}>Make flashcards from my mistakes</Button>
                  )}
                  <div className="mt-5 max-h-[420px] space-y-2 overflow-y-auto pr-1">
                    {mistakes.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No mistakes to show. Nice!</p>
                    ) : mistakes.map((m) => <MistakeRow key={m.questionId} m={m} />)}
                  </div>
                </Reveal>
              </div>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}
