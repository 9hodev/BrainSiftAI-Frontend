"use client"

import { motion } from "framer-motion"
import { CheckCircle2, Lightbulb, XCircle } from "lucide-react"
import { cn } from "@/lib/utils"
import { RichText } from "@/components/rich-text"

/**
 * Option tiles that can show instant feedback: the picked option, the correct
 * one, and an explanation. Used by practice mode and review sessions.
 */
export function OptionTiles({
    options,
    selected,
    correctAnswer,
    disabled,
    onSelect,
}: {
    options: string[]
    selected: number | undefined
    /** Set once the answer is checked. */
    correctAnswer?: number
    disabled?: boolean
    onSelect: (index: number) => void
}) {
    const revealed = correctAnswer !== undefined
    return (
        <div role="radiogroup" className="space-y-3">
            {options.map((option, i) => {
                const isSelected = selected === i
                const isRight = revealed && i === correctAnswer
                const isWrongPick = revealed && isSelected && !isRight
                return (
                    <motion.button
                        key={i}
                        role="radio"
                        aria-checked={isSelected}
                        disabled={disabled}
                        onClick={() => onSelect(i)}
                        animate={isRight ? { scale: [1, 1.015, 1] } : isWrongPick ? { x: [0, -6, 6, -3, 0] } : {}}
                        transition={{ duration: 0.35 }}
                        className={cn(
                            "group flex w-full items-center gap-4 rounded-2xl border px-4 py-3.5 text-left transition-colors disabled:cursor-default",
                            isRight ? "border-emerald-400/60 bg-emerald-400/10"
                                : isWrongPick ? "border-red-400/60 bg-red-400/10"
                                : isSelected ? "border-primary bg-primary/10"
                                : "border-border/70 bg-background/30 enabled:hover:border-primary/50"
                        )}
                    >
                        <span className={cn(
                            "grid h-8 w-8 shrink-0 place-items-center rounded-xl text-sm font-semibold",
                            isRight ? "bg-emerald-400 text-black" : isWrongPick ? "bg-red-400 text-black" : isSelected ? "bg-brand-gradient text-white" : "bg-muted text-muted-foreground"
                        )}>
                            {String.fromCharCode(65 + i)}
                        </span>
                        <span className="min-w-0 flex-1"><RichText text={option} compact /></span>
                        {isRight && <CheckCircle2 className="h-5 w-5 text-emerald-400" />}
                        {isWrongPick && <XCircle className="h-5 w-5 text-red-400" />}
                    </motion.button>
                )
            })}
        </div>
    )
}

export function ExplanationBox({ isCorrect, explanation, footer }: { isCorrect: boolean; explanation: string | null; footer?: React.ReactNode }) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className={cn("mt-5 rounded-2xl border p-4", isCorrect ? "border-emerald-400/40 bg-emerald-400/5" : "border-amber-400/40 bg-amber-400/5")}
        >
            <p className={cn("font-semibold", isCorrect ? "text-emerald-400" : "text-amber-300")}>
                {isCorrect ? "Correct!" : "Not quite."}
            </p>
            {explanation && (
                <p className="mt-2 flex gap-2 text-sm text-muted-foreground">
                    <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" /> {explanation}
                </p>
            )}
            {footer && <div className="mt-3 text-xs text-muted-foreground">{footer}</div>}
        </motion.div>
    )
}
