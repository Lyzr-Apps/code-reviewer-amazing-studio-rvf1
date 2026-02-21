'use client'

import React, { useState, useCallback, useMemo } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Progress } from '@/components/ui/progress'
import { VscCode, VscSymbolFile, VscShield, VscWarning, VscLightbulb, VscSearch, VscGear, VscCheck, VscError, VscInfo, VscChevronDown, VscChevronRight, VscDebugRestart, VscBracketDot, VscClose } from 'react-icons/vsc'
import { FiAlertTriangle, FiAlertCircle, FiInfo, FiCheckCircle, FiCopy, FiTrash2, FiZap, FiTarget, FiThumbsUp, FiCode, FiLoader, FiChevronDown, FiChevronUp } from 'react-icons/fi'
import { HiOutlineSparkles } from 'react-icons/hi'

// ─── Constants ────────────────────────────────────────────────────────────────

const AGENT_ID = '69994bc3f43190cdde8495c3'

const LANGUAGES = [
  'JavaScript', 'TypeScript', 'Python', 'Java', 'Go', 'Rust',
  'C++', 'C#', 'Ruby', 'PHP', 'Swift', 'Kotlin'
]

const CATEGORY_FILTERS = ['all', 'bug', 'security', 'performance', 'architecture', 'quality']

const SAMPLE_SNIPPETS = [
  {
    name: 'JavaScript - Auth Issues',
    language: 'javascript',
    code: `// User authentication handler
function authenticateUser(username, password) {
  const query = "SELECT * FROM users WHERE username='" + username + "' AND password='" + password + "'";
  const user = db.query(query);

  if (user) {
    const token = username + "_" + Date.now();
    localStorage.setItem("auth_token", token);
    return { success: true, token: token };
  }

  return { success: false };
}

function getUserData(userId) {
  var data = null;
  fetch("/api/users/" + userId)
    .then(res => res.json())
    .then(json => { data = json; });
  return data; // Returns before fetch completes
}

function processItems(items) {
  for (var i = 0; i < items.length; i++) {
    setTimeout(function() {
      console.log(items[i]); // Closure bug with var
    }, 1000);
  }
}

eval(userInput); // Dangerous eval`
  },
  {
    name: 'Python - Performance Issues',
    language: 'python',
    code: `import pickle
import os

class DataProcessor:
    def __init__(self):
        self.cache = {}

    def load_data(self, filename):
        # Insecure deserialization
        with open(filename, 'rb') as f:
            return pickle.load(f)

    def process_list(self, items):
        result = []
        for item in items:
            if item not in result:  # O(n^2) lookup
                result.append(item)
        return result

    def read_file(self, path):
        # Path traversal vulnerability
        content = open("/data/" + path).read()
        return content

    def execute_command(self, cmd):
        # Command injection
        os.system("echo " + cmd)

    def calculate(self, numbers):
        total = 0
        for n in numbers:
            total = total + n  # Could use sum()
        avg = total / len(numbers)  # ZeroDivisionError
        return avg

    def find_duplicates(self, lst):
        duplicates = []
        for i in range(len(lst)):
            for j in range(len(lst)):
                if i != j and lst[i] == lst[j]:
                    duplicates.append(lst[i])
        return duplicates  # O(n^2) and has duplicates itself`
  },
  {
    name: 'TypeScript - Architecture Issues',
    language: 'typescript',
    code: `// God class - does too many things
class AppManager {
  private db: any;
  private cache: Map<string, any> = new Map();
  private logger: any;

  async getUser(id: string): Promise<any> {
    // No type safety with 'any'
    const user = await this.db.query(\`SELECT * FROM users WHERE id = \${id}\`);
    return user;
  }

  sendEmail(to: string, subject: string, body: string) {
    // Synchronous email in a class that manages everything
    const smtp = require('nodemailer'); // require in TS
    smtp.send({ to, subject, body });
  }

  validatePassword(password: string): boolean {
    return password.length > 3; // Weak validation
  }

  async processPayment(amount: number, card: string) {
    // Sensitive data logged
    console.log("Processing payment:", card, amount);
    // No error handling
    const result = await fetch("http://payment-api.com/charge", {
      method: "POST",
      body: JSON.stringify({ amount, card })
    });
    return result.json();
  }

  calculateTax(amount: number): number {
    // Magic numbers
    if (amount > 10000) return amount * 0.25;
    if (amount > 5000) return amount * 0.2;
    return amount * 0.15;
  }

  // Unused method
  private legacySync() {
    while(true) {
      // Infinite loop risk
    }
  }
}`
  }
]

// ─── Types ────────────────────────────────────────────────────────────────────

interface ReviewIssue {
  severity: string
  category: string
  title: string
  description: string
  location: string
  suggestion: string
}

interface SeverityCounts {
  critical: number
  high: number
  medium: number
  low: number
  info: number
}

interface ReviewData {
  overall_score: number
  summary: string
  issues: ReviewIssue[]
  severity_counts: SeverityCounts
  top_priorities: string[]
  positive_aspects: string[]
  language_detected: string
}

// ─── Sample Data ──────────────────────────────────────────────────────────────

const SAMPLE_REVIEW_DATA: ReviewData = {
  overall_score: 42,
  summary: "The code has several critical security vulnerabilities including SQL injection, eval usage, and closure-related bugs. Immediate remediation is recommended for the authentication handler. The async pattern in getUserData is fundamentally broken and will always return null.",
  issues: [
    {
      severity: "critical",
      category: "security",
      title: "SQL Injection Vulnerability",
      description: "User input is directly concatenated into SQL query string without any sanitization or parameterization, allowing attackers to execute arbitrary SQL commands.",
      location: "authenticateUser() - line 3: const query = \"SELECT * FROM users WHERE...\"",
      suggestion: "Use parameterized queries: db.query('SELECT * FROM users WHERE username = ? AND password = ?', [username, hashedPassword])"
    },
    {
      severity: "critical",
      category: "security",
      title: "Dangerous eval() Usage",
      description: "eval() executes arbitrary code from user input, enabling Remote Code Execution (RCE) attacks.",
      location: "Line 25: eval(userInput)",
      suggestion: "Remove eval() entirely. Use JSON.parse() for data parsing or a safe expression evaluator library if calculation is needed."
    },
    {
      severity: "high",
      category: "bug",
      title: "Async Data Return Bug",
      description: "getUserData() returns data before the fetch promise resolves. The function will always return null because the assignment happens asynchronously.",
      location: "getUserData() - return data statement executes before fetch completes",
      suggestion: "Make the function async and await the fetch: async function getUserData(userId) { const res = await fetch(...); return res.json(); }"
    },
    {
      severity: "high",
      category: "bug",
      title: "Closure Bug with var in Loop",
      description: "Using var in a for loop with setTimeout causes all callbacks to reference the same variable i, which will be items.length by the time they execute.",
      location: "processItems() - setTimeout callback references loop var i",
      suggestion: "Use let instead of var: for (let i = 0; i < items.length; i++) { ... }"
    },
    {
      severity: "medium",
      category: "security",
      title: "Insecure Token Generation",
      description: "Auth tokens are generated by simple string concatenation of username and timestamp, making them predictable and easily forgeable.",
      location: "authenticateUser() - const token = username + '_' + Date.now()",
      suggestion: "Use a cryptographically secure token: const token = crypto.randomUUID() or use JWT with proper signing."
    },
    {
      severity: "low",
      category: "quality",
      title: "Using var Instead of const/let",
      description: "The code uses var for variable declarations which has function-level scoping and can lead to bugs.",
      location: "getUserData() - var data = null",
      suggestion: "Replace var with const or let for block-scoping and better code clarity."
    },
    {
      severity: "info",
      category: "quality",
      title: "Missing Error Handling",
      description: "Fetch calls lack .catch() handlers and there is no try-catch around database operations.",
      location: "getUserData() and authenticateUser()",
      suggestion: "Add try-catch blocks and .catch() handlers for all async operations to handle network failures gracefully."
    }
  ],
  severity_counts: { critical: 2, high: 2, medium: 1, low: 1, info: 1 },
  top_priorities: [
    "Fix SQL injection in authenticateUser() by using parameterized queries immediately",
    "Remove eval(userInput) and replace with safe alternative",
    "Rewrite getUserData() as async/await to fix the null return bug"
  ],
  positive_aspects: [
    "Functions have clear, descriptive names indicating their purpose",
    "Return values follow a consistent { success, data } pattern",
    "Code is organized into separate functions with single responsibilities"
  ],
  language_detected: "JavaScript"
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

function getScoreColor(score: number): string {
  if (score >= 90) return '#22c55e'
  if (score >= 70) return '#3b82f6'
  if (score >= 50) return '#eab308'
  return '#ef4444'
}

function getScoreLabel(score: number): string {
  if (score >= 90) return 'Excellent'
  if (score >= 70) return 'Good'
  if (score >= 50) return 'Needs Improvement'
  return 'Critical Issues'
}

function getScoreBgClass(score: number): string {
  if (score >= 90) return 'bg-green-500/10 border-green-500/30'
  if (score >= 70) return 'bg-blue-500/10 border-blue-500/30'
  if (score >= 50) return 'bg-yellow-500/10 border-yellow-500/30'
  return 'bg-red-500/10 border-red-500/30'
}

function getScoreTextClass(score: number): string {
  if (score >= 90) return 'text-green-400'
  if (score >= 70) return 'text-blue-400'
  if (score >= 50) return 'text-yellow-400'
  return 'text-red-400'
}

function getSeverityConfig(severity: string) {
  switch (severity?.toLowerCase()) {
    case 'critical': return { color: 'bg-red-500/20 text-red-400 border-red-500/30', icon: VscError, dotColor: 'bg-red-500' }
    case 'high': return { color: 'bg-orange-500/20 text-orange-400 border-orange-500/30', icon: FiAlertTriangle, dotColor: 'bg-orange-500' }
    case 'medium': return { color: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30', icon: FiAlertCircle, dotColor: 'bg-yellow-500' }
    case 'low': return { color: 'bg-blue-500/20 text-blue-400 border-blue-500/30', icon: FiInfo, dotColor: 'bg-blue-500' }
    case 'info': return { color: 'bg-gray-500/20 text-gray-400 border-gray-500/30', icon: VscInfo, dotColor: 'bg-gray-500' }
    default: return { color: 'bg-gray-500/20 text-gray-400 border-gray-500/30', icon: VscInfo, dotColor: 'bg-gray-500' }
  }
}

function getCategoryConfig(category: string) {
  switch (category?.toLowerCase()) {
    case 'bug': return { color: 'bg-red-900/40 text-red-300 border-red-700/40', label: 'Bug', icon: VscError }
    case 'security': return { color: 'bg-purple-900/40 text-purple-300 border-purple-700/40', label: 'Security', icon: VscShield }
    case 'performance': return { color: 'bg-amber-900/40 text-amber-300 border-amber-700/40', label: 'Performance', icon: FiZap }
    case 'architecture': return { color: 'bg-cyan-900/40 text-cyan-300 border-cyan-700/40', label: 'Architecture', icon: VscBracketDot }
    case 'quality': return { color: 'bg-teal-900/40 text-teal-300 border-teal-700/40', label: 'Quality', icon: VscLightbulb }
    default: return { color: 'bg-gray-900/40 text-gray-300 border-gray-700/40', label: category ?? 'Unknown', icon: VscInfo }
  }
}

// ─── Sub-Components ───────────────────────────────────────────────────────────

function ScoreRing({ score }: { score: number }) {
  const radius = 58
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (score / 100) * circumference
  const color = getScoreColor(score)

  return (
    <div className="relative flex items-center justify-center">
      <svg width="140" height="140" viewBox="0 0 140 140">
        <circle cx="70" cy="70" r={radius} fill="none" stroke="#1e293b" strokeWidth="8" />
        <circle
          cx="70" cy="70" r={radius} fill="none"
          stroke={color} strokeWidth="8" strokeLinecap="round"
          strokeDasharray={circumference} strokeDashoffset={offset}
          transform="rotate(-90 70 70)"
          className="transition-all duration-1000 ease-out"
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="text-3xl font-bold text-gray-100">{score}</span>
        <span className="text-xs text-gray-400">/100</span>
      </div>
    </div>
  )
}

function SeverityPill({ label, count, severity }: { label: string; count: number; severity: string }) {
  const config = getSeverityConfig(severity)
  return (
    <div className={cn("flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-medium", config.color)}>
      <span className={cn("w-2 h-2 rounded-full", config.dotColor)} />
      <span>{label}</span>
      <span className="font-bold">{count ?? 0}</span>
    </div>
  )
}

function IssueCard({ issue }: { issue: ReviewIssue }) {
  const [expanded, setExpanded] = useState(false)
  const severityCfg = getSeverityConfig(issue?.severity)
  const categoryCfg = getCategoryConfig(issue?.category)
  const SeverityIcon = severityCfg.icon
  const CategoryIcon = categoryCfg.icon

  return (
    <Collapsible open={expanded} onOpenChange={setExpanded}>
      <div className="border border-gray-800 rounded-lg bg-gray-900/60 hover:bg-gray-900/80 transition-colors">
        <CollapsibleTrigger asChild>
          <button className="w-full text-left px-4 py-3 flex items-start gap-3">
            <div className="mt-0.5">
              <SeverityIcon className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium border", severityCfg.color)}>
                  {issue?.severity?.toUpperCase() ?? 'UNKNOWN'}
                </span>
                <span className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium border", categoryCfg.color)}>
                  <CategoryIcon className="w-3 h-3" />
                  {categoryCfg.label}
                </span>
              </div>
              <h4 className="font-semibold text-sm text-gray-100">{issue?.title ?? 'Untitled Issue'}</h4>
            </div>
            <div className="mt-1 text-gray-500">
              {expanded ? <FiChevronUp className="w-4 h-4" /> : <FiChevronDown className="w-4 h-4" />}
            </div>
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="px-4 pb-4 pt-0 space-y-3 border-t border-gray-800/60 mt-0">
            <div className="pt-3">
              <p className="text-sm text-gray-300 leading-relaxed">{issue?.description ?? ''}</p>
            </div>
            {issue?.location && (
              <div className="flex items-start gap-2">
                <VscSymbolFile className="w-4 h-4 text-gray-500 mt-0.5 shrink-0" />
                <code className="text-xs font-mono text-cyan-400 bg-cyan-500/5 px-2 py-1 rounded border border-cyan-500/10 break-all">{issue.location}</code>
              </div>
            )}
            {issue?.suggestion && (
              <div className="bg-green-500/5 border border-green-500/15 rounded-lg p-3">
                <div className="flex items-center gap-2 mb-1.5">
                  <VscLightbulb className="w-4 h-4 text-green-400" />
                  <span className="text-xs font-semibold text-green-400 uppercase tracking-wide">Suggestion</span>
                </div>
                <p className="text-sm text-gray-300 leading-relaxed">{issue.suggestion}</p>
              </div>
            )}
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  )
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
      <div className="w-20 h-20 rounded-2xl bg-gray-800/60 border border-gray-700/50 flex items-center justify-center mb-6">
        <VscSearch className="w-10 h-10 text-gray-500" />
      </div>
      <h3 className="text-lg font-semibold text-gray-200 mb-2">Ready to Review Your Code</h3>
      <p className="text-sm text-gray-400 mb-8 max-w-sm">
        Paste your code in the editor on the left and click Analyze to receive a comprehensive code review.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md w-full">
        {[
          { icon: VscError, label: 'Bug Detection', desc: 'Find logic errors and edge cases' },
          { icon: VscShield, label: 'Security Audit', desc: 'Identify vulnerabilities and risks' },
          { icon: FiZap, label: 'Performance', desc: 'Spot bottlenecks and inefficiencies' },
          { icon: VscBracketDot, label: 'Architecture', desc: 'Review patterns and structure' },
        ].map((feature) => (
          <div key={feature.label} className="flex items-start gap-3 text-left p-3 rounded-lg bg-gray-800/30 border border-gray-800/60">
            <feature.icon className="w-5 h-5 text-cyan-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium text-gray-200">{feature.label}</p>
              <p className="text-xs text-gray-500">{feature.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function LoadingState() {
  return (
    <div className="flex flex-col items-center justify-center py-20 px-6">
      <div className="relative mb-8">
        <div className="w-20 h-20 rounded-full border-2 border-gray-700 flex items-center justify-center">
          <VscCode className="w-8 h-8 text-cyan-400" />
        </div>
        <div className="absolute inset-0 w-20 h-20 rounded-full border-2 border-transparent border-t-cyan-400 animate-spin" />
      </div>
      <h3 className="text-lg font-semibold text-gray-200 mb-2">Analyzing Your Code</h3>
      <p className="text-sm text-gray-400 mb-6">Scanning for bugs, security issues, and optimization opportunities...</p>
      <div className="w-64">
        <Progress value={undefined} className="h-1.5 bg-gray-800" />
      </div>
    </div>
  )
}

function AgentStatusBar({ activeAgentId, loading }: { activeAgentId: string | null; loading: boolean }) {
  return (
    <div className="border-t border-gray-800 bg-gray-950/80 px-4 py-2.5">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <VscGear className="w-3.5 h-3.5 text-gray-500" />
            <span className="text-xs text-gray-500 font-medium">Agent</span>
          </div>
          <Separator orientation="vertical" className="h-4 bg-gray-800" />
          <div className="flex items-center gap-2">
            <div className={cn("w-2 h-2 rounded-full", loading ? 'bg-cyan-400 animate-pulse' : 'bg-green-500')} />
            <span className="text-xs text-gray-400">CodeReview AI</span>
            <span className="text-xs text-gray-600 font-mono">{AGENT_ID.slice(0, 8)}...</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {loading && (
            <span className="text-xs text-cyan-400 flex items-center gap-1.5">
              <FiLoader className="w-3 h-3 animate-spin" />
              Processing
            </span>
          )}
          {!loading && activeAgentId && (
            <span className="text-xs text-green-400 flex items-center gap-1.5">
              <VscCheck className="w-3 h-3" />
              Ready
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── ErrorBoundary ────────────────────────────────────────────────────────────

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-950 text-gray-100">
          <div className="text-center p-8 max-w-md">
            <VscError className="w-12 h-12 text-red-400 mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-gray-400 mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-cyan-600 text-white rounded-md text-sm hover:bg-cyan-500 transition-colors"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function Page() {
  const [code, setCode] = useState('')
  const [language, setLanguage] = useState('javascript')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reviewData, setReviewData] = useState<ReviewData | null>(null)
  const [activeFilter, setActiveFilter] = useState('all')
  const [showSampleData, setShowSampleData] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  const displayData = showSampleData && !reviewData ? SAMPLE_REVIEW_DATA : reviewData

  const lineCount = useMemo(() => {
    if (!code) return 0
    return code.split('\n').length
  }, [code])

  const handleAnalyze = useCallback(async () => {
    if (!code.trim()) {
      setError('Please paste some code to analyze.')
      return
    }
    setLoading(true)
    setError(null)
    setReviewData(null)
    setActiveAgentId(AGENT_ID)
    setActiveFilter('all')

    try {
      const message = `Review the following ${language} code for bugs, security vulnerabilities, performance issues, and architectural anti-patterns. Provide a comprehensive code review.\n\nLanguage: ${language}\n\nCode:\n\`\`\`${language}\n${code}\n\`\`\``
      const result = await callAIAgent(message, AGENT_ID)

      if (result.success && result?.response?.result) {
        const data = result.response.result
        setReviewData({
          overall_score: typeof data.overall_score === 'number' ? data.overall_score : 0,
          summary: data.summary ?? '',
          issues: Array.isArray(data.issues) ? data.issues : [],
          severity_counts: {
            critical: data.severity_counts?.critical ?? 0,
            high: data.severity_counts?.high ?? 0,
            medium: data.severity_counts?.medium ?? 0,
            low: data.severity_counts?.low ?? 0,
            info: data.severity_counts?.info ?? 0,
          },
          top_priorities: Array.isArray(data.top_priorities) ? data.top_priorities : [],
          positive_aspects: Array.isArray(data.positive_aspects) ? data.positive_aspects : [],
          language_detected: data.language_detected ?? language,
        })
      } else {
        setError(result?.error ?? result?.response?.message ?? 'Failed to analyze code. Please try again.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred.')
    } finally {
      setLoading(false)
    }
  }, [code, language])

  const loadSample = useCallback((snippet: typeof SAMPLE_SNIPPETS[0]) => {
    setCode(snippet.code)
    setLanguage(snippet.language)
    setReviewData(null)
    setError(null)
  }, [])

  const clearAll = useCallback(() => {
    setCode('')
    setReviewData(null)
    setError(null)
    setActiveFilter('all')
  }, [])

  const filteredIssues = useMemo(() => {
    const issues = Array.isArray(displayData?.issues) ? displayData.issues : []
    if (activeFilter === 'all') return issues
    return issues.filter((issue) => issue?.category?.toLowerCase() === activeFilter)
  }, [displayData?.issues, activeFilter])

  const totalIssueCount = Array.isArray(displayData?.issues) ? displayData.issues.length : 0

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-gray-950 text-gray-100 flex flex-col">
        {/* Header */}
        <header className="border-b border-gray-800 bg-gray-950/90 backdrop-blur-sm sticky top-0 z-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center">
                <VscCode className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-gray-100 leading-tight">CodeReview AI</h1>
                <p className="text-xs text-gray-500">Intelligent Code Review Automation</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <span className="text-xs text-gray-400">Sample Data</span>
                <Switch
                  checked={showSampleData}
                  onCheckedChange={setShowSampleData}
                />
              </label>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-full">
            {/* Left Panel - Code Input */}
            <div className="flex flex-col gap-4">
              <Card className="bg-gray-900/50 border-gray-800 flex-1 flex flex-col">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-semibold text-gray-200 flex items-center gap-2">
                      <FiCode className="w-4 h-4 text-cyan-400" />
                      Code Input
                    </CardTitle>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-500">{lineCount} lines | {code.length} chars</span>
                      {code && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={clearAll}
                          className="h-7 px-2 text-gray-400 hover:text-gray-200 hover:bg-gray-800"
                        >
                          <FiTrash2 className="w-3.5 h-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="flex-1 flex flex-col gap-3 pt-0">
                  {/* Language Selector */}
                  <div className="flex items-center gap-3">
                    <Select value={language} onValueChange={setLanguage}>
                      <SelectTrigger className="w-44 h-9 bg-gray-800/60 border-gray-700 text-sm text-gray-200">
                        <SelectValue placeholder="Language" />
                      </SelectTrigger>
                      <SelectContent className="bg-gray-800 border-gray-700">
                        {LANGUAGES.map((lang) => (
                          <SelectItem
                            key={lang.toLowerCase()}
                            value={lang.toLowerCase()}
                            className="text-gray-200 focus:bg-gray-700 focus:text-gray-100"
                          >
                            {lang}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Code Textarea */}
                  <div className="flex-1 relative">
                    <textarea
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="// Paste your code here..."
                      className="w-full h-full min-h-[400px] bg-gray-950 border border-gray-800 rounded-lg p-4 text-sm font-mono text-gray-200 placeholder:text-gray-600 resize-none focus:outline-none focus:ring-1 focus:ring-cyan-500/50 focus:border-cyan-500/50 transition-colors leading-relaxed"
                      spellCheck={false}
                    />
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-3">
                    <Button
                      onClick={handleAnalyze}
                      disabled={loading || !code.trim()}
                      className="flex-1 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-medium h-10 disabled:opacity-40"
                    >
                      {loading ? (
                        <>
                          <FiLoader className="w-4 h-4 mr-2 animate-spin" />
                          Analyzing...
                        </>
                      ) : (
                        <>
                          <HiOutlineSparkles className="w-4 h-4 mr-2" />
                          Analyze Code
                        </>
                      )}
                    </Button>
                  </div>

                  {/* Error Message */}
                  {error && (
                    <div className="flex items-start gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                      <VscError className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
                      <div className="flex-1">
                        <p className="text-sm text-red-300">{error}</p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setError(null)}
                        className="h-6 w-6 p-0 text-red-400 hover:text-red-300 hover:bg-red-500/10"
                      >
                        <VscClose className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Sample Snippets */}
              <Card className="bg-gray-900/50 border-gray-800">
                <CardHeader className="pb-2 pt-3">
                  <CardTitle className="text-xs font-semibold text-gray-400 uppercase tracking-wide">
                    Sample Code Snippets
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0 pb-3">
                  <div className="flex flex-wrap gap-2">
                    {SAMPLE_SNIPPETS.map((snippet) => (
                      <Button
                        key={snippet.name}
                        variant="outline"
                        size="sm"
                        onClick={() => loadSample(snippet)}
                        className="h-8 text-xs bg-gray-800/40 border-gray-700 text-gray-300 hover:bg-gray-700/60 hover:text-gray-100 hover:border-gray-600"
                      >
                        <VscSymbolFile className="w-3.5 h-3.5 mr-1.5" />
                        {snippet.name}
                      </Button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Right Panel - Results */}
            <div className="flex flex-col gap-4">
              <ScrollArea className="flex-1 h-[calc(100vh-160px)]">
                <div className="space-y-4 pr-2">
                  {loading && <LoadingState />}

                  {!loading && !displayData && <EmptyState />}

                  {!loading && displayData && (
                    <>
                      {/* Score Card */}
                      <Card className={cn("border bg-gray-900/50", getScoreBgClass(displayData.overall_score ?? 0))}>
                        <CardContent className="py-5 px-5">
                          <div className="flex items-center gap-6">
                            <ScoreRing score={displayData.overall_score ?? 0} />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap mb-2">
                                <span className={cn("text-lg font-bold", getScoreTextClass(displayData.overall_score ?? 0))}>
                                  {getScoreLabel(displayData.overall_score ?? 0)}
                                </span>
                                {displayData.language_detected && (
                                  <Badge variant="outline" className="border-gray-600 text-gray-300 text-xs">
                                    {displayData.language_detected}
                                  </Badge>
                                )}
                              </div>
                              <div className="text-sm text-gray-300 leading-relaxed">
                                {renderMarkdown(displayData.summary ?? '')}
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>

                      {/* Severity Breakdown */}
                      <Card className="bg-gray-900/50 border-gray-800">
                        <CardHeader className="pb-2 pt-3">
                          <CardTitle className="text-xs font-semibold text-gray-400 uppercase tracking-wide flex items-center gap-2">
                            <FiAlertTriangle className="w-3.5 h-3.5" />
                            Severity Breakdown
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="pt-0 pb-3">
                          <div className="flex flex-wrap gap-2">
                            <SeverityPill label="Critical" count={displayData.severity_counts?.critical ?? 0} severity="critical" />
                            <SeverityPill label="High" count={displayData.severity_counts?.high ?? 0} severity="high" />
                            <SeverityPill label="Medium" count={displayData.severity_counts?.medium ?? 0} severity="medium" />
                            <SeverityPill label="Low" count={displayData.severity_counts?.low ?? 0} severity="low" />
                            <SeverityPill label="Info" count={displayData.severity_counts?.info ?? 0} severity="info" />
                          </div>
                        </CardContent>
                      </Card>

                      {/* Top Priorities */}
                      {(Array.isArray(displayData.top_priorities) && displayData.top_priorities.length > 0) && (
                        <Card className="bg-gray-900/50 border-gray-800">
                          <CardHeader className="pb-2 pt-3">
                            <CardTitle className="text-xs font-semibold text-gray-400 uppercase tracking-wide flex items-center gap-2">
                              <FiTarget className="w-3.5 h-3.5" />
                              Top Priorities
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="pt-0 pb-3">
                            <div className="space-y-2">
                              {displayData.top_priorities.map((priority, index) => (
                                <div key={index} className="flex items-start gap-3 p-2.5 rounded-lg bg-gray-800/30 border border-gray-800/60">
                                  <span className="flex items-center justify-center w-6 h-6 rounded-full bg-cyan-500/15 text-cyan-400 text-xs font-bold shrink-0">
                                    {index + 1}
                                  </span>
                                  <p className="text-sm text-gray-300 leading-relaxed">{priority ?? ''}</p>
                                </div>
                              ))}
                            </div>
                          </CardContent>
                        </Card>
                      )}

                      {/* Issues List */}
                      <Card className="bg-gray-900/50 border-gray-800">
                        <CardHeader className="pb-2 pt-3">
                          <div className="flex items-center justify-between">
                            <CardTitle className="text-xs font-semibold text-gray-400 uppercase tracking-wide flex items-center gap-2">
                              <VscWarning className="w-3.5 h-3.5" />
                              Issues ({totalIssueCount})
                            </CardTitle>
                          </div>
                          {/* Filter Buttons */}
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {CATEGORY_FILTERS.map((filter) => {
                              const filterCount = filter === 'all'
                                ? totalIssueCount
                                : (Array.isArray(displayData?.issues) ? displayData.issues : []).filter((i) => i?.category?.toLowerCase() === filter).length
                              return (
                                <Button
                                  key={filter}
                                  variant={activeFilter === filter ? 'default' : 'outline'}
                                  size="sm"
                                  onClick={() => setActiveFilter(filter)}
                                  className={cn(
                                    "h-7 text-xs capitalize",
                                    activeFilter === filter
                                      ? 'bg-cyan-600 hover:bg-cyan-500 text-white border-transparent'
                                      : 'bg-transparent border-gray-700 text-gray-400 hover:bg-gray-800 hover:text-gray-200'
                                  )}
                                >
                                  {filter} {filterCount > 0 && <span className="ml-1 text-[10px] opacity-70">({filterCount})</span>}
                                </Button>
                              )
                            })}
                          </div>
                        </CardHeader>
                        <CardContent className="pt-0 pb-3">
                          <div className="space-y-2">
                            {filteredIssues.length === 0 && (
                              <div className="text-center py-8">
                                <VscCheck className="w-8 h-8 text-green-500 mx-auto mb-2" />
                                <p className="text-sm text-gray-400">No issues found in this category.</p>
                              </div>
                            )}
                            {filteredIssues.map((issue, index) => (
                              <IssueCard key={`${issue?.title ?? ''}-${index}`} issue={issue} />
                            ))}
                          </div>
                        </CardContent>
                      </Card>

                      {/* Positive Aspects */}
                      {(Array.isArray(displayData.positive_aspects) && displayData.positive_aspects.length > 0) && (
                        <Card className="bg-gray-900/50 border-green-500/15">
                          <CardHeader className="pb-2 pt-3">
                            <CardTitle className="text-xs font-semibold text-green-400 uppercase tracking-wide flex items-center gap-2">
                              <FiThumbsUp className="w-3.5 h-3.5" />
                              What You Did Well
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="pt-0 pb-3">
                            <div className="space-y-2">
                              {displayData.positive_aspects.map((aspect, index) => (
                                <div key={index} className="flex items-start gap-3 p-2.5 rounded-lg bg-green-500/5 border border-green-500/10">
                                  <FiCheckCircle className="w-4 h-4 text-green-400 mt-0.5 shrink-0" />
                                  <p className="text-sm text-gray-300 leading-relaxed">{aspect ?? ''}</p>
                                </div>
                              ))}
                            </div>
                          </CardContent>
                        </Card>
                      )}
                    </>
                  )}
                </div>
              </ScrollArea>
            </div>
          </div>
        </main>

        {/* Agent Status Bar */}
        <AgentStatusBar activeAgentId={activeAgentId} loading={loading} />
      </div>
    </ErrorBoundary>
  )
}
