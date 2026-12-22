"use client"

import React from "react"
import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Copy, Share2, Check, Clock, Code2, EyeOff, Pencil, Plus, Trash2 } from "lucide-react"
import NavbarWrapper from "@/components/navbar-wrapper"
import Footer from "@/components/footer"
import toast, { Toaster } from "react-hot-toast"
import LoadingScreen from "@/components/loading-screen"
import { useAuth } from "@/components/auth-context"
import axiosInstance from "@/lib/axios"
import Summary from "@/components/summary"
import { AssignToClassroom } from "@/components/assign-to-classroom"
import { RichText } from "@/components/rich-text"
import { QuestionEditorDialog } from "@/components/question-editor"
import { ExamReports, VerifyCodeQuestions } from "@/components/exam-owner-tools"

// Use the same SummaryItem type as defined in the Summary component
type SummaryItem =
    | { text: string; type: 'heading' }
    | { text: string; type: 'paragraph' }
    | { type: 'list'; items: string[] }
    | { text: string; type: 'code'; language?: string };

type QuestionType = {
    questionText: string;
    options: string[];
    correctAnswer: number;
}

type PreviewQuestion = {
    id?: string;
    questionText: string;
    options: string[];
    correctAnswer?: number;
    type?: string;
    topic?: string | null;
    explanation?: string | null;
    codeSpec?: { language: "javascript" | "python"; starterCode: string; tests: { input: string; expected?: string; hidden: boolean }[]; solution?: string; unverified?: boolean };
}

type ExamData = {
    success: boolean;
    id: number;
    title: string;
    isPrivate: boolean;
    timer: number;
    tags: string[] | null;
    input: number;
    summary: SummaryItem[];
    questions: QuestionType[];
}

type Props = {
    params: Promise<{ id: string }>
}

export default function ExamPreview({ params }: Props) {
    const unwrappedParams = React.use(params);
    const { id } = unwrappedParams;

    const [examId, setExamId] = useState<string | null>(null)
    const [isPrivate, setIsPrivate] = useState(false)
    const [copied, setCopied] = useState(false)

    const [title, setTitle] = useState<string>("")
    const [examData, setExamData] = useState<ExamData | null>(null)
    const [timer, setTimer] = useState<boolean>(true)
    const [loading, setLoading] = useState<boolean>(true)
    const [savingPrivacy, setSavingPrivacy] = useState(false)
    const { user } = useAuth()
    const isOwner = Boolean(user && examData && (examData as any).userId === user.id)

    const [editorOpen, setEditorOpen] = useState(false)
    const [editing, setEditing] = useState<PreviewQuestion | null>(null)
    const [fullQuestions, setFullQuestions] = useState<PreviewQuestion[] | null>(null)

    // Owners get the full exam (answer keys, hidden tests); others see the public view.
    const loadFull = async () => {
        try {
            const r = await axiosInstance.get(`/api/exam/${id}/full`)
            setFullQuestions(r.data.questions)
        } catch {
            setFullQuestions(null)
        }
    }
    useEffect(() => { if (isOwner) loadFull() }, [isOwner])

    const questions: PreviewQuestion[] = fullQuestions ?? ((examData?.questions ?? []) as PreviewQuestion[])

    const deleteQuestion = async (questionId: string) => {
        if (!confirm("Delete this question? Past attempts keep their scores.")) return
        try {
            await axiosInstance.delete(`/api/exam/question`, { data: { id: questionId } })
            loadFull()
        } catch {
            toast.error("Could not delete the question", { position: 'bottom-right', style: { background: '#020817', color: '#fff' } })
        }
    }

    const togglePrivate = async (next: boolean) => {
        setIsPrivate(next)
        setSavingPrivacy(true)
        try {
            await axiosInstance.patch(`/api/exam`, { id, visibility: !next })
        } catch {
            setIsPrivate(!next)
            toast.error("Could not change who can see this exam", { position: 'bottom-right', style: { background: '#020817', color: '#fff' } })
        } finally {
            setSavingPrivacy(false)
        }
    }

    useEffect(() => {
        // Fetch the exam data using the ID from the URL
        const fetchData = async () => {
            try {
                setExamId(id);

                const response = await axiosInstance.get(`/api/exam/${id}`);
                const data = response.data;

                setExamData(data);
                // The API returns `visibility` (true = public).
                setIsPrivate(data.visibility === false);
                setTitle(data.title);
                setTimer(data.timer_minute);
                setLoading(false);
            } catch (error) {
                console.error("Error fetching exam data:", error);
                toast.error("Failed to load exam data", {
                    position: 'bottom-right',
                    style: {
                        background: '#020817',
                        color: '#fff',
                    },
                });
                setLoading(false);
            }
        };

        fetchData();
    }, [params]);

    if (loading) {
        return <LoadingScreen />
    }

    const copyShareLink = () => {
        const shareLink = `${window.location.origin}/exam/${examId}`
        navigator.clipboard.writeText(shareLink)
        setCopied(true)
        toast.success("Share link copied to clipboard!", {
            position: 'bottom-right',
            style: {
                background: '#020817',
                color: '#fff',
            },
        })
        setTimeout(() => setCopied(false), 2000)
    }

    // Render summary content based on its type
    const renderSummaryContent = () => {
        if (!examData?.summary) return null;

        return (
            <Summary content={examData.summary} />
        );
    };

    return (
        <div className="flex flex-col min-h-screen">
            <NavbarWrapper />
            <Toaster
                position="bottom-right"
                toastOptions={{
                    style: {
                        background: '#020817',
                        color: '#fff',
                    },
                }}
            />

            <main className="flex-1 container mx-auto max-w-4xl px-4 md:px-6 pb-8 pt-28">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
                        <p className="text-muted-foreground mt-1">Preview and configure your exam</p>
                    </div>
                    <div className="flex gap-4">
                        <Button variant="outline" onClick={copyShareLink}>
                            {copied ? (
                                <>
                                    <Check className="mr-2 h-4 w-4" /> Copied
                                </>
                            ) : (
                                <>
                                    <Share2 className="mr-2 h-4 w-4" /> Share
                                </>
                            )}
                        </Button>
                        <Button asChild>
                            <a href={`/exam/${examId}`}>Take Exam</a>
                        </Button>
                    </div>
                </div>

                <Card className="mb-8">
                    <CardHeader>
                        <CardTitle>Exam Settings</CardTitle>
                        <CardDescription>Configure how your exam will be shared</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div>
                            <Label htmlFor="exam-title">Exam Title</Label>
                            <Input id="exam-title" disabled defaultValue={title} className="mt-2" />
                        </div>

                        <div className="flex items-center space-x-2">
                            <Clock className="h-4 w-4 text-muted-foreground" />
                            <span className="text-sm text-muted-foreground">
                                Time limit: {timer ? timer + " minutes" : "Auto"}
                            </span>
                        </div>

                        {isOwner && (
                            <>
                                <div className="flex items-center justify-between">
                                    <div className="space-y-0.5">
                                        <Label htmlFor="private-exam">Private Exam</Label>
                                        <p className="text-sm text-muted-foreground">Only you, and students of classrooms you assign it to, can open it</p>
                                    </div>
                                    <Switch id="private-exam" checked={isPrivate} disabled={savingPrivacy} onCheckedChange={togglePrivate} />
                                </div>
                                <div className="border-t border-border/60 pt-5">
                                    <AssignToClassroom examId={id} />
                                </div>
                            </>
                        )}
                    </CardContent>
                </Card>

                <Tabs defaultValue="preview" className="w-full">
                    <TabsList className="mb-6">
                        <TabsTrigger value="preview">Exam Preview</TabsTrigger>
                        <TabsTrigger value="summary">Content Summary</TabsTrigger>
                    </TabsList>

                    <TabsContent value="preview">
                        <div className="space-y-6">
                            {isOwner && (
                                <div className="flex items-center justify-between rounded-2xl border border-dashed border-border p-4">
                                    <p className="text-sm text-muted-foreground">You own this exam: answer keys and hidden tests are visible to you only.</p>
                                    <Button size="sm" onClick={() => setEditorOpen(true)}><Plus /> Add question</Button>
                                </div>
                            )}
                            {isOwner && <ExamReports examId={id} />}
                            {isOwner && <VerifyCodeQuestions questions={questions} onDone={loadFull} />}
                            {questions.map((q, index) => (
                                <Card key={q.id ?? index}>
                                    <CardHeader className="pb-2">
                                        <div className="flex items-center justify-between gap-2">
                                            <CardTitle className="flex items-center gap-2 text-lg">
                                                Question {index + 1}
                                                {q.type === "code" && <span className="flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground"><Code2 className="h-3 w-3" /> {q.codeSpec?.language === "javascript" ? "JavaScript" : "Python"}</span>}
                                                {q.topic && <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">{q.topic}</span>}
                                            </CardTitle>
                                            {isOwner && q.id && (
                                                <div className="flex">
                                                    {/* Editing needs the owner's full view, or hidden outputs would be lost. */}
                                                    {fullQuestions && (
                                                        <Button variant="ghost" size="icon" aria-label="Edit question" onClick={() => setEditing(q)}>
                                                            <Pencil className="h-4 w-4" />
                                                        </Button>
                                                    )}
                                                    <Button variant="ghost" size="icon" aria-label="Delete question" onClick={() => deleteQuestion(q.id!)}>
                                                        <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                </div>
                                            )}
                                        </div>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        <RichText text={q.questionText} />
                                        {q.type === "code" && q.codeSpec ? (
                                            <div className="space-y-3">
                                                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Starter code</p>
                                                <RichText text={"```" + q.codeSpec.language + "\n" + (q.codeSpec.starterCode || "") + "\n```"} compact />
                                                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Tests ({q.codeSpec.tests.length})</p>
                                                <div className="grid gap-2 sm:grid-cols-2">
                                                    {q.codeSpec.tests.map((t, i) => (
                                                        <div key={i} className="rounded-xl border border-border/60 p-3 text-xs">
                                                            <p className="mb-1 flex items-center gap-1 text-muted-foreground">
                                                                {t.hidden ? <><EyeOff className="h-3 w-3" /> Hidden test {i + 1}</> : <>Example {i + 1}</>}
                                                            </p>
                                                            <pre className="whitespace-pre-wrap rounded bg-black/40 p-2 font-mono">{t.input || "(no input)"}</pre>
                                                            {t.expected !== undefined && <pre className="mt-1 whitespace-pre-wrap rounded bg-emerald-400/10 p-2 font-mono text-emerald-300">{t.expected}</pre>}
                                                        </div>
                                                    ))}
                                                </div>
                                                {q.codeSpec.solution && (
                                                    <details className="rounded-xl border border-border/60 p-3 text-sm">
                                                        <summary className="cursor-pointer text-muted-foreground">Reference solution (only you see this){q.codeSpec.unverified ? " · not verified yet" : ""}</summary>
                                                        <div className="mt-2"><RichText text={"```" + q.codeSpec.language + "\n" + q.codeSpec.solution + "\n```"} compact /></div>
                                                    </details>
                                                )}
                                            </div>
                                        ) : (
                                            <div className="space-y-2">
                                                {q.options.map((option, i) => {
                                                    const right = q.correctAnswer !== undefined && i === q.correctAnswer
                                                    return (
                                                        <div key={i} className={`flex items-start gap-3 rounded-xl border px-3 py-2 ${right ? "border-emerald-400/50 bg-emerald-400/10" : "border-border/60"}`}>
                                                            <span className="mt-0.5 text-sm font-semibold text-muted-foreground">{String.fromCharCode(65 + i)}</span>
                                                            <div className="min-w-0 flex-1"><RichText text={option} compact /></div>
                                                            {right && <Check className="h-4 w-4 shrink-0 text-emerald-400" />}
                                                        </div>
                                                    )
                                                })}
                                            </div>
                                        )}
                                        {q.explanation && <p className="text-sm text-muted-foreground">💡 {q.explanation}</p>}
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                        {isOwner && <QuestionEditorDialog examId={id} open={editorOpen} onOpenChange={setEditorOpen} onSaved={loadFull} />}
                        {isOwner && editing && <QuestionEditorDialog key={editing.id} examId={id} question={editing} open onOpenChange={(v) => !v && setEditing(null)} onSaved={loadFull} />}
                    </TabsContent>

                    <TabsContent value="summary">
                        <Card>
                            <CardHeader>
                                <CardTitle>Content Summary</CardTitle>
                                <CardDescription>AI-generated summary of your content</CardDescription>
                            </CardHeader>
                            <CardContent>
                                {renderSummaryContent()}
                            </CardContent>
                            <CardFooter>
                                <Button
                                    variant="outline"
                                    className="w-full"
                                    onClick={() => {
                                        // Convert the structured summary to text for copying
                                        const summaryText = examData?.summary
                                            .map(item => {
                                                if (item.type === "heading") return `## ${item.text}\n\n`;
                                                if (item.type === "paragraph") return `${item.text}\n\n`;
                                                if (item.type === "list" && item.items) {
                                                    return item.items.map(li => `• ${li}`).join('\n') + '\n\n';
                                                }
                                                if (item.type === "code") {
                                                    return `\`\`\`${item.language || ''}\n${item.text}\n\`\`\`\n\n`;
                                                }
                                                return '';
                                            })
                                            .join('') || "";

                                        navigator.clipboard.writeText(summaryText);
                                        toast.success("Summary copied to clipboard!", {
                                            position: 'bottom-right',
                                            style: {
                                                background: '#020817',
                                                color: '#fff',
                                            },
                                        });
                                    }}
                                >
                                    <Copy className="mr-2 h-4 w-4" /> Copy Summary
                                </Button>
                            </CardFooter>
                        </Card>
                    </TabsContent>
                </Tabs>
            </main>

            <Footer />
        </div>
    )
}
