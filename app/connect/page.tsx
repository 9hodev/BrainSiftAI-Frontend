"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import toast from "react-hot-toast"
import { Check, Copy, Download, KeyRound, Loader2, Plug, Sparkles, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { AppPage } from "@/components/page-shell"
import { Field, Segmented, selectClass } from "@/components/form-bits"
import { useAuth } from "@/components/auth-context"
import axiosInstance from "@/lib/axios"
import { apiError } from "@/lib/study"
import { cn } from "@/lib/utils"

type Token = { id: string; name: string; prefix: string; scopes: string[]; lastUsedAt: string | null; expiresAt: string | null; revokedAt: string | null; createdAt: string }

const SCOPES = [
    { scope: "exam:read", label: "Read exams", hint: "Search public exams and open yours" },
    { scope: "exam:write", label: "Create and edit", hint: "Exams, questions and flashcard decks, including deleting your exams" },
    { scope: "attempt:write", label: "Practise", hint: "Submit answers and grade flashcards" },
    { scope: "stats:read", label: "Progress", hint: "Streak, today's plan, due cards and scores" },
    { scope: "exam:generate", label: "Platform AI", hint: "Generate exams with BrainSiftAI's AI (uses your daily limit)" },
]

const TOOLS = [
    { group: "Exams", names: ["search_public_exams", "list_my_exams", "get_exam", "create_exam", "add_questions", "update_question", "update_exam_settings", "delete_exam", "generate_exam_from_text", "get_generation_job"] },
    { group: "Practice", names: ["submit_attempt", "check_answer", "get_review_queue"] },
    { group: "Flashcards", names: ["create_flashcard_deck", "list_my_flashcard_decks", "get_flashcards_due", "review_flashcard"] },
    { group: "Progress", names: ["get_today_plan", "get_study_overview", "get_my_stats"] },
]

const PROMPTS = [
    "Make a 10-question exam from the notes in this folder and save it to BrainSiftAI.",
    "Quiz me on photosynthesis, one question at a time.",
    "Turn the new words in this article into a flashcard deck.",
    "What should I study today? Let's do my due flashcards here.",
]

type Client = "code" | "desktop" | "cursor"

function config(client: Client, url: string, token: string) {
    if (client === "code") {
        return `claude mcp add --transport http brainsift ${url} --header "Authorization: Bearer ${token}"`
    }
    if (client === "cursor") {
        return JSON.stringify({ mcpServers: { brainsift: { url, headers: { Authorization: `Bearer ${token}` } } } }, null, 2)
    }
    // Claude Desktop reaches a token-protected server through the mcp-remote bridge.
    const args = ["-y", "mcp-remote", url, "--header", "Authorization:${AUTH_HEADER}", ...(url.startsWith("http://") ? ["--allow-http"] : [])]
    return JSON.stringify({ mcpServers: { brainsift: { command: "npx", args, env: { AUTH_HEADER: `Bearer ${token}` } } } }, null, 2)
}

const WHERE: Record<Client, string> = {
    code: "Run in your terminal.",
    desktop: "Settings → Developer → Edit Config, paste into claude_desktop_config.json, then restart Claude. Needs Node.js.",
    cursor: "Paste into ~/.cursor/mcp.json (or .cursor/mcp.json in a project).",
}

function CopyBlock({ text, label }: { text: string; label: string }) {
    const [done, setDone] = useState(false)
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(text)
            setDone(true)
            setTimeout(() => setDone(false), 1500)
        } catch {
            toast.error("Could not copy. Select the text and copy it by hand.")
        }
    }
    return (
        <div className="relative rounded-2xl border border-white/10 bg-[#0b0b14]">
            <Button size="sm" variant="outline" className="absolute right-2 top-2" onClick={copy} aria-label={`Copy ${label}`}>
                {done ? <><Check /> Copied</> : <><Copy /> Copy</>}
            </Button>
            <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-all p-4 pr-28 font-mono text-[13px] leading-relaxed text-white/85">{text}</pre>
        </div>
    )
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
    return (
        <section className="rounded-3xl border border-border/70 glass p-6 md:p-8">
            <h2 className="mb-4 flex items-center gap-3 text-xl font-semibold">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-brand-gradient text-sm text-white">{n}</span>{title}
            </h2>
            {children}
        </section>
    )
}

export default function ConnectPage() {
    const { isAuthenticated, isLoading } = useAuth()
    const [tokens, setTokens] = useState<Token[] | null>(null)
    const [name, setName] = useState("Claude")
    const [days, setDays] = useState(90)
    const [scopes, setScopes] = useState<string[]>(["exam:read", "exam:write", "attempt:write", "stats:read"])
    const [secret, setSecret] = useState<string | null>(null)
    const [busy, setBusy] = useState(false)
    const [client, setClient] = useState<Client>("code")
    const [skill, setSkill] = useState("")

    const url = `${(axiosInstance.defaults.baseURL ?? "").replace(/\/$/, "")}/mcp`

    const load = useCallback(() => axiosInstance.get<Token[]>("/api/token").then((r) => setTokens(r.data)).catch(() => setTokens([])), [])
    useEffect(() => { if (isAuthenticated) load() }, [isAuthenticated, load])
    useEffect(() => { fetch("/brainsift-skill/SKILL.md").then((r) => (r.ok ? r.text() : "")).then(setSkill).catch(() => {}) }, [])

    const create = async () => {
        setBusy(true)
        try {
            const r = await axiosInstance.post<Token & { token: string }>("/api/token", { name, scopes, expiresInDays: days })
            setSecret(r.data.token)
            await load()
            toast.success("Token created. Copy the setup below now.")
        } catch (e) { toast.error(apiError(e)) } finally { setBusy(false) }
    }
    const revoke = async (t: Token) => {
        if (!confirm(`Revoke "${t.name}"? Anything using it stops working.`)) return
        try {
            await axiosInstance.delete(`/api/token/${t.id}`)
            if (secret?.startsWith(t.prefix)) setSecret(null)
            await load()
        } catch (e) { toast.error(apiError(e)) }
    }
    const active = tokens?.filter((t) => !t.revokedAt && (!t.expiresAt || new Date(t.expiresAt) > new Date())) ?? []

    return (
        <AppPage
            width="max-w-4xl"
            title={<>Connect your <span className="text-gradient">AI assistant</span></>}
            subtitle="BrainSiftAI speaks MCP: let Claude, Cursor or any MCP client make exams and flashcards, quiz you and track your progress."
        >
            <div className="space-y-6">
                <Step n={1} title="Create an access token">
                    {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : !isAuthenticated ? (
                        <div className="flex flex-wrap items-center gap-3">
                            <p className="text-muted-foreground">Log in to create a token.</p>
                            <Button asChild><Link href="/login?redirect=%2Fconnect"><KeyRound /> Log in</Link></Button>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            <div className="grid gap-3 sm:grid-cols-2">
                                <Field label="Name" hint="So you can tell tokens apart"><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} /></Field>
                                <Field label="Expires after">
                                    <select value={days} onChange={(e) => setDays(Number(e.target.value))} className={selectClass}>
                                        <option value={30}>30 days</option><option value={90}>90 days</option><option value={365}>1 year</option>
                                    </select>
                                </Field>
                            </div>
                            <div>
                                <p className="mb-2 text-sm font-medium">What it may do</p>
                                <div className="grid gap-2 sm:grid-cols-2">
                                    {SCOPES.map((s) => (
                                        <label key={s.scope} className={cn("flex cursor-pointer items-start gap-2 rounded-xl border px-3 py-2 text-sm", scopes.includes(s.scope) ? "border-primary bg-primary/10" : "border-border/70")}>
                                            <input type="checkbox" className="mt-1" checked={scopes.includes(s.scope)} onChange={(e) => setScopes(e.target.checked ? [...scopes, s.scope] : scopes.filter((x) => x !== s.scope))} />
                                            <span><span className="font-medium">{s.label}</span><span className="block text-xs text-muted-foreground">{s.hint}</span></span>
                                        </label>
                                    ))}
                                </div>
                            </div>
                            <Button onClick={create} disabled={busy || !name.trim() || scopes.length === 0}>{busy ? <Loader2 className="animate-spin" /> : <KeyRound />} Create token</Button>
                            {secret && (
                                <div className="space-y-2 rounded-2xl border border-amber-400/40 bg-amber-400/5 p-4">
                                    <p className="text-sm font-medium">Your token is shown only now. Treat it like a password.</p>
                                    <CopyBlock text={secret} label="token" />
                                </div>
                            )}
                            {active.length > 0 && (
                                <div className="space-y-2">
                                    <p className="text-sm font-medium">Active tokens</p>
                                    {active.map((t) => (
                                        <div key={t.id} className="flex items-center justify-between gap-3 rounded-xl border border-border/70 px-3 py-2 text-sm">
                                            <div className="min-w-0">
                                                <p className="truncate font-medium">{t.name} <span className="font-mono text-xs text-muted-foreground">{t.prefix}…</span></p>
                                                <p className="truncate text-xs text-muted-foreground">
                                                    {t.scopes.join(", ")} · {t.lastUsedAt ? `used ${new Date(t.lastUsedAt).toLocaleDateString()}` : "never used"}{t.expiresAt ? ` · expires ${new Date(t.expiresAt).toLocaleDateString()}` : ""}
                                                </p>
                                            </div>
                                            <Button size="sm" variant="ghost" className="text-red-400" onClick={() => revoke(t)}><Trash2 /> Revoke</Button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </Step>

                <Step n={2} title="Add the server to your app">
                    <Segmented className="mb-3" value={client} onChange={setClient} options={[{ value: "code", label: "Claude Code" }, { value: "desktop", label: "Claude Desktop" }, { value: "cursor", label: "Cursor" }]} />
                    <p className="mb-2 text-sm text-muted-foreground">{WHERE[client]}</p>
                    <CopyBlock text={config(client, url, secret ?? "bsk_YOUR_TOKEN")} label="configuration" />
                    <p className="mt-2 text-xs text-muted-foreground">
                        {secret ? "Your new token is already filled in." : "Create a token above and it is filled in for you."} Other MCP clients: Streamable HTTP at <span className="font-mono">{url}</span> with an <span className="font-mono">Authorization: Bearer</span> header.
                    </p>
                </Step>

                <Step n={3} title="Add the study skill (optional)">
                    <p className="mb-3 text-sm text-muted-foreground">
                        The server already describes its tools. This skill also teaches your assistant how to study well with them: quiz one question at a time, write good questions, and turn misses into flashcards.
                        For Claude Code, save it as <span className="font-mono">~/.claude/skills/brainsift/SKILL.md</span>.
                    </p>
                    <div className="mb-3 flex flex-wrap gap-2">
                        <Button asChild><a href="/brainsift-skill/SKILL.md" download="SKILL.md"><Download /> Download SKILL.md</a></Button>
                    </div>
                    {skill && (
                        <details className="rounded-2xl border border-border/70 p-4">
                            <summary className="cursor-pointer text-sm font-medium">View or copy the skill</summary>
                            <div className="mt-3"><CopyBlock text={skill} label="skill" /></div>
                        </details>
                    )}
                </Step>

                <section className="grid gap-6 md:grid-cols-2">
                    <div className="rounded-3xl border border-border/70 glass p-6">
                        <h2 className="mb-3 flex items-center gap-2 font-semibold"><Sparkles className="h-5 w-5 text-primary" /> Try saying</h2>
                        <ul className="space-y-2 text-sm">{PROMPTS.map((p) => <li key={p} className="rounded-xl bg-accent/50 px-3 py-2">“{p}”</li>)}</ul>
                    </div>
                    <div className="rounded-3xl border border-border/70 glass p-6">
                        <h2 className="mb-3 flex items-center gap-2 font-semibold"><Plug className="h-5 w-5 text-primary" /> What it can do</h2>
                        {TOOLS.map((g) => (
                            <div key={g.group} className="mb-3">
                                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{g.group}</p>
                                <div className="flex flex-wrap gap-1.5">{g.names.map((n) => <span key={n} className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px]">{n}</span>)}</div>
                            </div>
                        ))}
                    </div>
                </section>
            </div>
        </AppPage>
    )
}
