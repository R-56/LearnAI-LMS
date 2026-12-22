
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  BookOpen,
  GraduationCap,
  FileText,
  Download,
  Loader2,
  ArrowLeft,
  CalendarDays,
  AlertCircle,
  ClipboardCheck,
} from 'lucide-react'
import api from '../../services/api'

export default function CourseDetails() {
  const { courseId } = useParams()

  const [course, setCourse] = useState(null)
  const [materials, setMaterials] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [downloadingId, setDownloadingId] = useState(null)

  useEffect(() => {
    let active = true

    const fetchCourseData = async () => {
      try {
        const [courseResponse, materialResponse] = await Promise.all([
          api.get(`/courses/${courseId}`),
          api.get(`/materials/courses/${courseId}`),
        ])

        if (active) {
          setCourse(courseResponse.data.course)
          setMaterials(materialResponse.data.data || [])
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message ||
            'Unable to load course details.'
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    fetchCourseData()

    return () => {
      active = false
    }
  }, [courseId])

  const handleDownload = async (material) => {
    setDownloadingId(material.id)

    try {
      const response = await api.get(
        `/materials/${material.id}/download`,
        { responseType: 'blob' }
      )

      const blobUrl = window.URL.createObjectURL(
        new Blob([response.data], { type: material.mimeType })
      )

      const link = document.createElement('a')
      link.href = blobUrl
      link.download = material.originalName || material.title
      document.body.appendChild(link)
      link.click()
      link.remove()

      window.URL.revokeObjectURL(blobUrl)
    } catch {
      setError('Unable to download this material. Please try again.')
    } finally {
      setDownloadingId(null)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <Loader2 size={30} className="animate-spin text-violet-600" />
      </div>
    )
  }

  if (error && !course) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        <AlertCircle className="mb-2" size={22} />
        {error}
        <Link to="/student/courses" className="mt-4 block font-semibold underline">
          Back to My Learning
        </Link>
      </div>
    )
  }

  if (!course) return null

  return (
    <div className="space-y-8">
      <Link
        to="/student/courses"
        className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-violet-600"
      >
        <ArrowLeft size={17} />
        Back to My Learning
      </Link>

      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-violet-700 to-indigo-700 p-8 text-white shadow-xl">
        <div className="relative z-10 max-w-3xl">
          <span className="rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold">
            {course.category || 'Learning'}
          </span>

          <h1 className="mt-5 text-3xl font-bold sm:text-4xl">
            {course.title}
          </h1>

          <p className="mt-4 text-sm leading-7 text-violet-100">
            {course.description}
          </p>

          <div className="mt-6 flex flex-wrap gap-5 text-sm text-violet-100">
            <span className="inline-flex items-center gap-2">
              <GraduationCap size={18} />
              {course.instructor?.name || 'Instructor'}
            </span>
            <span className="inline-flex items-center gap-2">
              <BookOpen size={18} />
              {materials.length} Study Materials
            </span>
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <section>
        <div className="mb-5">
          <h2 className="text-xl font-bold text-slate-900">
            Course Materials
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Access your instructor's uploaded study resources.
          </p>
        </div>

        {materials.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <FileText size={32} className="mx-auto text-violet-500" />
            <h3 className="mt-4 font-bold text-slate-900">
              No materials uploaded yet
            </h3>
            <p className="mt-2 text-sm text-slate-500">
              Your instructor's study materials will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {materials.map((material) => (
              <article
                key={material.id}
                className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-4">
                  <div className="rounded-xl bg-violet-50 p-3 text-violet-600">
                    <FileText size={24} />
                  </div>

                  <div>
                    <h3 className="font-semibold text-slate-900">
                      {material.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {material.originalName}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      <CalendarDays size={12} className="mr-1 inline" />
                      {new Date(material.createdAt).toLocaleDateString()}
                      {' · '}
                      {(material.fileSize / 1024).toFixed(1)} KB
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => handleDownload(material)}
                  disabled={downloadingId === material.id}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-violet-700 disabled:opacity-60"
                >
                  {downloadingId === material.id ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Download size={16} />
                  )}
                  {downloadingId === material.id ? 'Downloading...' : 'Download'}
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-amber-50 p-3 text-amber-600">
            <ClipboardCheck size={23} />
          </div>
          <div>
            <h2 className="font-bold text-slate-900">Course Assessments</h2>
            <p className="mt-1 text-sm text-slate-500">
              AI-generated quizzes will be available in your assessments section.
            </p>
          </div>
        </div>

        <Link
          to="/student/quizzes"
          className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-violet-600 hover:text-violet-700"
        >
          View assessments <ArrowLeft size={16} className="rotate-180" />
        </Link>
      </section>
    </div>
  )
}
