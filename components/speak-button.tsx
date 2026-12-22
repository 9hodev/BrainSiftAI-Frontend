"use client"

import { useState } from "react"
import { Volume2 } from "lucide-react"
import { canSpeak, speak, type Accent } from "@/lib/speech"
import { cn } from "@/lib/utils"

/** Speaker icon that reads text aloud with the browser's voice. */
export function SpeakButton({ text, rate = 1, accent = "en-US", className, label }: { text: string; rate?: number; accent?: Accent; className?: string; label?: string }) {
    const [playing, setPlaying] = useState(false)
    if (!canSpeak()) return null
    return (
        <button
            type="button"
            onClick={async (e) => {
                e.stopPropagation()
                setPlaying(true)
                await speak(text, { rate, accent })
                setPlaying(false)
            }}
            className={cn("inline-flex items-center gap-1 rounded-full p-1.5 text-muted-foreground transition hover:bg-accent hover:text-foreground", playing && "text-primary", className)}
            aria-label={label ?? `Listen: ${text}`}
            title="Listen"
        >
            <Volume2 className={cn("h-4 w-4", playing && "animate-pulse")} />
            {label && <span className="text-xs">{label}</span>}
        </button>
    )
}
