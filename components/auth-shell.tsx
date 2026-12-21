"use client"

import { useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { motion } from "framer-motion"
import { CheckCircle2, Infinity as InfinityIcon, Lightbulb, ShieldCheck, Zap } from "lucide-react"
import NavbarWrapper from "@/components/navbar-wrapper"
import { SystemQuotaPill } from "@/components/quota"
import { useAuth } from "@/components/auth-context"
import axiosInstance from "@/lib/axios"

const POINTS = [
  { icon: Zap, text: "3 free AI exams every day" },
  { icon: ShieldCheck, text: "Every answer double-checked by a second AI" },
  { icon: Lightbulb, text: "Explanations for every question" },
  { icon: InfinityIcon, text: "Unlimited manual exams and practice" },
]

/** Split layout for login / signup: brand panel + form card. */
export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <>
      <NavbarWrapper />
      <main className="flex min-h-screen items-center px-4 pb-16 pt-28">
        <div className="mx-auto grid w-full max-w-5xl items-center gap-12 lg:grid-cols-2">
          <motion.aside
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="hidden lg:block"
          >
            <SystemQuotaPill className="mb-6" />
            <h2 className="text-4xl font-bold leading-tight tracking-tight">
              Study smarter with <span className="text-gradient">exams that teach</span>
            </h2>
            <ul className="mt-8 space-y-4">
              {POINTS.map((p, i) => (
                <motion.li
                  key={p.text}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.2 + i * 0.08 }}
                  className="flex items-center gap-3 text-muted-foreground"
                >
                  <span className="grid h-9 w-9 place-items-center rounded-xl border border-border/70 glass text-primary">
                    <p.icon className="h-4 w-4" />
                  </span>
                  {p.text}
                </motion.li>
              ))}
            </ul>
          </motion.aside>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="relative"
          >
            <div className="absolute -inset-4 -z-10 rounded-[2rem] bg-brand-gradient opacity-15 blur-2xl" />
            <div className="rounded-3xl border border-border/70 glass p-7 shadow-2xl md:p-9">
              <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
              <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
              <div className="mt-7">{children}</div>
            </div>
          </motion.div>
        </div>
      </main>
    </>
  )
}

/** Signs in with a Google credential and follows the ?redirect= parameter. */
export function useGoogleAuth() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { loginWithSession } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const signIn = async (credential: string) => {
    setBusy(true)
    setError(null)
    try {
      const { data } = await axiosInstance.post("/api/authentication/google", { credential })
      loginWithSession(data)
      router.push(searchParams.get("redirect") || (data.isNewUser ? "/create-exam" : "/dashboard"))
    } catch (err: any) {
      setError(err?.response?.data?.error_message?.[0] || "Google sign-in failed. Please try again.")
    } finally {
      setBusy(false)
    }
  }

  return { signIn, error, busy }
}

export function FormMessage({ kind, children }: { kind: "error" | "success"; children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      className={
        kind === "error"
          ? "mb-5 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          : "mb-5 flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-400"
      }
    >
      {kind === "success" && <CheckCircle2 className="h-4 w-4 shrink-0" />}
      {children}
    </motion.div>
  )
}
