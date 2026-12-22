"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { motion, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion"
import { ArrowRight, Check, Code2, Flame, GraduationCap, Headphones, Layers, Mic } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { CodeMock, ExamMock, FlashcardMock, ReadingMock, SpeakingMock, TodayMock } from "./mocks"

const PANELS = [
    {
        key: "exam", icon: GraduationCap, tag: "AI exams", color: "hsl(262 83% 66%)", path: "/create-exam", cta: "Make an exam",
        title: "Your notes, turned into an exam",
        text: "Upload a PDF or paste text. A second AI pass answers every question blind and drops the bad ones.",
        points: ["Covers the whole document", "Explanation for every answer", "Mock exams built from your own blueprint"],
        Mock: ExamMock,
    },
    {
        key: "cards", icon: Layers, tag: "Flashcards", color: "hsl(189 94% 45%)", path: "/flashcards", cta: "Start a deck",
        title: "Remember it for good",
        text: "Spaced repetition brings each card back just before you forget it.",
        points: ["Flip, type, listen or say it out loud", "AI decks from a topic or your text", "Paste from Excel, Anki or Quizlet"],
        Mock: FlashcardMock,
    },
    {
        key: "english", icon: Headphones, tag: "Reading & listening", color: "hsl(38 92% 55%)", path: "/english", cta: "Read a lesson",
        title: "English at your level",
        text: "Graded lessons from A1 to C2. Tap any word for its Thai meaning and save it.",
        points: ["Listening with speed and US/UK accent", "Dictation shows exactly what you missed", "5-minute placement test"],
        Mock: ReadingMock,
    },
    {
        key: "speak", icon: Mic, tag: "Speaking", color: "hsl(316 82% 62%)", path: "/english/speaking", cta: "Start talking",
        title: "Practise talking at work",
        text: "Role-play interviews, stand-ups and client calls by voice, with corrections in Thai.",
        points: ["8 workplace scenarios", "Shadowing, sentence by sentence", "Writing check for your emails"],
        Mock: SpeakingMock,
    },
    {
        key: "code", icon: Code2, tag: "Coding", color: "hsl(152 70% 45%)", path: "/create-exam", cta: "Create coding tasks",
        title: "Write code, get graded",
        text: "Python and JavaScript tasks run right in your browser, checked against hidden tests.",
        points: ["Run and see output before you submit", "AI can write tasks from your material", "Partial credit per test"],
        Mock: CodeMock,
    },
    {
        key: "today", icon: Flame, tag: "Daily habit", color: "hsl(18 92% 58%)", path: "/today", cta: "See today's plan",
        title: "A little every day",
        text: "One page tells you what to practise today, and keeps your streak alive.",
        points: ["Daily goal and 14-day activity", "Optional email reminder", "Weak topics and mistake notebook"],
        Mock: TodayMock,
    },
]

type Href = (path: string) => string

function Panel({ panel, index, href }: { panel: (typeof PANELS)[number]; index: number; href: Href }) {
    const { Mock } = panel
    return (
        <article className="relative grid h-full w-full overflow-hidden rounded-[2rem] border border-border/70 bg-card/80 shadow-2xl lg:grid-cols-2">
            <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full opacity-25 blur-3xl" style={{ background: panel.color }} />
            <div className="relative flex flex-col justify-center p-7 lg:p-10">
                <p className="mb-3 flex items-center gap-2 text-sm font-semibold" style={{ color: panel.color }}>
                    <panel.icon className="h-5 w-5" /> {panel.tag}
                    <span className="ml-auto font-mono text-xs text-muted-foreground">{String(index + 1).padStart(2, "0")} / {String(PANELS.length).padStart(2, "0")}</span>
                </p>
                <h3 className="text-2xl font-bold tracking-tight md:text-4xl">{panel.title}</h3>
                <p className="mt-3 text-muted-foreground">{panel.text}</p>
                <ul className="mt-5 space-y-2 text-sm">
                    {panel.points.map((p) => <li key={p} className="flex items-center gap-2"><Check className="h-4 w-4 shrink-0" style={{ color: panel.color }} /> {p}</li>)}
                </ul>
                <Button asChild className="group mt-7 w-fit">
                    <Link href={href(panel.path)}>{panel.cta} <ArrowRight className="transition-transform group-hover:translate-x-1" /></Link>
                </Button>
            </div>
            <div className="relative flex items-center justify-center p-6 lg:p-10"><Mock /></div>
        </article>
    )
}

function Heading() {
    return (
        <div className="mx-auto max-w-2xl px-4 text-center">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">Everything in one place</p>
            <h2 className="text-3xl font-bold tracking-tight md:text-4xl">Far more than <span className="text-gradient">an exam maker</span></h2>
        </div>
    )
}

/** True on screens wide and tall enough to pin the section and scroll sideways. */
function usePinned() {
    const still = useReducedMotion()
    const [ok, setOk] = useState(false)
    useEffect(() => {
        const q = window.matchMedia("(min-width: 1024px) and (min-height: 640px)")
        const update = () => setOk(q.matches)
        update()
        q.addEventListener("change", update)
        return () => q.removeEventListener("change", update)
    }, [])
    return ok && !still
}

function Sideways({ href }: { href: Href }) {
    const section = useRef<HTMLElement>(null)
    const track = useRef<HTMLDivElement>(null)
    const distance = useMotionValue(0)
    const [height, setHeight] = useState<number>()
    const [active, setActive] = useState(0)
    const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end end"] })
    const smooth = useSpring(scrollYProgress, { stiffness: 160, damping: 32, restDelta: 0.0005 })
    const x = useTransform([smooth, distance], ([p, d]: number[]) => -p * d)

    useEffect(() => {
        const measure = () => {
            if (!track.current) return
            const d = Math.max(0, track.current.scrollWidth - document.documentElement.clientWidth)
            distance.set(d)
            setHeight(d + window.innerHeight)
        }
        measure()
        const observer = new ResizeObserver(measure)
        observer.observe(document.documentElement)
        return () => observer.disconnect()
    }, [distance])

    useMotionValueEvent(scrollYProgress, "change", (p) => setActive(Math.round(p * (PANELS.length - 1))))

    const goTo = (i: number) => {
        const el = section.current
        if (!el) return
        const top = el.getBoundingClientRect().top + window.scrollY
        window.scrollTo({ top: top + (i / (PANELS.length - 1)) * (el.offsetHeight - window.innerHeight), behavior: "smooth" })
    }

    return (
        <section ref={section} style={{ height }} className="relative">
            <div className="sticky top-0 flex h-screen flex-col justify-center gap-6 overflow-clip pt-16">
                <Heading />
                <motion.div ref={track} style={{ x }} className="flex w-max gap-6 px-[max(1.5rem,calc((100vw-68rem)/2))]">
                    {PANELS.map((panel, i) => (
                        <motion.div
                            key={panel.key}
                            animate={{ scale: active === i ? 1 : 0.93, opacity: active === i ? 1 : 0.45 }}
                            transition={{ duration: 0.35 }}
                            // Keyboard users: bring the focused card into view.
                            onFocus={(e) => { if ((e.target as HTMLElement).matches(":focus-visible")) goTo(i) }}
                            style={{ width: "min(68rem, 86vw)", height: "min(34rem, calc(100vh - 15rem))" }}
                        >
                            <Panel panel={panel} index={i} href={href} />
                        </motion.div>
                    ))}
                </motion.div>
                <div className="flex justify-center gap-2">
                    {PANELS.map((p, i) => (
                        <button key={p.key} onClick={() => goTo(i)} aria-label={`Show ${p.tag}`} className={cn("h-2 rounded-full transition-all", active === i ? "w-10 bg-brand-gradient" : "w-2 bg-muted-foreground/40")} />
                    ))}
                </div>
            </div>
        </section>
    )
}

/** Feature tour: pinned sideways scroll on desktop, a stacked list elsewhere. */
export function FeatureShowcase({ href }: { href: Href }) {
    if (usePinned()) return <Sideways href={href} />
    return (
        <section className="px-4 py-20">
            <Heading />
            <div className="mx-auto mt-10 max-w-3xl space-y-6 lg:max-w-6xl">
                {PANELS.map((panel, i) => (
                    <motion.div key={panel.key} initial={{ opacity: 0, x: i % 2 ? 60 : -60 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, amount: 0.15 }} transition={{ duration: 0.6 }}>
                        <Panel panel={panel} index={i} href={href} />
                    </motion.div>
                ))}
            </div>
        </section>
    )
}
