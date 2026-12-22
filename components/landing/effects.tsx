"use client"

import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from "framer-motion"
import { cn } from "@/lib/utils"

/** Thin bar at the top showing how far down the page the visitor is. */
export function ScrollProgress() {
    const { scrollYProgress } = useScroll()
    const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 30 })
    return <motion.div aria-hidden style={{ scaleX }} className="fixed inset-x-0 top-0 z-[60] h-1 origin-left bg-brand-gradient" />
}

export function RotatingWords({ words, className }: { words: string[]; className?: string }) {
    const [i, setI] = useState(0)
    const still = useReducedMotion()
    useEffect(() => {
        if (still) return
        const id = setInterval(() => setI((n) => (n + 1) % words.length), 2400)
        return () => clearInterval(id)
    }, [still, words.length])
    return (
        <span className="relative block h-[1.2em] overflow-hidden">
            <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                    key={words[i]}
                    initial={{ y: "100%", opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: "-100%", opacity: 0 }}
                    transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                    className={cn("absolute inset-x-0 whitespace-nowrap", className)}
                >
                    {words[i]}
                </motion.span>
            </AnimatePresence>
        </span>
    )
}

function Word({ word, progress, range }: { word: string; progress: MotionValue<number>; range: [number, number] }) {
    const opacity = useTransform(progress, range, [0.14, 1])
    return <motion.span style={{ opacity }} className="mr-[0.25em] inline-block">{word}</motion.span>
}

/** A large statement whose words light up as it scrolls through the screen. */
export function ScrollRevealText({ text, className }: { text: string; className?: string }) {
    const ref = useRef<HTMLParagraphElement>(null)
    const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.85", "end 0.45"] })
    const words = text.split(" ")
    return (
        <p ref={ref} className={className}>
            {words.map((w, i) => <Word key={i} word={w} progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]} />)}
        </p>
    )
}

/** Card with a soft light that follows the cursor. */
export function SpotlightCard({ children, className }: { children: React.ReactNode; className?: string }) {
    const ref = useRef<HTMLDivElement>(null)
    return (
        <div
            ref={ref}
            onMouseMove={(e) => {
                const r = ref.current!.getBoundingClientRect()
                ref.current!.style.setProperty("--x", `${e.clientX - r.left}px`)
                ref.current!.style.setProperty("--y", `${e.clientY - r.top}px`)
            }}
            className={cn("group relative h-full overflow-hidden rounded-3xl border border-border/70 glass p-6 transition-transform duration-300 hover:-translate-y-1", className)}
        >
            <div aria-hidden className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100 [background:radial-gradient(360px_circle_at_var(--x)_var(--y),hsl(262_83%_68%/0.18),transparent_65%)]" />
            <div className="relative">{children}</div>
        </div>
    )
}
