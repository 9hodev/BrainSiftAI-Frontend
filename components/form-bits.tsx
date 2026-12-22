"use client"

import { cn } from "@/lib/utils"
import { CEFR_LEVELS } from "@/lib/study"

export const selectClass = "h-10 w-full rounded-xl border border-input bg-background/60 px-3 text-sm outline-none focus:border-primary"

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
    return (
        <label className={cn("block space-y-1.5", className)}>
            <span className="text-sm font-medium">{label}</span>
            {children}
            {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
        </label>
    )
}

export function LevelSelect({ value, onChange, includeAll, className }: { value: string; onChange: (v: string) => void; includeAll?: boolean; className?: string }) {
    return (
        <select value={value} onChange={(e) => onChange(e.target.value)} className={cn(selectClass, className)}>
            {includeAll && <option value="">All levels</option>}
            {CEFR_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
    )
}

/** Segmented control. */
export function Segmented<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: React.ReactNode }[]; className?: string }) {
    return (
        <div className={cn("inline-flex flex-wrap gap-1 rounded-xl border border-border/70 bg-background/40 p-1", className)}>
            {options.map((o) => (
                <button
                    key={o.value}
                    type="button"
                    onClick={() => onChange(o.value)}
                    className={cn("rounded-lg px-3 py-1.5 text-sm font-medium transition", value === o.value ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:text-foreground")}
                >
                    {o.label}
                </button>
            ))}
        </div>
    )
}
