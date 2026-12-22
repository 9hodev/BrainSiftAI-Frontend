"use client"

import { useEffect, useState } from "react"

/*
 * Browser speech: text-to-speech (speechSynthesis, all modern browsers) and
 * speech recognition (Chrome, Edge, Safari; not Firefox). Recognition in
 * Chrome sends audio to the browser vendor's service.
 */

export type Accent = "en-US" | "en-GB"

export function canSpeak() {
    return typeof window !== "undefined" && "speechSynthesis" in window
}

function pickVoice(accent: Accent): SpeechSynthesisVoice | undefined {
    const voices = window.speechSynthesis.getVoices().filter((v) => v.lang?.toLowerCase().startsWith("en"))
    const exact = voices.filter((v) => v.lang.replace("_", "-").toLowerCase() === accent.toLowerCase())
    const pool = exact.length ? exact : voices
    // Prefer natural/neural voices where the OS has them.
    return pool.find((v) => /natural|neural|premium|enhanced|google/i.test(v.name)) ?? pool[0]
}

/** Speaks text; resolves when done (or cancelled). onBoundary reports the char index being spoken. */
export function speak(text: string, opts: { rate?: number; accent?: Accent; onBoundary?: (charIndex: number) => void } = {}): Promise<void> {
    if (!canSpeak() || !text.trim()) return Promise.resolve()
    window.speechSynthesis.cancel()
    return new Promise((resolve) => {
        const u = new SpeechSynthesisUtterance(text)
        u.lang = opts.accent ?? "en-US"
        const voice = pickVoice(opts.accent ?? "en-US")
        if (voice) u.voice = voice
        u.rate = opts.rate ?? 1
        if (opts.onBoundary) u.onboundary = (e) => opts.onBoundary!(e.charIndex)
        u.onend = () => resolve()
        u.onerror = () => resolve()
        window.speechSynthesis.speak(u)
    })
}

export function stopSpeaking() {
    if (canSpeak()) window.speechSynthesis.cancel()
}

/** Voices load asynchronously in Chrome; re-render once they are there. */
export function useVoicesReady() {
    const [ready, setReady] = useState(false)
    useEffect(() => {
        if (!canSpeak()) return
        const check = () => setReady(window.speechSynthesis.getVoices().length > 0)
        check()
        window.speechSynthesis.addEventListener?.("voiceschanged", check)
        return () => window.speechSynthesis.removeEventListener?.("voiceschanged", check)
    }, [])
    return ready
}

function Recognition(): any {
    if (typeof window === "undefined") return null
    return (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null
}

export function canListen() {
    return Boolean(Recognition())
}

export type Listener = { stop: () => void; result: Promise<string> }

/** Listens for one utterance. onInterim streams partial text. */
export function listen(opts: { lang?: string; onInterim?: (text: string) => void } = {}): Listener {
    const R = Recognition()
    if (!R) return { stop: () => {}, result: Promise.reject(new Error("Speech recognition is not supported in this browser. Try Chrome or Edge, or type instead.")) }
    const rec = new R()
    rec.lang = opts.lang ?? "en-US"
    rec.interimResults = true
    rec.continuous = false
    rec.maxAlternatives = 1
    let finalText = ""
    const result = new Promise<string>((resolve, reject) => {
        rec.onresult = (e: any) => {
            let interim = ""
            for (let i = e.resultIndex; i < e.results.length; i++) {
                const t = e.results[i][0].transcript
                if (e.results[i].isFinal) finalText += t
                else interim += t
            }
            opts.onInterim?.((finalText + interim).trim())
        }
        rec.onerror = (e: any) => {
            if (e.error === "no-speech" || e.error === "aborted") resolve(finalText.trim())
            else if (e.error === "not-allowed") reject(new Error("Microphone access was blocked. Allow it in the browser's address bar."))
            else reject(new Error(`Speech recognition error: ${e.error}`))
        }
        rec.onend = () => resolve(finalText.trim())
    })
    rec.start()
    return { stop: () => rec.stop(), result }
}

// ---------------------------------------------------------------------------
// Word comparison (dictation, shadowing)
// ---------------------------------------------------------------------------

const NUMBER_WORDS: Record<string, string> = {
    zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10",
    eleven: "11", twelve: "12", fifteen: "15", twenty: "20", thirty: "30", fifty: "50", hundred: "100",
}

export function normalizeWord(w: string) {
    const clean = w.toLowerCase().replace(/[’']/g, "'").replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, "")
    return NUMBER_WORDS[clean] ?? clean
}

export function words(text: string) {
    return text.split(/\s+/).map((w) => w.trim()).filter(Boolean)
}

export type WordMark = { word: string; ok: boolean }

/**
 * Marks which target words appear, in order, in what was typed or said
 * (longest common subsequence), so one missed word does not shift the rest.
 */
export function compareWords(target: string, attempt: string): { marks: WordMark[]; correct: number; total: number } {
    const t = words(target)
    const tn = t.map(normalizeWord)
    const an = words(attempt).map(normalizeWord).filter(Boolean)
    const m = tn.length
    const n = an.length
    const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0))
    for (let i = m - 1; i >= 0; i--) {
        for (let j = n - 1; j >= 0; j--) {
            dp[i][j] = tn[i] && tn[i] === an[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
        }
    }
    const ok = new Array(m).fill(false)
    let i = 0
    let j = 0
    while (i < m && j < n) {
        if (tn[i] && tn[i] === an[j]) { ok[i] = true; i++; j++ }
        else if (dp[i + 1][j] >= dp[i][j + 1]) i++
        else j++
    }
    const counted = tn.map((w, k) => ({ w, k })).filter((x) => x.w)
    const marks = t.map((word, k) => ({ word, ok: !tn[k] || ok[k] }))
    return { marks, correct: counted.filter((x) => ok[x.k]).length, total: counted.length }
}
