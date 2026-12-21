"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { AnimatePresence, animate, motion, useInView, useMotionValue, useSpring, useTransform } from "framer-motion"
import {
  ArrowRight, Bot, BrainCircuit, CheckCircle2, FileText, Globe2, Infinity as InfinityIcon,
  Layers, Lightbulb, ShieldCheck, Sparkles, Timer, Upload, Wand2, Zap,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import NavbarWrapper from "@/components/navbar-wrapper"
import Footer from "@/components/footer"
import { Reveal, SectionHeading } from "@/components/motion"
import { SystemQuotaPill } from "@/components/quota"
import { useAuth } from "@/components/auth-context"
import { useSystemQuota } from "@/lib/quota"
import axiosInstance from "@/lib/axios"
import { cn } from "@/lib/utils"

type ServerStats = { examsCount: number; completionsCount: number; usersCount: number }

// ---------------------------------------------------------------------------
// Hero product demo: the real generation stages, then a quiz being answered.
// ---------------------------------------------------------------------------

const STAGES = ["Reading the material", "Writing questions", "Checking the answers", "Writing the study summary", "Done"]
const DEMO_QUESTION = {
  q: "Why is Venus hotter than Mercury, even though it is farther from the Sun?",
  options: [
    "Its thick CO₂ atmosphere traps heat",
    "It has a larger iron core",
    "It rotates faster than Mercury",
    "Its rings reflect sunlight inward",
  ],
  correct: 0,
  why: "A dense carbon-dioxide atmosphere causes a runaway greenhouse effect.",
}

function HeroDemo() {
  const [stage, setStage] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      while (!cancelled) {
        setPicked(null)
        for (let i = 0; i < STAGES.length && !cancelled; i++) {
          setStage(i)
          await new Promise((r) => setTimeout(r, i === STAGES.length - 1 ? 600 : 1100))
        }
        await new Promise((r) => setTimeout(r, 900))
        if (!cancelled) setPicked(0)
        await new Promise((r) => setTimeout(r, 3800))
      }
    }
    run()
    return () => { cancelled = true }
  }, [])

  const progress = Math.round((stage / (STAGES.length - 1)) * 100)
  const done = stage === STAGES.length - 1

  // Tilt towards the cursor.
  const ref = useRef<HTMLDivElement>(null)
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [6, -6]), { stiffness: 120, damping: 14 })
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-8, 8]), { stiffness: 120, damping: 14 })

  return (
    <motion.div
      ref={ref}
      onMouseMove={(e) => {
        const r = ref.current!.getBoundingClientRect()
        mx.set((e.clientX - r.left) / r.width - 0.5)
        my.set((e.clientY - r.top) / r.height - 0.5)
      }}
      onMouseLeave={() => { mx.set(0); my.set(0) }}
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 1200 }}
      className="relative mx-auto w-full max-w-xl"
    >
      <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-brand-gradient opacity-25 blur-3xl animate-pulse-glow" />

      {/* floating chips */}
      <motion.div className="absolute -left-6 top-10 z-10 hidden rounded-xl border border-border/70 glass px-3 py-2 text-xs shadow-xl md:flex items-center gap-2 animate-float">
        <FileText className="h-4 w-4 text-brand-cyan" /> solar-system.pdf
      </motion.div>
      <motion.div className="absolute -right-4 bottom-24 z-10 hidden rounded-xl border border-border/70 glass px-3 py-2 text-xs shadow-xl md:flex items-center gap-2 animate-float-slow">
        <ShieldCheck className="h-4 w-4 text-emerald-400" /> Answers verified
      </motion.div>

      <div className="border-gradient rounded-3xl p-1 shadow-2xl">
        <div className="rounded-[1.35rem] bg-card/80 p-5 md:p-6">
          <div className="mb-5 flex items-center justify-between">
            <div className="flex gap-1.5">
              <span className="h-3 w-3 rounded-full bg-red-400/80" />
              <span className="h-3 w-3 rounded-full bg-amber-400/80" />
              <span className="h-3 w-3 rounded-full bg-emerald-400/80" />
            </div>
            <span className="text-xs text-muted-foreground">brainsift.vercel.app/create-exam</span>
          </div>

          {/* generation progress */}
          <div className="rounded-2xl border border-border/60 bg-background/40 p-4">
            <div className="mb-2 flex items-center justify-between text-sm">
              <AnimatePresence mode="wait">
                <motion.span
                  key={stage}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="flex items-center gap-2 font-medium"
                >
                  {done ? <CheckCircle2 className="h-4 w-4 text-emerald-400" /> : <Wand2 className="h-4 w-4 text-primary animate-pulse" />}
                  {STAGES[stage]}
                </motion.span>
              </AnimatePresence>
              <span className="tabular-nums text-muted-foreground">{progress}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <motion.div className="h-full rounded-full bg-brand-gradient" animate={{ width: `${progress}%` }} transition={{ duration: 0.8, ease: "easeOut" }} />
            </div>
          </div>

          {/* question */}
          <motion.div animate={{ opacity: done ? 1 : 0.35, filter: done ? "blur(0px)" : "blur(2px)" }} className="mt-5">
            <div className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
              <span className="rounded-full bg-accent px-2 py-0.5 text-accent-foreground">Planets</span>
              Question 3 of 10
            </div>
            <p className="mb-4 font-medium leading-snug">{DEMO_QUESTION.q}</p>
            <div className="space-y-2">
              {DEMO_QUESTION.options.map((opt, i) => {
                const isPicked = picked === i
                const isRight = picked !== null && i === DEMO_QUESTION.correct
                return (
                  <motion.div
                    key={opt}
                    animate={isRight ? { scale: [1, 1.02, 1] } : {}}
                    className={cn(
                      "flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition-colors",
                      isRight ? "border-emerald-400/60 bg-emerald-400/10" : isPicked ? "border-primary" : "border-border/60 bg-background/30"
                    )}
                  >
                    <span className={cn("grid h-6 w-6 place-items-center rounded-lg text-xs font-semibold", isRight ? "bg-emerald-400 text-black" : "bg-muted")}>
                      {String.fromCharCode(65 + i)}
                    </span>
                    {opt}
                  </motion.div>
                )
              })}
            </div>
            <AnimatePresence>
              {picked !== null && (
                <motion.p
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mt-3 flex gap-2 rounded-xl bg-accent/60 p-3 text-xs text-accent-foreground"
                >
                  <Lightbulb className="h-4 w-4 shrink-0" /> {DEMO_QUESTION.why}
                </motion.p>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      </div>
    </motion.div>
  )
}

// ---------------------------------------------------------------------------

function Counter({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true })
  const [shown, setShown] = useState(0)
  useEffect(() => {
    if (!inView) return
    const controls = animate(0, value, { duration: 1.6, ease: "easeOut", onUpdate: (v) => setShown(Math.round(v)) })
    return () => controls.stop()
  }, [inView, value])
  return <span ref={ref} className="tabular-nums">{shown.toLocaleString()}</span>
}

const SUBJECTS = [
  "Biology", "ฟิสิกส์", "Calculus", "TGAT", "History", "เคมี", "Programming", "Economics",
  "A-Level", "กฎหมายเบื้องต้น", "Anatomy", "Statistics", "ภาษาไทย", "Marketing", "Data Structures", "Psychology",
]

const STEPS = [
  { icon: Upload, title: "Drop your material", text: "Upload a PDF or paste lecture notes, in Thai or English. The whole document is read, not just the first pages." },
  { icon: BrainCircuit, title: "AI writes & checks", text: "Questions are written across every section, then a second AI pass answers them blind and throws out anything wrong or ambiguous." },
  { icon: Zap, title: "Practice & improve", text: "Take the exam on a timer, see your score instantly, and learn from an explanation for every question." },
]

const FAQ = [
  { q: "Is it really free?", a: "Yes. Every account can generate 3 AI exams per day at no cost, and accounts created before the free plan launched have no daily limit. Creating exams by hand is always unlimited." },
  { q: "What can I upload?", a: "PDF documents or any text you paste: lecture notes, textbook chapters, summaries. Thai and English material both work, and questions come back in the same language." },
  { q: "How accurate are the questions?", a: "Each exam goes through a verification pass: a second AI answers every question without seeing the key, and questions it disagrees with are dropped and replaced." },
  { q: "Why is there a daily limit?", a: "BrainSiftAI runs on a shared free AI quota. The limit keeps it fair, and the counter on this page shows how many AI exams the whole platform can still make today." },
  { q: "Can AI agents use BrainSiftAI?", a: "Yes. BrainSiftAI has an MCP server, so assistants like Claude can create exams, quiz you and submit attempts with a personal access token you control." },
]

export default function Home() {
  const { isAuthenticated } = useAuth()
  const [stats, setStats] = useState<ServerStats | null>(null)
  const { quota } = useSystemQuota()

  useEffect(() => {
    axiosInstance.get("/api/server/info").then((r) => setStats(r.data)).catch(() => {})
  }, [])

  const startHref = isAuthenticated ? "/create-exam" : "/signup?redirect=%2Fcreate-exam"

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden">
      <NavbarWrapper />

      <main className="flex-1">
        {/* HERO */}
        <section className="relative px-4 pb-20 pt-32 md:pt-40">
          <div className="mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-[1.05fr_1fr]">
            <div className="text-center lg:text-left">
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-6 flex flex-wrap justify-center gap-2 lg:justify-start">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                  <Sparkles className="h-3.5 w-3.5" /> Now free for everyone
                </span>
                <SystemQuotaPill />
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                className="text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl md:text-6xl lg:text-7xl"
              >
                Turn any material into a{" "}
                <span className="text-gradient animate-gradient-x">smart exam</span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                className="mx-auto mt-6 max-w-xl text-lg text-muted-foreground lg:mx-0"
              >
                Upload a PDF or paste your notes. BrainSiftAI writes a practice exam that covers the whole document,
                double-checks every answer, and explains each one. In minutes, for free.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="mt-9 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start"
              >
                <Button size="xl" asChild className="group">
                  <Link href={startHref}>
                    Create my first exam
                    <ArrowRight className="transition-transform group-hover:translate-x-1" />
                  </Link>
                </Button>
                <Button size="xl" variant="outline" asChild>
                  <Link href="/explore">Explore exams</Link>
                </Button>
              </motion.div>

              <motion.ul
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.45 }}
                className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground lg:justify-start"
              >
                {["No credit card", "Thai & English", "Verified answers"].map((t) => (
                  <li key={t} className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-emerald-400" /> {t}</li>
                ))}
              </motion.ul>
            </div>

            <motion.div initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.9, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}>
              <HeroDemo />
            </motion.div>
          </div>
        </section>

        {/* SUBJECT MARQUEE */}
        <section aria-label="Subjects" className="relative border-y border-border/50 py-6 [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]">
          <div className="flex w-max animate-marquee gap-3">
            {[...SUBJECTS, ...SUBJECTS].map((s, i) => (
              <span key={i} className="rounded-full border border-border/60 glass px-4 py-1.5 text-sm text-muted-foreground">{s}</span>
            ))}
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section className="px-4 py-24">
          <div className="mx-auto max-w-6xl">
            <SectionHeading eyebrow="How it works" title={<>From notes to exam in <span className="text-gradient">three steps</span></>} />
            <div className="relative grid gap-6 md:grid-cols-3">
              <div className="pointer-events-none absolute left-[16%] right-[16%] top-10 hidden h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent md:block" />
              {STEPS.map((step, i) => (
                <Reveal key={step.title} delay={i * 0.12} className="relative rounded-2xl border border-border/70 glass p-7 text-center transition-transform hover:-translate-y-1">
                  <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-brand-gradient text-white shadow-[0_10px_30px_-10px_hsl(262_83%_60%/0.9)]">
                    <step.icon className="h-6 w-6" />
                  </div>
                  <p className="mb-1 text-xs font-semibold text-primary">STEP {i + 1}</p>
                  <h3 className="mb-2 text-lg font-semibold">{step.title}</h3>
                  <p className="text-sm text-muted-foreground">{step.text}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* BENTO FEATURES */}
        <section className="px-4 py-12">
          <div className="mx-auto max-w-6xl">
            <SectionHeading
              eyebrow="Why BrainSiftAI"
              title={<>Built for <span className="text-gradient">serious studying</span></>}
              subtitle="Not just another quiz generator. Every exam is checked, explained and built from the whole document."
            />
            <div className="grid auto-rows-[minmax(180px,auto)] gap-4 md:grid-cols-6">
              <Reveal className="group relative overflow-hidden rounded-3xl border border-border/70 glass p-7 md:col-span-4 md:row-span-2">
                <ShieldCheck className="mb-4 h-9 w-9 text-emerald-400" />
                <h3 className="text-2xl font-semibold">Answers verified by a second AI</h3>
                <p className="mt-2 max-w-md text-muted-foreground">
                  After the questions are written, an independent pass answers each one blind. Wrong keys and ambiguous questions are removed and replaced automatically.
                </p>
                <div className="mt-8 space-y-2.5">
                  {[
                    { t: "Which organelle performs photosynthesis?", ok: true },
                    { t: "Which planet is the largest? (two answers fit)", ok: false },
                    { t: "What enzyme fixes CO₂ in the Calvin cycle?", ok: true },
                  ].map((row, i) => (
                    <motion.div
                      key={row.t}
                      initial={{ opacity: 0, x: -16 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true }}
                      transition={{ delay: 0.2 + i * 0.15 }}
                      className={cn("flex items-center justify-between gap-4 rounded-xl border px-4 py-3 text-sm", row.ok ? "border-border/60 bg-background/40" : "border-red-400/40 bg-red-400/10 line-through decoration-red-400/70")}
                    >
                      <span className="truncate">{row.t}</span>
                      <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-xs no-underline", row.ok ? "bg-emerald-400/15 text-emerald-400" : "bg-red-400/15 text-red-400")}>
                        {row.ok ? "verified" : "dropped"}
                      </span>
                    </motion.div>
                  ))}
                </div>
              </Reveal>

              <Reveal delay={0.05} className="rounded-3xl border border-border/70 glass p-6 md:col-span-2">
                <Lightbulb className="mb-3 h-7 w-7 text-amber-300" />
                <h3 className="text-lg font-semibold">Explanations for every question</h3>
                <p className="mt-1 text-sm text-muted-foreground">Know why an answer is right, not just that it is.</p>
              </Reveal>

              <Reveal delay={0.1} className="rounded-3xl border border-border/70 glass p-6 md:col-span-2">
                <Layers className="mb-3 h-7 w-7 text-brand-cyan" />
                <h3 className="text-lg font-semibold">Covers the whole document</h3>
                <p className="mt-1 text-sm text-muted-foreground">Questions are spread from the first page to the last.</p>
              </Reveal>

              <Reveal delay={0.05} className="rounded-3xl border border-border/70 glass p-6 md:col-span-2">
                <Globe2 className="mb-3 h-7 w-7 text-brand-pink" />
                <h3 className="text-lg font-semibold">ภาษาไทย & English</h3>
                <p className="mt-1 text-sm text-muted-foreground">Questions come back in the language of your material.</p>
              </Reveal>

              <Reveal delay={0.1} className="rounded-3xl border border-border/70 glass p-6 md:col-span-2">
                <Timer className="mb-3 h-7 w-7 text-primary" />
                <h3 className="text-lg font-semibold">Real exam conditions</h3>
                <p className="mt-1 text-sm text-muted-foreground">Timed attempts, instant scoring and full answer review.</p>
              </Reveal>

              <Reveal delay={0.15} className="rounded-3xl border border-border/70 glass p-6 md:col-span-2">
                <FileText className="mb-3 h-7 w-7 text-emerald-400" />
                <h3 className="text-lg font-semibold">Study summary included</h3>
                <p className="mt-1 text-sm text-muted-foreground">Key concepts summarised before you start.</p>
              </Reveal>
            </div>
          </div>
        </section>

        {/* LIVE STATS */}
        <section className="px-4 py-20">
          <Reveal className="mx-auto max-w-6xl overflow-hidden rounded-3xl border-gradient">
            <div className="grid divide-y divide-border/60 md:grid-cols-4 md:divide-x md:divide-y-0">
              {[
                { label: "Exams created", value: stats?.examsCount },
                { label: "Attempts taken", value: stats?.completionsCount },
                { label: "Learners", value: stats?.usersCount },
                { label: "AI exams left today", value: quota?.generations.estimatedRemaining, live: true },
              ].map((s) => (
                <div key={s.label} className="p-8 text-center">
                  <p className="text-4xl font-bold md:text-5xl">
                    {s.value === undefined ? <span className="text-muted-foreground">–</span> : <Counter value={s.value} />}
                  </p>
                  <p className="mt-2 flex items-center justify-center gap-2 text-sm text-muted-foreground">
                    {s.live && <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse-glow" />}
                    {s.label}
                  </p>
                </div>
              ))}
            </div>
          </Reveal>
        </section>

        {/* AGENTS / MCP */}
        <section className="px-4 py-12">
          <div className="mx-auto grid max-w-6xl items-center gap-10 md:grid-cols-2">
            <Reveal>
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-primary">For AI agents</p>
              <h2 className="text-3xl font-bold tracking-tight md:text-4xl">Let your AI assistant <span className="text-gradient">quiz you</span></h2>
              <p className="mt-4 text-muted-foreground">
                BrainSiftAI speaks MCP. Connect Claude or any MCP client with a personal access token, and it can turn your notes into exams,
                quiz you one question at a time, and track your scores. You choose exactly what each token may do.
              </p>
              <ul className="mt-6 space-y-2 text-sm">
                {["Create exams from anything in your chat", "Quiz-me mode with instant feedback", "Scoped tokens you can revoke anytime"].map((t) => (
                  <li key={t} className="flex items-center gap-2"><Bot className="h-4 w-4 text-primary" /> {t}</li>
                ))}
              </ul>
            </Reveal>
            <Reveal delay={0.1} className="overflow-hidden rounded-2xl border border-border/70 bg-[#0b0b14] font-mono text-[13px] shadow-2xl">
              <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-3">
                <span className="h-2.5 w-2.5 rounded-full bg-red-400/80" /><span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" /><span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                <span className="ml-2 text-xs text-white/40">terminal</span>
              </div>
              <pre className="overflow-x-auto p-5 leading-relaxed text-white/80">
{`$ claude mcp add --transport http brainsift \\
    https://<api-host>/mcp \\
    --header "Authorization: Bearer bsk_…"

`}<span className="text-emerald-300">✓ Connected: 12 tools</span>{`

> quiz me on photosynthesis

`}<span className="text-violet-300">● create_exam</span>{`  10 questions saved
`}<span className="text-violet-300">● get_exam</span>{`     Question 1 of 10…`}
              </pre>
            </Reveal>
          </div>
        </section>

        {/* FREE PLAN */}
        <section className="px-4 py-24">
          <div className="mx-auto max-w-6xl">
            <SectionHeading eyebrow="Pricing" title={<>Free. <span className="text-gradient">Really.</span></>} subtitle="No subscription, no credit card. A fair daily limit keeps the shared AI quota available for everyone." />
            <div className="grid gap-5 md:grid-cols-3">
              {[
                { icon: Zap, title: "3 AI exams / day", text: "Every account, every day. Failed generations don't count." },
                { icon: InfinityIcon, title: "Unlimited for early members", text: "Accounts from before the free plan keep generating without a daily cap." },
                { icon: Sparkles, title: "Unlimited manual exams", text: "Write your own questions, take public exams and review answers anytime." },
              ].map((c, i) => (
                <Reveal key={c.title} delay={i * 0.1} className="rounded-2xl border border-border/70 glass p-7">
                  <c.icon className="mb-4 h-8 w-8 text-primary" />
                  <h3 className="text-xl font-semibold">{c.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{c.text}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="px-4 pb-12">
          <div className="mx-auto max-w-3xl">
            <SectionHeading eyebrow="FAQ" title="Questions, answered" />
            <div className="space-y-3">
              {FAQ.map((item, i) => (
                <Reveal key={item.q} delay={i * 0.05}>
                  <details className="group rounded-2xl border border-border/70 glass px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                      {item.q}
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground transition-transform group-open:rotate-45">+</span>
                    </summary>
                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
                  </details>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="px-4 py-20">
          <Reveal className="relative mx-auto max-w-5xl overflow-hidden rounded-[2rem] border border-primary/30 p-10 text-center md:p-16">
            <div className="absolute inset-0 -z-10 bg-brand-gradient opacity-20" />
            <div className="absolute -top-24 left-1/2 -z-10 h-64 w-64 -translate-x-1/2 rounded-full bg-primary/40 blur-3xl" />
            <h2 className="text-3xl font-bold tracking-tight md:text-5xl">Your next exam is one upload away</h2>
            <p className="mx-auto mt-4 max-w-xl text-muted-foreground">Join learners turning their notes into practice that actually sticks.</p>
            <Button size="xl" variant="glow" asChild className="mt-8 group">
              <Link href={startHref}>Start for free <ArrowRight className="transition-transform group-hover:translate-x-1" /></Link>
            </Button>
          </Reveal>
        </section>
      </main>

      <Footer />
    </div>
  )
}
