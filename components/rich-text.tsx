"use client"

import { Fragment } from "react"
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter"
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism"
import { cn } from "@/lib/utils"

/*
 * Renders question text that may contain markdown code: fenced blocks
 * (```lang ... ```) become highlighted code boxes and `inline code` becomes
 * monospace. Everything else is plain text with line breaks kept.
 * No HTML is interpreted, so user content cannot inject markup.
 */

const FENCE = /```([\w+#-]*)[ \t]*\n?([\s\S]*?)```/g

function Inline({ text }: { text: string }) {
    // `code` and **bold**; code wins so ** inside code stays literal.
    // A line starting with #'s is a heading (AI-written tasks use them).
    const parts = text.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*|^#{1,6} [^\n]+$)/gm)
    return (
        <>
            {parts.map((part, i) =>
                part.startsWith("`") && part.endsWith("`") && part.length > 2 ? (
                    <code key={i} className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[0.9em] text-accent-foreground">{part.slice(1, -1)}</code>
                ) : part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
                    <strong key={i} className="font-semibold">{part.slice(2, -2)}</strong>
                ) : /^#{1,6} [^\n]+$/.test(part) ? (
                    <strong key={i} className="text-[1.1em] font-semibold"><Inline text={part.replace(/^#+ /, "")} /></strong>
                ) : (
                    <Fragment key={i}>{part}</Fragment>
                )
            )}
        </>
    )
}

export function RichText({ text, className, compact = false }: { text: string; className?: string; compact?: boolean }) {
    const blocks: { kind: "text" | "code"; content: string; lang?: string }[] = []
    let last = 0
    for (const match of text.matchAll(FENCE)) {
        if (match.index! > last) blocks.push({ kind: "text", content: text.slice(last, match.index) })
        blocks.push({ kind: "code", content: match[2].replace(/\n$/, ""), lang: match[1] || "text" })
        last = match.index! + match[0].length
    }
    if (last < text.length) blocks.push({ kind: "text", content: text.slice(last) })

    return (
        <div className={cn("space-y-3", className)}>
            {blocks.map((b, i) =>
                b.kind === "code" ? (
                    <div key={i} className="overflow-hidden rounded-xl border border-border/70 text-left text-sm font-normal" onClick={(e) => e.stopPropagation()}>
                        {!compact && <div className="border-b border-white/10 bg-[#21252b] px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-white/50">{b.lang}</div>}
                        <SyntaxHighlighter
                            language={b.lang === "js" ? "javascript" : b.lang === "py" ? "python" : b.lang}
                            style={oneDark}
                            customStyle={{ margin: 0, padding: "0.85rem 1rem", background: "#282c34", fontSize: "0.85rem" }}
                            wrapLongLines
                        >
                            {b.content}
                        </SyntaxHighlighter>
                    </div>
                ) : b.content.trim() ? (
                    <p key={i} className="whitespace-pre-wrap"><Inline text={b.content.replace(/^\n+|\n+$/g, "")} /></p>
                ) : null
            )}
        </div>
    )
}

/** True when the text contains a fenced code block (used to pick layouts). */
export const hasCodeBlock = (text: string) => /```[\s\S]*?```/.test(text)
