"use client"

import Link from "next/link"
import { motion } from "framer-motion"
import { ArrowRight, Check, Infinity as InfinityIcon, Sparkles, Zap } from "lucide-react"
import NavbarWrapper from "@/components/navbar-wrapper"
import Footer from "@/components/footer"
import { Button } from "@/components/ui/button"
import { Reveal } from "@/components/motion"
import { QuotaCard } from "@/components/quota"
import { useAuth } from "@/components/auth-context"
import { resetClock, useMyQuota, useSystemQuota } from "@/lib/quota"

const INCLUDED = [
  "3 AI-generated exams per day",
  "PDF and text input, Thai and English",
  "Verified answers and explanations",
  "Study summary for every AI exam",
  "Unlimited manual exams",
  "Unlimited practice attempts",
  "Public exam library",
  "MCP access for AI assistants",
]

export default function FreePlan() {
  const { isAuthenticated } = useAuth()
  const { quota } = useSystemQuota()
  const mine = useMyQuota(isAuthenticated)

  return (
    <div className="flex min-h-screen flex-col">
      <NavbarWrapper />
      <main className="flex-1 px-4 pb-10 pt-32">
        <div className="mx-auto max-w-5xl">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="text-center">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-primary">Free plan</p>
            <h1 className="text-4xl font-bold tracking-tight md:text-6xl">
              Everything, <span className="text-gradient">free</span>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground">
              BrainSiftAI no longer has paid plans. Everyone gets the full product, with a fair daily limit on AI generation so the shared quota lasts.
            </p>
          </motion.div>

          <div className="mt-14 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
            <Reveal className="relative overflow-hidden rounded-3xl border-gradient p-8">
              <div className="flex items-baseline gap-2">
                <span className="text-5xl font-bold">฿0</span>
                <span className="text-muted-foreground">forever</span>
              </div>
              <p className="mt-2 text-muted-foreground">No subscription. No credit card.</p>
              <ul className="mt-8 grid gap-3 sm:grid-cols-2">
                {INCLUDED.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-sm">
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-400/15 text-emerald-400"><Check className="h-3 w-3" /></span>
                    {item}
                  </li>
                ))}
              </ul>
              <Button size="lg" asChild className="mt-8 group">
                <Link href={isAuthenticated ? "/create-exam" : "/signup"}>
                  {isAuthenticated ? "Create an exam" : "Create a free account"}
                  <ArrowRight className="transition-transform group-hover:translate-x-1" />
                </Link>
              </Button>
            </Reveal>

            <div className="space-y-6">
              {mine.data ? (
                <Reveal delay={0.1}><QuotaCard user={mine.data.user} system={mine.data.system} /></Reveal>
              ) : (
                <Reveal delay={0.1} className="rounded-2xl border border-border/70 glass p-6">
                  <p className="text-sm text-muted-foreground">Platform AI quota today</p>
                  <p className="mt-1 text-3xl font-semibold">
                    {quota ? <>{quota.generations.estimatedRemaining} <span className="text-base font-normal text-muted-foreground">AI exams left</span></> : "–"}
                  </p>
                  {quota && <p className="mt-2 text-xs text-muted-foreground">Resets daily at {resetClock(quota.resetsAt)}.</p>}
                </Reveal>
              )}
              <Reveal delay={0.15} className="rounded-2xl border border-border/70 glass p-6">
                <div className="flex items-center gap-3">
                  <InfinityIcon className="h-6 w-6 text-primary" />
                  <h3 className="font-semibold">Early members are unlimited</h3>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  Accounts created before the free plan launched keep generating without a daily cap. Thank you for being here early.
                </p>
              </Reveal>
            </div>
          </div>

          <div className="mt-16 grid gap-5 md:grid-cols-3">
            {[
              { icon: Zap, title: "Why a daily limit?", text: "AI generation runs on a shared free quota that resets every day. Per-account limits keep it available for everyone." },
              { icon: Sparkles, title: "Failed runs are free", text: "If the AI is busy and a generation fails, it doesn't count towards your 3 for the day." },
              { icon: InfinityIcon, title: "Practice is unlimited", text: "Taking exams, reviewing answers and writing your own questions never count." },
            ].map((c, i) => (
              <Reveal key={c.title} delay={i * 0.08} className="rounded-2xl border border-border/70 glass p-6">
                <c.icon className="mb-3 h-6 w-6 text-primary" />
                <h3 className="font-semibold">{c.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{c.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}
