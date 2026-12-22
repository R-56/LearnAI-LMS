
 import { useNavigate } from 'react-router-dom'
 import { useEffect, useState } from 'react'
import {
  Sparkles,
  BookOpen,
  FileText,
  Clock,
  CircleHelp,
  CheckCircle,
  AlertCircle,
  LoaderCircle,
} from 'lucide-react'
import api from '../../services/api'

export default function AIQuizGenerator() {
  const navigate = useNavigate()
  const [courses, setCourses] = useState([])
  const [materials, setMaterials] = useState([])

  const [courseId, setCourseId] = useState('')
  const [materialId, setMaterialId] = useState('')

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [numberOfQuestions, setNumberOfQuestions] = useState(5)
  const [difficulty, setDifficulty] = useState('MEDIUM')
  const [durationMinutes, setDurationMinutes] = useState(15)

  const [loadingCourses, setLoadingCourses] = useState(true)
  const [loadingMaterials, setLoadingMaterials] = useState(false)
  const [generating, setGenerating] = useState(false)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [generatedQuiz, setGeneratedQuiz] = useState(null)

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const response = await api.get('/courses/my')
        const list = response.data.courses || []

        setCourses(list)

        if (list.length > 0) {
          setCourseId(list[0].id)
        }
      } catch (err) {
        setError(
          err.response?.data?.message || 'Unable to load your courses'
        )
      } finally {
        setLoadingCourses(false)
      }
    }

    fetchCourses()
  }, [])

  useEffect(() => {
    if (!courseId) {
      setMaterials([])
      setMaterialId('')
      return
    }

    const fetchMaterials = async () => {
      setLoadingMaterials(true)
      setError('')
      setMaterialId('')
      setMaterials([])

      try {
        const response = await api.get(
          `/materials/courses/${courseId}`
        )

        const list = response.data.data || []
        setMaterials(list.filter(item => item.status === 'PROCESSED'))
      } catch (err) {
        setError(
          err.response?.data?.message || 'Unable to load study materials'
        )
      } finally {
        setLoadingMaterials(false)
      }
    }

    fetchMaterials()
  }, [courseId])

  const handleGenerate = async (event) => {
    event.preventDefault()

    setError('')
    setSuccess('')
    setGeneratedQuiz(null)

    if (!courseId || !materialId) {
      setError('Please select a course and processed study material.')
      return
    }

    if (!title.trim() || title.trim().length < 3) {
      setError('Quiz title must contain at least 3 characters.')
      return
    }

    try {
      setGenerating(true)

      const response = await api.post(
        `/ai-quizzes/courses/${courseId}/materials/${materialId}/generate`,
        {
          title: title.trim(),
          description: description.trim(),
          numberOfQuestions: Number(numberOfQuestions),
          difficulty,
          durationMinutes: Number(durationMinutes),
        },
        {
          timeout: 180000,
        }
      )

      const quiz = response.data.data

      setGeneratedQuiz(quiz)
      setSuccess(
        response.data.message ||
        'AI quiz generated successfully. Instructor approval is required.'
      )
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        'Quiz generation failed. Please try again.'
      )
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-7">
      <div>
        <div className="flex items-center gap-2 text-sm font-semibold text-violet-600">
          <Sparkles size={17} />
          AI POWERED ASSESSMENTS
        </div>

        <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
          AI Quiz Generator
        </h1>

        <p className="mt-2 text-slate-500">
          Generate intelligent MCQs directly from your uploaded study material.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={20} className="mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      {success && (
        <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          <CheckCircle size={20} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">{success}</p>
            <p className="mt-1">
              Your quiz is saved as a draft. Review and approve its questions before publishing.
            </p>
          </div>
        </div>
      )}

      <form
        onSubmit={handleGenerate}
        className="space-y-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8"
      >
        <section className="space-y-5">
          <div className="flex items-center gap-2">
            <BookOpen className="text-violet-600" size={20} />
            <h2 className="font-bold text-slate-900">Source Material</h2>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700">
              Select Course
            </label>

            <select
              value={courseId}
              onChange={e => setCourseId(e.target.value)}
              disabled={loadingCourses || courses.length === 0}
              required
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-violet-500"
            >
              <option value="">
                {loadingCourses ? 'Loading courses...' : 'Select a course'}
              </option>

              {courses.map(course => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </select>

            {!loadingCourses && courses.length === 0 && (
              <p className="mt-2 text-sm text-amber-600">
                Create a course before generating a quiz.
              </p>
            )}
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700">
              Select Processed Study Material
            </label>

            <select
              value={materialId}
              onChange={e => setMaterialId(e.target.value)}
              disabled={!courseId || loadingMaterials || materials.length === 0}
              required
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-violet-500"
            >
              <option value="">
                {loadingMaterials
                  ? 'Loading materials...'
                  : materials.length
                    ? 'Select study material'
                    : 'No processed materials available'}
              </option>

              {materials.map(material => (
                <option key={material.id} value={material.id}>
                  {material.title}
                </option>
              ))}
            </select>

            {!loadingMaterials && courseId && materials.length === 0 && (
              <p className="mt-2 text-sm text-amber-600">
                Upload and process a PDF or DOCX material for this course first.
              </p>
            )}
          </div>
        </section>

        <div className="border-t border-slate-100" />

        <section className="space-y-5">
          <div className="flex items-center gap-2">
            <FileText className="text-violet-600" size={20} />
            <h2 className="font-bold text-slate-900">Quiz Configuration</h2>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700">
              Quiz Title
            </label>

            <input
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="e.g. JavaScript Fundamentals Assessment"
              minLength={3}
              maxLength={150}
              required
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700">
              Description
            </label>

            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Describe what students will learn from this quiz..."
              rows={3}
              maxLength={1000}
              className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-3">
            <div>
              <label className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
                <CircleHelp size={16} />
                Questions
              </label>

              <input
                type="number"
                min="1"
                max="20"
                value={numberOfQuestions}
                onChange={e => setNumberOfQuestions(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Difficulty
              </label>

              <select
                value={difficulty}
                onChange={e => setDifficulty(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-violet-500"
              >
                <option value="EASY">Easy</option>
                <option value="MEDIUM">Medium</option>
                <option value="HARD">Hard</option>
              </select>
            </div>

            <div>
              <label className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
                <Clock size={16} />
                Duration (min)
              </label>

              <input
                type="number"
                min="1"
                max="180"
                value={durationMinutes}
                onChange={e => setDurationMinutes(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
              />
            </div>
          </div>
        </section>

        <button
          type="submit"
          disabled={
            generating ||
            loadingCourses ||
            loadingMaterials ||
            courses.length === 0 ||
            materials.length === 0
          }
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-6 py-4 font-semibold text-white shadow-lg shadow-violet-200 transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {generating ? (
            <>
              <LoaderCircle size={20} className="animate-spin" />
              Gemini is generating your quiz...
            </>
          ) : (
            <>
              <Sparkles size={20} />
              Generate AI Quiz
            </>
          )}
        </button>
      </form>

      {generatedQuiz && (
        <section className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2 text-emerald-700">
            <CheckCircle size={21} />
            <h2 className="font-bold">Quiz generated successfully</h2>
          </div>

          <h3 className="mt-4 text-xl font-bold text-slate-900">
            {generatedQuiz.title}
          </h3>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Questions</p>
              <p className="mt-1 text-xl font-bold">
                {generatedQuiz.questions?.length || numberOfQuestions}
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Duration</p>
              <p className="mt-1 text-xl font-bold">
                {generatedQuiz.durationMinutes} min
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Status</p>
              <p className="mt-1 text-xl font-bold text-amber-600">
                {generatedQuiz.status}
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
  <button
    type="button"
    onClick={() =>
      navigate(`/instructor/quizzes/${generatedQuiz.id}/review`)
    }
    className="flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-6 py-3 font-semibold text-white transition hover:bg-violet-700"
  >
    <FileText size={18} />
    Review Questions
  </button>
</div>
        </section>
      )}
    </div>
  )
}
