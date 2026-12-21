"use client"

import type React from "react"
import { Suspense, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/components/auth-context"
import { AuthShell, FormMessage, useGoogleAuth } from "@/components/auth-shell"
import { GoogleSignInButton, OrDivider } from "@/components/google-sign-in"
import axiosInstance from "@/lib/axios"

function errorText(err: any): string {
  const data = err?.response?.data
  const msg = Array.isArray(data?.error_message) ? data.error_message[0] : data?.error_message || data?.error
  return msg || err?.message || String(err)
}

function LoginForm() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const router = useRouter()
  const searchParams = useSearchParams()
  const { loginWithSession } = useAuth()
  const google = useGoogleAuth()
  const redirect = searchParams.get("redirect")
  const resetSuccess = searchParams.get("reset") === "success"

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)
    try {
      if (!email || !password) throw new Error("Please fill in all fields")
      const { data } = await axiosInstance.post(`/api/authentication/login`, { usernameOrEmail: email, password })
      loginWithSession(data)
      router.push(redirect || "/dashboard")
    } catch (err: any) {
      setError(errorText(err))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AuthShell title="Welcome back" subtitle="Log in to keep practising where you left off.">
      {resetSuccess && <FormMessage kind="success">Your password has been reset. You can log in now.</FormMessage>}
      {(error || google.error) && <FormMessage kind="error">{error || google.error}</FormMessage>}

      <GoogleSignInButton onCredential={google.signIn} text="signin_with" divider={<OrDivider label="or with email" />} />

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email or username</Label>
          <Input id="email" autoComplete="username" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="h-11 rounded-xl" />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link href="/forgot-password" className="text-xs font-medium text-primary hover:underline">Forgot password?</Link>
          </div>
          <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-11 rounded-xl" />
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={isLoading || google.busy}>
          {isLoading || google.busy ? <><Loader2 className="animate-spin" /> Logging in…</> : "Log in"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        New to BrainSiftAI?{" "}
        <Link href={`/signup${redirect ? `?redirect=${encodeURIComponent(redirect)}` : ""}`} className="font-medium text-primary hover:underline">
          Create a free account
        </Link>
      </p>
    </AuthShell>
  )
}

export default function Login() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>}>
      <LoginForm />
    </Suspense>
  )
}
