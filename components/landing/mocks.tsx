"use client"

import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion, useInView, useReducedMotion } from "framer-motion"
import { Check, Flame, Lightbulb, Mic, ShieldCheck, Volume2, X } from "lucide-react"
import { cn } from "@/lib/utils"

/*
 * Small animated previews of real features for the landing page. They only
 * tick while on screen, and hold still for visitors who prefer less motion.
 */

function useTicker(steps: number, ms: number) {
    const ref = useRef<HTMLDivElement>(null)
    const inView = useInView(ref, { amount: 0.4 })
    const still = useReducedMotion()
    const [step, setStep] = useState(0)
    useEffect(() => {
        if (!inView || still) return
        const id = setInterval(() => setStep((s) => (s + 1) % steps), ms)
        return () => clearInterval(id)
    }, [inView, still, steps, ms])
    return { ref, step: still ? steps - 1 : step }
}

const box = "rounded-2xl border border-border/70 bg-background/70"

export function ExamMock() {
    const { ref, step } = useTicker(6, 900)
    const rows = [
        { q: "Which organelle performs photosynthesis?", ok: true },
        { q: "Which planet is the largest? (two fit)", ok: false },
        { q: "What enzyme fixes CO₂ in the Calvin cycle?", ok: true },
        { q: "Why is Venus hotter than Mercury?", ok: true },
    ]
    return (
        <div ref={ref} className="w-full space-y-2.5">
            <div className={cn(box, "p-3")}>
                <div className="mb-2 flex justify-between text-xs text-muted-foreground"><span>lecture-05.pdf</span><span className="tabular-nums">{Math.min(100, step * 25)}%</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-muted"><motion.div className="h-full bg-brand-gradient" animate={{ width: `${Math.min(100, step * 25)}%` }} /></div>
            </div>
            {rows.map((r, i) => (
                <motion.div key={r.q} animate={{ opacity: step > i ? 1 : 0.25, x: step > i ? 0 : 24 }} className={cn(box, "flex items-center justify-between gap-3 px-3 py-2.5 text-sm", !r.ok && step > i && "border-red-400/50 bg-red-400/10")}>
                    <span className={cn("truncate", !r.ok && step > i && "line-through decoration-red-400/70")}>{r.q}</span>
                    <span className={cn("flex shrink-0 items-center gap-1 text-xs", r.ok ? "text-emerald-400" : "text-red-400")}>
                        {r.ok ? <><ShieldCheck className="h-3.5 w-3.5" /> verified</> : <><X className="h-3.5 w-3.5" /> dropped</>}
                    </span>
                </motion.div>
            ))}
        </div>
    )
}

const CARDS = [
    { front: "deadline", ipa: "/ˈdedlaɪn/", back: "กำหนดส่ง", example: "The deadline is Friday." },
    { front: "follow up", ipa: "/ˌfɒləʊ ˈʌp/", back: "ติดตามผล", example: "I'll follow up tomorrow." },
    { front: "proposal", ipa: "/prəˈpəʊzl/", back: "ข้อเสนอ", example: "They asked for a proposal." },
]

export function FlashcardMock() {
    const { ref, step } = useTicker(CARDS.length * 2, 1600)
    const card = CARDS[Math.floor(step / 2)]
    const flipped = step % 2 === 1
    return (
        <div ref={ref} className="flex w-full flex-col items-center gap-4">
            <div className="relative h-52 w-full max-w-sm [perspective:1200px]">
                <div className="absolute inset-x-6 -bottom-3 h-full rotate-3 rounded-3xl border border-border/50 bg-card/50" />
                <div className="absolute inset-x-3 -bottom-1.5 h-full -rotate-2 rounded-3xl border border-border/60 bg-card/70" />
                <motion.div className="relative h-full w-full [transform-style:preserve-3d]" animate={{ rotateY: flipped ? 180 : 0 }} transition={{ type: "spring", stiffness: 120, damping: 16 }}>
                    <div className="border-gradient absolute inset-0 grid place-items-center rounded-3xl [backface-visibility:hidden]">
                        <div className="text-center">
                            <p className="flex items-center justify-center gap-2 text-4xl font-bold">{card.front} <Volume2 className="h-5 w-5 text-primary" /></p>
                            <p className="mt-2 font-mono text-sm text-muted-foreground">{card.ipa}</p>
                        </div>
                    </div>
                    <div className="border-gradient absolute inset-0 grid place-items-center rounded-3xl [backface-visibility:hidden] [transform:rotateY(180deg)]">
                        <div className="text-center">
                            <p className="text-3xl font-bold">{card.back}</p>
                            <p className="mt-2 text-sm italic text-muted-foreground">“{card.example}”</p>
                        </div>
                    </div>
                </motion.div>
            </div>
            <div className="grid w-full max-w-sm grid-cols-4 gap-2 text-center text-xs font-semibold">
                {[["Again", "text-red-300"], ["Hard", "text-amber-300"], ["Good", "text-sky-300"], ["Easy", "text-emerald-300"]].map(([l, c], i) => (
                    <div key={l} className={cn(box, "py-2", c, flipped && i === 2 && "ring-2 ring-primary")}>{l}</div>
                ))}
            </div>
        </div>
    )
}

export function ReadingMock() {
    const { ref, step } = useTicker(4, 1500)
    return (
        <div ref={ref} className="w-full">
            <div className={cn(box, "p-5 text-base leading-loose")}>
                The client is{" "}
                <span className={cn("rounded px-1 transition", step >= 1 && "bg-primary/25 text-primary")}>impressed</span>{" "}
                that Daniel understands their problems, and they ask for a detailed{" "}
                <span className={cn("rounded px-1 transition", step >= 3 && "bg-amber-300/25")}>proposal</span> by the end of the month.
            </div>
            <motion.div animate={{ opacity: step >= 1 ? 1 : 0, y: step >= 1 ? 0 : 10 }} className="ml-6 mt-3 max-w-xs rounded-2xl border border-border bg-popover p-4 shadow-2xl">
                <p className="flex items-center gap-2 font-bold">impressed <Volume2 className="h-4 w-4 text-primary" /></p>
                <p className="font-mono text-xs text-muted-foreground">/ɪmˈprest/ · adjective · B1</p>
                <p className="mt-1">ประทับใจ</p>
                <div className={cn("mt-3 rounded-lg py-1.5 text-center text-xs font-semibold transition", step >= 2 ? "bg-emerald-400/15 text-emerald-300" : "bg-brand-gradient text-white")}>
                    {step >= 2 ? "✓ Saved to flashcards" : "Save to flashcards"}
                </div>
            </motion.div>
        </div>
    )
}

export function SpeakingMock() {
    const { ref, step } = useTicker(5, 1500)
    return (
        <div ref={ref} className="w-full space-y-3 text-sm">
            <div className="max-w-[85%] rounded-2xl bg-accent px-4 py-3">What did you work on yesterday?</div>
            <motion.div animate={{ opacity: step >= 1 ? 1 : 0, y: step >= 1 ? 0 : 12 }} className="ml-auto max-w-[85%] rounded-2xl bg-primary px-4 py-3 text-primary-foreground">
                Yesterday I fix the login bug.
                <motion.div animate={{ opacity: step >= 2 ? 1 : 0, height: step >= 2 ? "auto" : 0 }} className="overflow-hidden">
                    <div className="mt-2 rounded-xl bg-background/90 p-2.5 text-foreground">
                        <p className="text-emerald-400">✓ Yesterday I fixed the login bug.</p>
                        <p className="text-xs text-muted-foreground">เล่าเรื่องเมื่อวาน ใช้ past tense</p>
                    </div>
                </motion.div>
            </motion.div>
            <motion.div animate={{ opacity: step >= 3 ? 1 : 0, y: step >= 3 ? 0 : 12 }} className="max-w-[85%] rounded-2xl bg-accent px-4 py-3">Nice work! Any blockers today?</motion.div>
            <div className="flex items-center justify-center gap-3 pt-1">
                <span className="relative grid h-12 w-12 place-items-center rounded-full bg-brand-gradient text-white">
                    <span className="absolute inset-0 animate-ping rounded-full bg-primary/40" />
                    <Mic className="relative h-5 w-5" />
                </span>
                <div className="flex h-8 items-center gap-1">
                    {Array.from({ length: 18 }, (_, i) => (
                        <motion.span key={i} className="w-1 rounded-full bg-primary/70" animate={{ height: [6, 8 + ((i * 7) % 22), 6] }} transition={{ repeat: Infinity, duration: 0.9 + (i % 5) * 0.12 }} />
                    ))}
                </div>
            </div>
        </div>
    )
}

const CODE = ["n = int(input())", "nums = map(int, input().split())", "print(sum(x for x in nums", "          if x % 2 == 0))"]

export function CodeMock() {
    const { ref, step } = useTicker(9, 750)
    return (
        <div ref={ref} className="w-full overflow-hidden rounded-2xl border border-white/10 bg-[#16161f] text-left font-mono text-[13px] text-white/90">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-xs text-white/50"><span>solution.py</span><span className="rounded bg-emerald-400/20 px-2 py-0.5 text-emerald-300">▶ Run</span></div>
            <div className="min-h-[108px] p-4">
                {CODE.map((line, i) => (
                    <motion.pre key={line} animate={{ opacity: step > i ? 1 : 0 }}><span className="mr-3 text-white/25">{i + 1}</span>{line}</motion.pre>
                ))}
            </div>
            <div className="space-y-1.5 border-t border-white/10 p-4">
                {["Example 1", "Hidden test 2", "Hidden test 3"].map((t, i) => (
                    <motion.div key={t} animate={{ opacity: step >= 5 + i ? 1 : 0.2 }} className="flex justify-between text-xs">
                        <span>{t}</span>
                        <span className={cn(step >= 5 + i ? "text-emerald-400" : "text-white/30")}>{step >= 5 + i ? "✓ passed" : "waiting"}</span>
                    </motion.div>
                ))}
            </div>
        </div>
    )
}

export function TodayMock() {
    const { ref, step } = useTicker(5, 1100)
    const tasks = ["Flashcards", "Reading", "Listening", "Speaking"]
    const pct = step / 4
    const c = 2 * Math.PI * 46
    return (
        <div ref={ref} className="grid w-full items-center gap-4 sm:grid-cols-[auto_1fr]">
            <div className="relative mx-auto h-32 w-32">
                <svg viewBox="0 0 108 108" className="h-full w-full -rotate-90">
                    <circle cx="54" cy="54" r="46" fill="none" strokeWidth="10" stroke="currentColor" className="text-muted" />
                    <motion.circle cx="54" cy="54" r="46" fill="none" strokeWidth="10" strokeLinecap="round" stroke="hsl(262 83% 68%)" strokeDasharray={c} animate={{ strokeDashoffset: c * (1 - pct) }} />
                </svg>
                <div className="absolute inset-0 grid place-items-center">
                    <p className="flex items-center gap-1 text-2xl font-bold"><Flame className="h-6 w-6 fill-amber-400/50 text-amber-300" />12</p>
                </div>
            </div>
            <div className="space-y-2">
                {tasks.map((t, i) => (
                    <div key={t} className={cn(box, "flex items-center justify-between px-3 py-2 text-sm transition", step > i && "border-emerald-400/40 bg-emerald-400/10")}>
                        {t}
                        <span className={cn("grid h-5 w-5 place-items-center rounded-full border", step > i ? "border-emerald-400 bg-emerald-400 text-black" : "border-border")}>{step > i && <Check className="h-3 w-3" />}</span>
                    </div>
                ))}
                <AnimatePresence>
                    {step === 4 && (
                        <motion.p initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-1.5 text-xs text-amber-300">
                            <Lightbulb className="h-3.5 w-3.5" /> Daily goal reached!
                        </motion.p>
                    )}
                </AnimatePresence>
            </div>
        </div>
    )
}
