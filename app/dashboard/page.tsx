"use client"

import type React from "react"

import { useEffect, useState, useCallback, useRef } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { FileUp, Plus, BookOpen, Users, Loader2, Clock, Trophy, Calendar, Search, Filter, Sparkles } from "lucide-react"
import Link from "next/link"
import NavbarWrapper from "@/components/navbar-wrapper"
import Footer from "@/components/footer"
import { useAuth } from "@/components/auth-context"
import { QuotaCard } from "@/components/quota"
import { useMyQuota } from "@/lib/quota"
import axiosInstance from "@/lib/axios"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { UserPlus, X } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import toast, { Toaster } from "react-hot-toast"

type ExamType = {
    id: string
    title: string
    tags: string[]
    timer_minute: number
    visibility: boolean
    completions: number
    createdAt: string
    questionsCount: number
    creator: {
        id: number
        username: string
    }
}

type ExamHistoryType = {
    id: string
    examId: string
    examTitle: string
    score: number
    totalQuestions: number
    percentage: number
    completedAt: string
}

type ExamHistoryGroup = {
    examId: string
    examTitle: string
    attempts: ExamHistoryType[]
    totalAttempts: number
    bestScore: number
    averageScore: number
}

export default function Dashboard() {
    const { isAuthenticated, isLoading, user, getToken } = useAuth()
    const quota = useMyQuota(isAuthenticated)
    const router = useRouter()
    const [myExams, setMyExams] = useState<ExamType[]>([])
    const [examHistory, setExamHistory] = useState<ExamHistoryGroup[]>([])
    const [loadingExams, setLoadingExams] = useState(true)
    const [loadingHistory, setLoadingHistory] = useState(true)
    const [selectedExamHistory, setSelectedExamHistory] = useState<ExamHistoryGroup | null>(null)
    const [showHistoryDialog, setShowHistoryDialog] = useState(false)
    
    // Filter and search states
    const [searchTerm, setSearchTerm] = useState("")
    const [visibilityFilter, setVisibilityFilter] = useState<"all" | "public" | "private">("all")
    const [sortBy, setSortBy] = useState<"newest" | "oldest" | "completions">("newest")
    
    // Infinite scroll states
    const [pagination, setPagination] = useState({
        currentPage: 1,
        totalPages: 1,
        totalItems: 0,
        itemsPerPage: 10,
        hasNextPage: false,
        hasPreviousPage: false
    })
    const [isLoadingMore, setIsLoadingMore] = useState(false)
    const [hasMoreExams, setHasMoreExams] = useState(true)
    const [allLoadedExams, setAllLoadedExams] = useState<ExamType[]>([])
    const observerRef = useRef<IntersectionObserver | null>(null)
    const loadMoreRef = useRef<HTMLDivElement | null>(null)
    
    // Stats data
    const [stats, setStats] = useState({
        examsCreated: 0,
        examsCreatedThisMonth: 0,
        totalCompletions: 0,
        totalAttempts: 0
    })
    const [loadingStats, setLoadingStats] = useState(true)

    useEffect(() => {
        if (!isLoading && !isAuthenticated) {
            // Store current URL for redirect after login
            const currentPath = window.location.pathname
            router.push(`/login?redirect=${encodeURIComponent(currentPath)}`)
        }
    }, [isAuthenticated, isLoading, router])

    useEffect(() => {
        const fetchExams = async () => {
            if (!isAuthenticated || !user) return

            try {
                setLoadingExams(true)
                const response = await axiosInstance.get(`/api/exam/dashboard?page=1&limit=30`)
                // Handle the new response format with data array and pagination
                const examData = response.data.data || response.data
                setMyExams(examData)
                setAllLoadedExams(examData)
                
                // Handle pagination data
                if (response.data.pagination) {
                    setPagination(response.data.pagination)
                    setHasMoreExams(response.data.pagination.hasNextPage)
                } else {
                    setHasMoreExams(false)
                }
            } catch (error) {
                console.error("Failed to fetch exams:", error)
            } finally {
                setLoadingExams(false)
            }
        }

        if (isAuthenticated && user) {
            fetchExams()
        }
    }, [isAuthenticated, user, getToken])

    useEffect(() => {
        const fetchExamHistory = async () => {
            if (!isAuthenticated || !user) return

            try {
                setLoadingHistory(true)
                const response = await axiosInstance.get(`/api/exam/total_attempts`)
                const groupedHistory: ExamHistoryGroup[] = response.data.map((group: ExamHistoryGroup) => ({
                    ...group,
                    attempts: group.attempts.sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime())
                }))

                setExamHistory(groupedHistory)
            } catch (error) {
                console.error("Failed to fetch exam history:", error)
            } finally {
                setLoadingHistory(false)
            }
        }

        if (isAuthenticated && user) {
            fetchExamHistory()
        }
    }, [isAuthenticated, user])

    useEffect(() => {
        const fetchStats = async () => {
            if (!isAuthenticated || !user) return

            try {
                setLoadingStats(true)
                const response = await axiosInstance.get(`/api/exam/stats`)
                setStats(response.data)
            } catch (error) {
                console.error("Failed to fetch stats:", error)
            } finally {
                setLoadingStats(false)
            }
        }

        if (isAuthenticated && user) {
            fetchStats()
        }
    }, [isAuthenticated, user])

    // Load more exams for infinite scroll
    const loadMoreExams = useCallback(async () => {
        if (isLoadingMore || !hasMoreExams || !isAuthenticated || !user) return
        
        try {
            setIsLoadingMore(true)
            const nextPage = pagination.currentPage + 1
            const response = await axiosInstance.get(`/api/exam/dashboard?page=${nextPage}&limit=30`)
            const examData = response.data.data || response.data
            
            // Append new exams to existing ones
            setAllLoadedExams(prev => [...prev, ...examData])
            setMyExams(prev => [...prev, ...examData])
            
            if (response.data.pagination) {
                setPagination(response.data.pagination)
                setHasMoreExams(response.data.pagination.hasNextPage)
            } else {
                setHasMoreExams(false)
            }
            
        } catch (error) {
            console.error("Error loading more exams:", error)
        } finally {
            setIsLoadingMore(false)
        }
    }, [isLoadingMore, hasMoreExams, pagination.currentPage, isAuthenticated, user])

    // Setup Intersection Observer for infinite scroll
    useEffect(() => {
        if (loadMoreRef.current) {
            observerRef.current = new IntersectionObserver(
                (entries) => {
                    if (entries[0].isIntersecting && hasMoreExams && !isLoadingMore && !loadingExams) {
                        loadMoreExams()
                    }
                },
                { threshold: 0.1 }
            )
            
            observerRef.current.observe(loadMoreRef.current)
        }
        
        return () => {
            if (observerRef.current) {
                observerRef.current.disconnect()
            }
        }
    }, [loadMoreExams, hasMoreExams, isLoadingMore, loadingExams])

    // If still loading or not authenticated, don't render the dashboard
    if (isLoading || !isAuthenticated) {
        return null
    }

    const refreshExams = async () => {
        if (!isAuthenticated || !user) return

        try {
            const response = await axiosInstance.get(`/api/exam/dashboard?page=1&limit=30`)
            const examData = response.data.data || response.data
            setMyExams(examData)
            setAllLoadedExams(examData)
            
            if (response.data.pagination) {
                setPagination(response.data.pagination)
                setHasMoreExams(response.data.pagination.hasNextPage)
            } else {
                setHasMoreExams(false)
            }
        } catch (error) {
            console.error("Failed to fetch exams:", error)
        }
    }

    // Filter and sort exams (use allLoadedExams instead of myExams for filtering)
    const filteredAndSortedExams = (allLoadedExams || [])
        .filter((exam) => {
            // Search filter
            const matchesSearch = exam.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                exam.tags.some(tag => tag.toLowerCase().includes(searchTerm.toLowerCase()))
            
            // Visibility filter
            const matchesVisibility = visibilityFilter === "all" || 
                (visibilityFilter === "public" && exam.visibility) ||
                (visibilityFilter === "private" && !exam.visibility)
            
            return matchesSearch && matchesVisibility
        })
        .sort((a, b) => {
            switch (sortBy) {
                case "newest":
                    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
                case "oldest":
                    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
                case "completions":
                    return b.completions - a.completions
                default:
                    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            }
        })

    return (
        <div className="flex flex-col min-h-screen">
            <NavbarWrapper />

            <main className="flex-1 container mx-auto max-w-6xl px-4 md:px-6 pb-8 pt-28">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 gap-4">
                    <div>
                        <p className="text-sm text-muted-foreground">Welcome back{user?.name ? `, ${user.name}` : ""} 👋</p>
                        <h1 className="mt-1 text-3xl font-bold tracking-tight md:text-4xl">Your <span className="text-gradient">dashboard</span></h1>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Button asChild size="lg" variant="outline">
                            <Link href="/mock-exam">Mock exam builder</Link>
                        </Button>
                        <Button asChild size="lg">
                            <Link href="/create-exam"><Sparkles /> New AI exam</Link>
                        </Button>
                    </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-[1fr_340px] mb-8">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 content-start">
                    <StatsCard
                        title="Exams Created"
                        value={loadingStats ? "..." : stats.examsCreated.toString()}
                        description={loadingStats ? "Loading..." : `${stats.examsCreatedThisMonth} created this month`}
                        icon={<BookOpen className="h-5 w-5 text-muted-foreground" />}
                    />
                    <StatsCard
                        title="Total Completions"
                        value={loadingStats ? "..." : stats.totalCompletions.toString()}
                        description="Completions across all your exams"
                        icon={<FileUp className="h-5 w-5 text-muted-foreground" />}
                    />
                    <StatsCard
                        title="Total Attempts"
                        value={loadingStats ? "..." : stats.totalAttempts.toString()}
                        description="All exams you have attempted"
                        icon={<Users className="h-5 w-5 text-muted-foreground" />}
                    />
                </div>
                {quota.data ? <QuotaCard user={quota.data.user} system={quota.data.system} /> : <div className="h-56 animate-pulse rounded-2xl border border-border/70 glass" />}
                </div>

                <Tabs defaultValue="exams" className="w-full">                    <TabsList className="mb-6">
                    <TabsTrigger value="exams">My Exams</TabsTrigger>
                    <TabsTrigger value="history">My Attempts</TabsTrigger>
                </TabsList>

                    <TabsContent value="exams">
                        {/* Search and Filter Controls */}
                        <div className="mb-6 space-y-4">
                            <div className="flex flex-col sm:flex-row gap-4">
                                {/* Search */}
                                <div className="relative flex-1">
                                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        placeholder="Search exams by title or tags..."
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                        className="pl-10"
                                    />
                                </div>
                                
                                {/* Visibility Filter */}
                                <div className="min-w-[140px]">
                                    <Select value={visibilityFilter} onValueChange={(value: "all" | "public" | "private") => setVisibilityFilter(value)}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Filter by visibility" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All Exams</SelectItem>
                                            <SelectItem value="public">Public Only</SelectItem>
                                            <SelectItem value="private">Private Only</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                
                                {/* Sort Options */}
                                <div className="min-w-[160px]">
                                    <Select value={sortBy} onValueChange={(value: "newest" | "oldest" | "completions") => setSortBy(value)}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Sort by" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="newest">Newest</SelectItem>
                                            <SelectItem value="oldest">Oldest</SelectItem>
                                            <SelectItem value="completions">Most Completed</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                            
                            {/* Results count */}
                            <div className="text-sm text-muted-foreground">
                                Showing {filteredAndSortedExams.length} of {(allLoadedExams || []).length} exams
                                {searchTerm && ` for "${searchTerm}"`}
                                {pagination.totalItems > (allLoadedExams || []).length && (
                                    <span className="ml-1 text-xs">
                                        ({pagination.totalItems} total available)
                                    </span>
                                )}
                            </div>
                        </div>

                        {loadingExams ? (
                            <div className="flex justify-center items-center py-12">
                                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                <Link href="/create-exam">
                                    <Card className="bg-primary/5 border-dashed border-primary/20 hover:border-primary/50 transition-colors cursor-pointer">
                                        <CardHeader className="flex flex-col items-center justify-center pt-8">
                                            <div className="p-3 rounded-full bg-primary/10 mb-4">
                                                <Plus className="h-8 w-8 text-primary" />
                                            </div>
                                            <CardTitle className="text-center">Create New Exam</CardTitle>
                                        </CardHeader>
                                        <CardContent className="text-center pb-8">
                                            <p className="text-sm text-muted-foreground">Upload a PDF or enter text to generate an exam</p>
                                        </CardContent>
                                    </Card>
                                </Link>

                                {filteredAndSortedExams.length === 0 ? (
                                    <Card className="col-span-1 md:col-span-2 lg:col-span-2">
                                        <CardContent className="flex flex-col items-center justify-center py-12">
                                            {(allLoadedExams || []).length === 0 ? (
                                                <>
                                                    <p className="text-muted-foreground mb-4">You haven't created any exams yet</p>
                                                    <Button asChild>
                                                        <Link href="/create-exam">
                                                            <Plus className="mr-2 h-4 w-4" /> Create Your First Exam
                                                        </Link>
                                                    </Button>
                                                </>
                                            ) : (
                                                <>
                                                    <p className="text-muted-foreground mb-4">No exams match your search criteria</p>
                                                    <Button 
                                                        variant="outline" 
                                                        onClick={() => {
                                                            setSearchTerm("")
                                                            setVisibilityFilter("all")
                                                            setSortBy("newest")
                                                        }}
                                                    >
                                                        Clear Filters
                                                    </Button>
                                                </>
                                            )}
                                        </CardContent>
                                    </Card>
                                ) : (
                                    filteredAndSortedExams.map((exam) => (
                                        <ExamCard
                                            key={exam.id}
                                            title={exam.title}
                                            questions={exam.questionsCount}
                                            visibility={exam.visibility ? "public" : "private"}
                                            createdAt={exam.createdAt}
                                            id={exam.id}
                                            tags={exam.tags}
                                            onUpdate={refreshExams}
                                        />
                                    ))
                                )}
                                
                                {/* Infinite Scroll Loading Indicator for My Exams */}
                                {hasMoreExams && (
                                    <div ref={loadMoreRef} className="flex justify-center py-8">
                                        {isLoadingMore && (
                                            <div className="flex items-center space-x-2">
                                                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                                                <span className="text-muted-foreground">Loading more exams...</span>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </TabsContent>

                    <TabsContent value="history">
                        {loadingHistory ? (
                            <div className="flex justify-center items-center py-12">
                                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                            </div>
                        ) : examHistory.length === 0 ? (
                            <Card>
                                <CardContent className="flex flex-col items-center justify-center py-12">
                                    <Trophy className="h-12 w-12 text-muted-foreground mb-4" />
                                    <p className="text-muted-foreground mb-4">No exam history found</p>
                                    <p className="text-sm text-muted-foreground">Take some exams to see your history here</p>
                                </CardContent>
                            </Card>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {examHistory.map((examGroup) => (
                                    <ExamHistoryCard
                                        key={examGroup.examId}
                                        examGroup={examGroup}
                                        onClick={() => {
                                            setSelectedExamHistory(examGroup)
                                            setShowHistoryDialog(true)
                                        }}
                                    />
                                ))}
                            </div>
                        )}
                    </TabsContent>
                </Tabs>

                {/* Exam History Details Dialog */}
                <Dialog open={showHistoryDialog} onOpenChange={setShowHistoryDialog}>
                    <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
                        <DialogHeader>
                            <DialogTitle>{selectedExamHistory?.examTitle}</DialogTitle>
                            <DialogDescription>
                                Exam attempt history ({selectedExamHistory?.totalAttempts} attempts)
                            </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4">
                            {selectedExamHistory?.attempts.map((attempt, index) => (
                                <ExamAttemptCard key={attempt.id} attempt={attempt} attemptNumber={index + 1} />
                            ))}
                        </div>
                    </DialogContent>
                </Dialog>
            </main>

            <Footer />
            <Toaster />
        </div>
    )
}

function StatsCard({
    title,
    value,
    description,
    icon,
}: {
    title: string
    value: string
    description: string
    icon: React.ReactNode
}) {
    return (
        <Card className="group gap-3 transition-transform hover:-translate-y-0.5">
            <CardHeader className="flex flex-row items-center justify-between pb-0">
                <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
                <span className="rounded-lg bg-accent p-2 [&_svg]:text-accent-foreground">{icon}</span>
            </CardHeader>
            <CardContent>
                <div className="text-3xl font-bold tracking-tight">{value}</div>
                <p className="text-xs text-muted-foreground mt-1">{description}</p>
            </CardContent>
        </Card>
    )
}

function ExamCard({
    title,
    questions,
    visibility,
    createdAt,
    id,
    tags = [],
    onUpdate,
}: {
    title: string
    questions: number
    visibility: string
    createdAt: string
    id: string
    tags?: string[]
    onUpdate?: () => void
}) {
    const router = useRouter()
    const [showEditDialog, setShowEditDialog] = useState(false)
    const [examTitle, setExamTitle] = useState(title)
    const [examVisibility, setExamVisibility] = useState(visibility)
    const [examTags, setExamTags] = useState<string[]>(tags)
    const [newTag, setNewTag] = useState("")
    const [isSaving, setIsSaving] = useState(false)
    const [currentVisibility, setCurrentVisibility] = useState(visibility)
    const [isDeleting, setIsDeleting] = useState(false)
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

    const handleView = () => {
        router.push(`/exam/${id}`)
    }

    const handleEdit = () => {
        setShowEditDialog(true)
    }

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
        })
    }

    const handleSaveChanges = async () => {
        try {
            setIsSaving(true)

            const payload = {
                id: id,
                title: examTitle,
                visibility: examVisibility === "public",
                tags: examTags
            }

            await axiosInstance.patch(`/api/exam`, payload, {
                headers: {
                    'Content-Type': 'application/json'
                },
            })

            setCurrentVisibility(examVisibility)
            setShowEditDialog(false)

            // Update parent component's state
            if (onUpdate) {
                onUpdate()
            }

            toast.success("Exam updated successfully!", {
                position: 'bottom-right',
                style: {
                    background: '#020817',
                    color: '#fff',
                },
            })
        } catch (error) {
            console.error("Failed to update exam:", error)
            toast.error("Failed to update exam. Please try again.", {
                position: 'bottom-right',
                style: {
                    background: '#020817',
                    color: '#fff',
                },
            })
        } finally {
            setIsSaving(false)
        }
    }

    const handleAddTag = () => {
        if (newTag.trim() === "") return
        if (!examTags.includes(newTag.trim())) {
            setExamTags([...examTags, newTag.trim()])
            setNewTag("")
        }
    }

    const handleDeleteTag = (tagToDelete: string) => {
        setExamTags(examTags.filter(tag => tag !== tagToDelete))
    }

    const handleDeleteExam = async () => {
        try {
            setIsDeleting(true)
            
            await axiosInstance.delete(`/api/exam`, {
                data: { id },
                headers: {
                    'Content-Type': 'application/json'
                },
            })
            
            setShowEditDialog(false)
            
            // Update parent component's state
            if (onUpdate) {
                onUpdate()
            }
            
            toast.success("Exam deleted successfully!", {
                position: 'bottom-right',
                style: {
                    background: '#020817',
                    color: '#fff',
                },
            })
        } catch (error) {
            console.error("Failed to delete exam:", error)
            toast.error("Failed to delete exam. Please try again.", {
                position: 'bottom-right',
                style: {
                    background: '#020817',
                    color: '#fff',
                },
            })
        } finally {
            setIsDeleting(false)
            setShowDeleteConfirm(false)
        }
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle className="line-clamp-1">{title}</CardTitle>
                <CardDescription>Created on {formatDate(createdAt)}</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="flex items-center justify-between text-sm mb-2">
                    <span>{questions} questions</span>
                    <span className={`capitalize ${currentVisibility === "public" ? "text-green-500" : "text-amber-500"}`}>
                        {currentVisibility}
                    </span>
                </div>
                {tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                        {tags.map((tag) => (
                            <Badge key={tag} variant="secondary" className="text-xs">
                                {tag}
                            </Badge>
                        ))}
                    </div>
                )}
            </CardContent>
            <CardFooter className="flex justify-between">
                <Button variant="outline" size="sm" onClick={handleEdit}>
                    Edit
                </Button>
                <Button size="sm" onClick={handleView}>
                    Take Exam
                </Button>
            </CardFooter>

            {/* Edit Exam Dialog */}
            <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Edit Exam</DialogTitle>
                        <DialogDescription>Make changes to your exam settings</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="space-y-2">
                            <Label htmlFor="edit-title">Exam Title</Label>
                            <Input id="edit-title" value={examTitle} onChange={(e) => setExamTitle(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="edit-visibility">Visibility</Label>
                            <Select value={examVisibility} onValueChange={setExamVisibility}>
                                <SelectTrigger id="edit-visibility">
                                    <SelectValue placeholder="Select visibility" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="public">Public</SelectItem>
                                    <SelectItem value="private">Private</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="edit-tags">Tags</Label>
                            <div className="flex flex-wrap gap-2">
                                {examTags.map((tag) => (
                                    <Badge key={tag} variant="secondary" className="flex items-center gap-1">
                                        {tag}
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => handleDeleteTag(tag)}
                                            className="h-4 w-4 p-0"
                                        >
                                            <X className="h-4 w-4" />
                                        </Button>
                                    </Badge>
                                ))}
                                <Input
                                    id="edit-tags"
                                    value={newTag}
                                    onChange={(e) => setNewTag(e.target.value)}
                                    placeholder="Add a tag and press Enter"
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            handleAddTag();
                                        }
                                    }}
                                    disabled={isSaving}
                                />
                            </div>
                        </div>
                    </div>
                    <DialogFooter className="flex flex-col sm:flex-row sm:justify-between gap-2">
                        <div className="order-2 sm:order-1">
                            <Button 
                                variant="destructive" 
                                onClick={() => setShowDeleteConfirm(true)} 
                                disabled={isSaving || isDeleting}
                            >
                                {isDeleting ? (
                                    <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        Deleting...
                                    </>
                                ) : (
                                    "Delete Exam"
                                )}
                            </Button>
                        </div>
                        <div className="flex justify-end gap-2 order-1 sm:order-2">
                            <Button variant="outline" onClick={() => setShowEditDialog(false)} disabled={isSaving || isDeleting}>
                                Cancel
                            </Button>
                            <Button onClick={handleSaveChanges} disabled={isSaving || isDeleting}>
                                {isSaving ? (
                                    <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        Saving...
                                    </>
                                ) : (
                                    "Save Changes"
                                )}
                            </Button>
                        </div>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Delete Confirmation Dialog */}
            <Dialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Delete Exam</DialogTitle>
                        <DialogDescription>
                            Are you sure you want to delete this exam? This action cannot be undone.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="flex justify-end gap-2 mt-4">
                        <Button 
                            variant="outline" 
                            onClick={() => setShowDeleteConfirm(false)} 
                            disabled={isDeleting}
                        >
                            Cancel
                        </Button>
                        <Button 
                            variant="destructive" 
                            onClick={handleDeleteExam} 
                            disabled={isDeleting}
                        >
                            {isDeleting ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Deleting...
                                </>
                            ) : (
                                "Delete"
                            )}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </Card>
    )
}

function ExamHistoryCard({
    examGroup,
    onClick,
}: {
    examGroup: ExamHistoryGroup
    onClick: () => void
}) {
    const router = useRouter()

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
        })
    }

    const handleRetake = (e: React.MouseEvent) => {
        e.stopPropagation() // Prevent card click event
        router.push(`/exam/${examGroup.examId}`)
    }

    return (
        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={onClick}>
            <CardHeader>
                <CardTitle className="line-clamp-2 text-lg">{examGroup.examTitle}</CardTitle>

                <CardDescription>
                    Last attempt: {formatDate(examGroup.attempts[0]?.completedAt)}
                </CardDescription>
            </CardHeader>
            <CardContent>
                <div className="space-y-3">
                    <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Total Attempts</span>
                        <Badge variant="secondary">{examGroup.totalAttempts}</Badge>
                    </div>
                    <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Best Score</span>
                        <div className="flex items-center gap-2">
                            <span
                                className={`text-xs font-medium ${examGroup.bestScore >= 80
                                        ? "text-green-500"
                                        : examGroup.bestScore >= 60
                                            ? "text-yellow-500"
                                            : "text-red-500"
                                    }`}
                            >
                                {examGroup.bestScore}%
                            </span>
                        </div>
                    </div>
                    <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Average Score</span>
                        <div className="flex items-center gap-2">
                            <span className={`text-xs font-medium ${examGroup.averageScore >= 80
                                    ? "text-green-500"
                                    : examGroup.averageScore >= 60
                                        ? "text-yellow-500"
                                        : "text-red-500"
                                }`}
                            >
                                {examGroup.averageScore}%
                            </span>
                        </div>
                    </div>
                </div>
            </CardContent>
            <CardFooter className="pt-3">
                <Button
                    className="w-full"
                    variant="outline"
                    onClick={handleRetake}
                >
                    Retake
                </Button>
            </CardFooter>
        </Card>
    )
}

function ExamAttemptCard({
    attempt,
    attemptNumber,
}: {
    attempt: ExamHistoryType
    attemptNumber: number
}) {
    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        })
    }

    const getScoreBackground = (percentage: number) => {
        if (percentage >= 80) return "bg-green-500"
        if (percentage >= 60) return "bg-yellow-500"
        return "bg-red-500"
    }

    const getAttemptId = (id: string) => {
        return `${id.substring(0, 4)}...${id.substring(id.length - 4)}`
    }

    return (
        <Card>
            <CardContent>
                <div className="flex items-center justify-between">
                    <div className="space-y-2">
                        <div className="flex items-center gap-2">
                            <Badge variant="outline">#{getAttemptId(attempt.id)}</Badge>
                            <span className="text-sm text-muted-foreground">
                                {formatDate(attempt.completedAt)}
                            </span>
                            <Trophy className="h-4 w-4 text-muted-foreground" />
                            <span>{attempt.score}/{attempt.totalQuestions}</span>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <Badge className={`${getScoreBackground(attempt.percentage)}`}>
                            <span className={`text-lg font-bold`}>
                                {attempt.percentage}%
                            </span>
                        </Badge>
                    </div>
                </div>
            </CardContent>
        </Card>
    )
}

