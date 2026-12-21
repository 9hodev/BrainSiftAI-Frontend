"use client"

import type React from "react"
import { Suspense, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { useAuth } from "@/components/auth-context"
import { AuthShell, FormMessage, useGoogleAuth } from "@/components/auth-shell"
import { GoogleSignInButton, OrDivider } from "@/components/google-sign-in"
import axiosInstance from "@/lib/axios"

function errorText(err: any): string {
  const data = err?.response?.data
  const msg = Array.isArray(data?.error_message) ? data.error_message[0] : data?.error_message || data?.error
  return msg || err?.message || String(err)
}

function SignupForm() {
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [acceptTerms, setAcceptTerms] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const router = useRouter()
  const searchParams = useSearchParams()
  const { loginWithSession } = useAuth()
  const google = useGoogleAuth()
  const redirect = searchParams.get("redirect")

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)
    try {
      if (!name || !email || !password || !confirmPassword) throw new Error("Please fill in all fields")
      if (password.length < 8) throw new Error("Password must be at least 8 characters")
      if (password !== confirmPassword) throw new Error("Passwords do not match")
      if (!acceptTerms) throw new Error("You must accept the terms and conditions")

      const { data } = await axiosInstance.post(`/api/user/`, { username: name, password, email })
      loginWithSession(data)
      router.push(redirect || "/create-exam")
    } catch (err: any) {
      setError(errorText(err))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AuthShell title="Create your free account" subtitle="3 AI exams a day, unlimited practice. No credit card.">
      {(error || google.error) && <FormMessage kind="error">{error || google.error}</FormMessage>}

      <GoogleSignInButton onCredential={google.signIn} text="signup_with" divider={<OrDivider label="or with email" />} />

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="name">Username</Label>
          <Input id="name" autoComplete="username" placeholder="3–20 letters, numbers, - or _" value={name} onChange={(e) => setName(e.target.value)} className="h-11 rounded-xl" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="h-11 rounded-xl" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-11 rounded-xl" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm">Confirm</Label>
            <Input id="confirm" type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="h-11 rounded-xl" />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">At least 8 characters with upper- and lowercase letters, a number and a symbol.</p>
        <label className="flex items-start gap-3 text-sm text-muted-foreground">
          <Checkbox checked={acceptTerms} onCheckedChange={(v) => setAcceptTerms(v === true)} className="mt-0.5" />
          <span>
            I agree to the <Link href="/terms" className="text-primary hover:underline">Terms</Link> and{" "}
            <Link href="/privacy" className="text-primary hover:underline">Privacy Policy</Link>
          </span>
        </label>
        <Button type="submit" size="lg" className="w-full" disabled={isLoading || google.busy}>
          {isLoading || google.busy ? <><Loader2 className="animate-spin" /> Creating account…</> : "Create account"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href={`/login${redirect ? `?redirect=${encodeURIComponent(redirect)}` : ""}`} className="font-medium text-primary hover:underline">Log in</Link>
      </p>
    </AuthShell>
  )
}

export default function Signup() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>}>
      <SignupForm />
    </Suspense>
  )
}
