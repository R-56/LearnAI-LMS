
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  RefreshCw,
  TrendingUp,
  Trophy,
} from 'lucide-react'
import api from '../../services/api'

export default function StudentQuizHistory() {
  const navigate = useNavigate()

  const [attempts, setAttempts] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')

  const fetchHistory = useCallback(async (signal) => {
    try {
      setError('')

      const response = await api.get('/quiz-attempts/history', {
        signal,
      })

      setAttempts(
        Array.isArray(response.data?.data)
          ? response.data.data
          : []
      )
    } catch (err) {
      if (
        err.code === 'ERR_CANCELED' ||
        err.name === 'CanceledError'
      ) {
        return
      }

      setError(
        err.response?.data?.message ||
        'Unable to load quiz history. Please try again.'
      )
    } finally {
      if (!signal?.aborted) {
        setLoading(false)
        setRefreshing(false)
      }
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    fetchHistory(controller.signal)

    return () => controller.abort()
  }, [fetchHistory])

  const handleRefresh = async () => {
    setRefreshing(true)
    await fetchHistory()
  }

  const averageScore = attempts.length
    ? Math.round(
        attempts.reduce(
          (total, item) => total + Number(item.percentage || 0),
          0
        ) / attempts.length
      )
    : 0

  const formatDate = (date) => {
    if (!date) return 'Not available'

    const parsedDate = new Date(date)

    if (Number.isNaN(parsedDate.getTime())) {
      return 'Not available'
    }

    return parsedDate.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-violet-100 border-t-violet-600" />
          <p className="mt-4 text-sm text-slate-500">
            Loading your quiz history...
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 pb-10">

      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <button
            onClick={() => navigate('/student/quizzes')}
            className="mb-4 flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-violet-600"
          >
            <ArrowLeft size={16} />
            Back to Assessments
          </button>

          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-violet-100 p-3 text-violet-600">
              <ClipboardList size={26} />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                Quiz History
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Track your completed assessments and performance.
              </p>
            </div>
          </div>
        </div>

        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw
            size={16}
            className={refreshing ? 'animate-spin' : ''}
          />
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {/* Error State */}
      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <span>{error}</span>

          <button
            onClick={handleRefresh}
            className="font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* Statistics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          title="Completed Quizzes"
          value={attempts.length}
          icon={<BookOpen size={21} />}
          color="violet"
        />

        <StatCard
          title="Average Score"
          value={`${averageScore}%`}
          icon={<TrendingUp size={21} />}
          color="blue"
        />

        <StatCard
          title="Latest Performance"
          value={
            attempts.length
              ? `${attempts[0].percentage ?? 0}%`
              : '—'
          }
          icon={<Trophy size={21} />}
          color="amber"
        />
      </div>

      {/* Assessment Records */}
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Assessment Records
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Your submitted quiz attempts
            </p>
          </div>

          <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-bold text-violet-700">
            {attempts.length} Records
          </span>
        </div>

        {attempts.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <ClipboardList size={30} />
            </div>

            <h3 className="mt-5 text-lg font-bold text-slate-900">
              No quiz attempts yet
            </h3>

            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">
              Your completed assessments will appear here.
              Start a quiz to build your learning history.
            </p>

            <button
              onClick={() => navigate('/student/quizzes')}
              className="mt-6 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-700"
            >
              Explore Assessments
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {attempts.map((attempt) => (
              <div
                key={attempt.attemptId}
                className="flex flex-col gap-5 px-6 py-6 transition hover:bg-slate-50/70 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="flex min-w-0 items-start gap-4">
                  <div className="rounded-xl bg-violet-50 p-3 text-violet-600">
                    <Award size={23} />
                  </div>

                  <div className="min-w-0">
                    <h3 className="font-bold text-slate-900">
                      {attempt.quiz?.title || 'Untitled Quiz'}
                    </h3>

                    <p className="mt-1 text-sm text-slate-500">
                      {attempt.quiz?.course?.title || 'Course'}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
                      <span className="flex items-center gap-1.5">
                        <CalendarDays size={14} />
                        {formatDate(attempt.submittedAt)}
                      </span>

                      <span className="flex items-center gap-1.5">
                        <Clock3 size={14} />
                        {attempt.quiz?.durationMinutes ?? '—'} min
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-5 lg:justify-end">
                  <div>
                    <p className="text-xs text-slate-500">
                      Score
                    </p>
                    <p className="mt-1 font-bold text-slate-900">
                      {attempt.score ?? 0} / {attempt.totalPoints ?? 0}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">
                      Percentage
                    </p>
                    <p className="mt-1 text-xl font-extrabold text-violet-600">
                      {attempt.percentage ?? 0}%
                    </p>
                  </div>

                  <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700">
                    <CheckCircle2 size={14} />
                    Submitted
                  </span>

                  <button
                    onClick={() =>
                      navigate(
                        `/student/quizzes/attempts/${attempt.attemptId}/result`
                      )
                    }
                    className="flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-700"
                  >
                    View Result
                    <ArrowRight size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <p className="text-center text-xs text-slate-400">
        Your assessment history is private and visible only to your account.
      </p>
    </div>
  )
}

function StatCard({ title, value, icon, color }) {
  const colors = {
    violet: 'bg-violet-50 text-violet-600',
    blue: 'bg-blue-50 text-blue-600',
    amber: 'bg-amber-50 text-amber-600',
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">
          {title}
        </p>

        <div className={`rounded-xl p-2.5 ${colors[color]}`}>
          {icon}
        </div>
      </div>

      <p className="mt-5 text-3xl font-extrabold text-slate-900">
        {value}
      </p>
    </div>
  )
}
