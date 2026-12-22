
import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  CheckCircle,
  XCircle,
  Clock,
  BookOpen,
  Send,
  LoaderCircle,
  AlertCircle,
  Save,
  Settings2,
} from 'lucide-react'
import api from '../../services/api'

export default function QuizReview() {
  const { quizId } = useParams()
  const navigate = useNavigate()
  const [quiz, setQuiz] = useState(null)
  const [allowRetakes, setAllowRetakes] = useState(false)
  const [maxAttempts, setMaxAttempts] = useState(1)
  const [savingPolicy, setSavingPolicy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const fetchQuiz = async () => {
    try {
      setLoading(true)
      setError('')

      const response = await api.get(`/quiz-review/${quizId}/review`)
      const quizData = response.data.data

      setQuiz(quizData)
      setAllowRetakes(quizData.allowRetakes ?? false)
      setMaxAttempts(quizData.maxAttempts ?? 1)
    } catch (err) {
      setError(
        err.response?.data?.message || 'Unable to load quiz questions'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchQuiz()
  }, [quizId])

  const handleReview = async (questionId, status) => {
    try {
      setActionLoading(questionId)
      setError('')
      setMessage('')

      const response = await api.patch(
        `/quiz-review/${quizId}/questions/${questionId}/review`,
        { status }
      )

      setMessage(response.data.message)
      await fetchQuiz()
    } catch (err) {
      setError(
        err.response?.data?.message || 'Unable to review question'
      )
    } finally {
      setActionLoading('')
    }
  }

  const handleSavePolicy = async () => {
    setError('')
    setMessage('')

    const attempts = Number(maxAttempts)

    if (!Number.isInteger(attempts) || attempts < 1 || attempts > 10) {
      setError('Maximum attempts must be between 1 and 10.')
      return
    }

    try {
      setSavingPolicy(true)

      const response = await api.patch(
        `/quiz-review/${quizId}/retake-policy`,
        {
          allowRetakes,
          maxAttempts: attempts,
        }
      )

      setAllowRetakes(response.data.data.allowRetakes)
      setMaxAttempts(response.data.data.maxAttempts)
      setMessage(response.data.message || 'Retake policy saved successfully.')

      await fetchQuiz()
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to save retake policy.'
      )
    } finally {
      setSavingPolicy(false)
    }
  }

  const handlePublish = async () => {
    const confirmed = window.confirm(
      'Publish this quiz? Students will be able to attempt it.'
    )

    if (!confirmed) return

    try {
      setActionLoading('publish')
      setError('')
      setMessage('')

      const response = await api.patch(
        `/quiz-review/${quizId}/publish`
      )

      setMessage(response.data.message)
      await fetchQuiz()
    } catch (err) {
      setError(
        err.response?.data?.message || 'Unable to publish quiz'
      )
    } finally {
      setActionLoading('')
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <LoaderCircle className="animate-spin text-violet-600" size={32} />
      </div>
    )
  }

  if (error && !quiz) {
    return (
      <div className="rounded-2xl bg-red-50 p-6 text-red-700">
        {error}
        <button
          onClick={() => navigate('/instructor/quizzes')}
          className="mt-4 block font-semibold underline"
        >
          Back to AI Assessments
        </button>
      </div>
    )
  }

  if (!quiz) return null

  const questions = quiz.questions || []
  const approved = questions.filter(q => q.status === 'APPROVED').length
  const rejected = questions.filter(q => q.status === 'REJECTED').length
  const pending = questions.filter(q => q.status === 'PENDING').length

  const canPublish =
    quiz.status === 'DRAFT' &&
    approved > 0 &&
    pending === 0 &&
    questions.length > 0

  return (
    <div className="mx-auto max-w-5xl space-y-7">
      <div>
        <p className="text-sm font-semibold text-violet-600">
          INSTRUCTOR WORKSPACE
        </p>

        <h1 className="mt-2 text-3xl font-bold text-slate-900">
          Review AI Questions
        </h1>

        <p className="mt-2 text-slate-500">
          Verify generated questions before making this quiz available to students.
        </p>
      </div>

      {error && (
        <div className="flex gap-2 rounded-xl bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={19} />
          {error}
        </div>
      )}

      {message && (
        <div className="flex gap-2 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-700">
          <CheckCircle size={19} />
          {message}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              {quiz.title}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {questions.length} generated questions
            </p>
          </div>

          <span className={`rounded-full px-3 py-1 text-xs font-bold ${
            quiz.status === 'PUBLISHED'
              ? 'bg-emerald-100 text-emerald-700'
              : 'bg-amber-100 text-amber-700'
          }`}>
            {quiz.status}
          </span>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-3">
          <div className="rounded-xl bg-amber-50 p-3">
            <Clock className="text-amber-600" size={19} />
            <p className="mt-2 text-xl font-bold text-amber-700">{pending}</p>
            <p className="text-xs text-slate-500">Pending</p>
          </div>

          <div className="rounded-xl bg-emerald-50 p-3">
            <CheckCircle className="text-emerald-600" size={19} />
            <p className="mt-2 text-xl font-bold text-emerald-700">{approved}</p>
            <p className="text-xs text-slate-500">Approved</p>
          </div>

          <div className="rounded-xl bg-red-50 p-3">
            <XCircle className="text-red-600" size={19} />
            <p className="mt-2 text-xl font-bold text-red-700">{rejected}</p>
            <p className="text-xs text-slate-500">Rejected</p>
          </div>
        </div>
      </div>

      {questions.map((question, index) => (
        <article
          key={question.id}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-bold text-violet-600">
              QUESTION {index + 1}
            </span>

            <span className={`rounded-full px-3 py-1 text-xs font-bold ${
              question.status === 'APPROVED'
                ? 'bg-emerald-100 text-emerald-700'
                : question.status === 'REJECTED'
                  ? 'bg-red-100 text-red-700'
                  : 'bg-amber-100 text-amber-700'
            }`}>
              {question.status}
            </span>
          </div>

          <h3 className="mt-4 text-lg font-semibold leading-7 text-slate-900">
            {question.text}
          </h3>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {question.options?.map((option, optionIndex) => (
              <div
                key={option.id}
                className={`rounded-xl border p-4 text-sm ${
                  option.isCorrect
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 bg-slate-50 text-slate-700'
                }`}
              >
                <div className="flex items-start gap-2">
                  <span className="font-bold">
                    {String.fromCharCode(65 + optionIndex)}.
                  </span>
                  <span className="flex-1">{option.text}</span>
                  {option.isCorrect && (
                    <CheckCircle size={17} className="shrink-0 text-emerald-600" />
                  )}
                </div>
              </div>
            ))}
          </div>

          {question.explanation && (
            <div className="mt-5 rounded-xl bg-violet-50 p-4">
              <p className="text-xs font-bold uppercase text-violet-700">
                AI Explanation
              </p>
              <p className="mt-2 text-sm leading-6 text-slate-700">
                {question.explanation}
              </p>
            </div>
          )}

          {question.sourceMaterial && (
            <p className="mt-4 flex items-center gap-2 text-xs text-slate-500">
              <BookOpen size={15} />
              Source: {question.sourceMaterial.title}
            </p>
          )}

          {question.status === 'PENDING' && (
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                onClick={() => handleReview(question.id, 'APPROVED')}
                disabled={Boolean(actionLoading)}
                className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {actionLoading === question.id
                  ? <LoaderCircle size={17} className="animate-spin" />
                  : <CheckCircle size={17} />}
                Approve
              </button>

              <button
                onClick={() => handleReview(question.id, 'REJECTED')}
                disabled={Boolean(actionLoading)}
                className="flex items-center gap-2 rounded-xl bg-red-50 px-5 py-3 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
              >
                <XCircle size={17} />
                Reject
              </button>
            </div>
          )}
        </article>
      ))}

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-violet-50 p-3 text-violet-600">
            <Settings2 size={22} />
          </div>

          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Quiz Retake Policy
            </h2>
            <p className="text-sm text-slate-500">
              Configure how many times students can attempt this quiz.
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between gap-4">
          <div>
            <p className="font-semibold text-slate-800">Allow retakes</p>
            <p className="text-sm text-slate-500">
              Allow students to attempt the quiz again.
            </p>
          </div>

          <input
            type="checkbox"
            checked={allowRetakes}
            disabled={quiz.status !== 'DRAFT' || savingPolicy}
            onChange={(event) => setAllowRetakes(event.target.checked)}
            className="h-5 w-5 accent-violet-600"
          />
        </div>

        <div className="mt-5">
          <label
            htmlFor="maxAttempts"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Maximum attempts
          </label>

          <input
            id="maxAttempts"
            type="number"
            min="1"
            max="10"
            value={maxAttempts}
            disabled={!allowRetakes || quiz.status !== 'DRAFT' || savingPolicy}
            onChange={(event) => setMaxAttempts(event.target.value)}
            className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500 disabled:bg-slate-100"
          />

          <p className="mt-2 text-xs text-slate-500">
            Students can attempt this quiz up to {allowRetakes ? maxAttempts : 1} time(s).
          </p>
        </div>

        {quiz.status === 'DRAFT' && (
          <button
            type="button"
            onClick={handleSavePolicy}
            disabled={savingPolicy}
            className="mt-5 flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {savingPolicy ? (
              <LoaderCircle size={17} className="animate-spin" />
            ) : (
              <Save size={17} />
            )}
            Save Retake Policy
          </button>
        )}

        {quiz.status !== 'DRAFT' && (
          <p className="mt-4 text-sm text-amber-700">
            Retake policy is locked after publishing.
          </p>
        )}
      </section>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-bold text-slate-900">Publish Assessment</h3>
            <p className="mt-1 text-sm text-slate-500">
              Approve or reject every question before publishing.
            </p>
          </div>

          <button
            onClick={handlePublish}
            disabled={!canPublish || Boolean(actionLoading)}
            className="flex items-center gap-2 rounded-xl bg-violet-600 px-6 py-3 font-semibold text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {actionLoading === 'publish'
              ? <LoaderCircle size={18} className="animate-spin" />
              : <Send size={18} />}
            Publish Quiz
          </button>
        </div>
      </div>
    </div>
  )
}
