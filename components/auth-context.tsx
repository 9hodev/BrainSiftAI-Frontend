"use client"

import { createContext, useContext, useState, useEffect, type ReactNode } from "react"

type User = {
    id: number;
    email: string
    name: string
    role: "user" | "admin" | "sadmin"
    plan: "free" | "pro" | "enterprise"
    isEmailVerified: boolean
    creditsRemaining: number;
    /** No daily generation limit (accounts from before the free plan). */
    unlimited?: boolean
    /** False for accounts created with Google that never set a password. */
    hasPassword?: boolean
    googleLinked?: boolean
    profile: {
        avatar?: string
        bio?: string
        joinedAt: string
        language?: string
        timezone?: string
    }
    token?: string
    refreshToken?: string
    profileUrl?: string
}

type AuthContextType = {
    user: User | null
    isAuthenticated: boolean
    isLoading: boolean
    login: (user: {
        id: number;
        email: string
        name: string
        token: string
        refreshToken?: string
        role: User["role"]
        plan: User["plan"]
        isEmailVerified: boolean
        creditsRemaining?: number;
        profileUrl?: string
        unlimited?: boolean
        hasPassword?: boolean
        googleLinked?: boolean
    }) => void
    /** Signs in from a login/signup/Google API response. */
    loginWithSession: (session: any) => void
    logout: () => void
    updateProfile: (profile: Partial<User["profile"]>) => void
    updateUser: (userData: Partial<Omit<User, "profile">>) => void
    getToken: () => string | null
    getRefreshToken: () => string | null
    updateToken: (token: string) => void
}
const AuthContext = createContext<AuthContextType>({
    user: null,
    isAuthenticated: false,
    isLoading: true,
    login: () => { },
    loginWithSession: () => { },
    logout: () => { },
    updateProfile: () => { },
    updateUser: () => { },
    getToken: () => null,
    getRefreshToken: () => null,
    updateToken: () => { },
})

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null)
    const [isLoading, setIsLoading] = useState(true)

    useEffect(() => {
        const storedUser = localStorage.getItem("user")
        if (storedUser) {
            try {
                setUser(JSON.parse(storedUser))
            } catch (error) {
                console.error("Failed to parse stored user:", error)
                localStorage.removeItem("user")
            }
        }
        setIsLoading(false)
    }, [])

    const login = ({
        id,
        email,
        name,
        token,
        refreshToken,
        role,
        plan,
        isEmailVerified,
        creditsRemaining,
        profileUrl,
        unlimited,
        hasPassword,
        googleLinked,
    }: {
        id: number;
        email: string
        name: string
        token: string
        refreshToken?: string
        role: User["role"]
        plan: User["plan"]
        isEmailVerified: boolean
        creditsRemaining?: number;
        profileUrl?: string
        unlimited?: boolean
        hasPassword?: boolean
        googleLinked?: boolean
    }) => {
        const completeUser: User = {
            id,
            email,
            name,
            token,
            refreshToken,
            role,
            plan,
            isEmailVerified,
            creditsRemaining: creditsRemaining ?? 0,
            unlimited: Boolean(unlimited),
            hasPassword: hasPassword ?? true,
            googleLinked: Boolean(googleLinked),
            profile: {
                avatar: profileUrl || "/placeholder.svg?height=200&width=200",
                bio: "",
                joinedAt: new Date().toISOString(),
                language: "english",
                timezone: "utc",
            },
        }

        setUser(completeUser)
        localStorage.setItem("user", JSON.stringify(completeUser))
    }

    const loginWithSession = (session: any) => login({
        id: session.id,
        email: session.email,
        name: session.username,
        token: session.token,
        refreshToken: session.refreshToken,
        role: session.role,
        plan: session.plan,
        isEmailVerified: session.isEmailVerified,
        profileUrl: session.profileUrl,
        creditsRemaining: session.creditsRemaining,
        unlimited: session.unlimited,
        hasPassword: session.hasPassword,
        googleLinked: session.googleLinked,
    })

    const updateProfile = (profileData: Partial<User["profile"]>) => {
        if (!user) return

        const updatedUser = {
            ...user,
            profile: {
                ...user.profile,
                ...profileData,
            },
        }

        setUser(updatedUser)
        localStorage.setItem("user", JSON.stringify(updatedUser))
    }

    const updateUser = (userData: Partial<Omit<User, "profile">>) => {
        if (!user) return

        const updatedUser = {
            ...user,
            ...userData,
        }

        setUser(updatedUser)
        localStorage.setItem("user", JSON.stringify(updatedUser))
    }

    const logout = () => {
        setUser(null)
        localStorage.removeItem("user")
    }

    const updateToken = (token: string) => {
        if (!user) return

        const updatedUser = {
            ...user,
            token,
        }

        setUser(updatedUser)
        localStorage.setItem("user", JSON.stringify(updatedUser))
    }

    return (
        <AuthContext.Provider
            value={{
                user,
                isAuthenticated: !!user,
                isLoading,
                login,
                loginWithSession,
                logout,
                updateProfile,
                updateUser,
                getToken: () => user?.token || null,
                getRefreshToken: () => user?.refreshToken || null,
                updateToken,
            }}
        >
            {children}
        </AuthContext.Provider>
    )
}

export const useAuth = () => useContext(AuthContext)
