
import { useEffect, useState } from 'react'
import { UploadCloud, FileText, CheckCircle, AlertCircle } from 'lucide-react'
import api from '../../services/api'

export default function MaterialUpload() {
  const [courses, setCourses] = useState([])
  const [courseId, setCourseId] = useState('')
  const [title, setTitle] = useState('')
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [fetching, setFetching] = useState(true)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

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
        setError(err.response?.data?.message || 'Unable to load courses')
      } finally {
        setFetching(false)
      }
    }

    fetchCourses()
  }, [])

  const handleSubmit = async (event) => {
    event.preventDefault()
    setMessage('')
    setError('')

    if (!courseId || !title.trim() || !file) {
      setError('Please select a course, enter a title and choose a file.')
      return
    }

    const formData = new FormData()
    formData.append('title', title.trim())
    formData.append('file', file)

    try {
      setLoading(true)

      const response = await api.post(
        `/materials/courses/${courseId}`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
          timeout: 120000,
        }
      )

      setMessage(response.data.message || 'Material uploaded successfully!')
      setTitle('')
      setFile(null)

      const input = document.getElementById('material-file')
      if (input) input.value = ''
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        'Material upload failed'
      )
    } finally {
      setLoading(false)
    }
  }

  if (fetching) {
    return <div className="p-8 text-slate-500">Loading your courses...</div>
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-8">
      <div>
        <p className="text-sm font-semibold text-violet-600">INSTRUCTOR WORKSPACE</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">
          Upload Study Material
        </h1>
        <p className="mt-2 text-slate-500">
          Share course notes and learning resources with your enrolled students.
        </p>
      </div>

      {message && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-4 text-emerald-700">
          <CheckCircle size={20} />
          {message}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 p-4 text-red-700">
          <AlertCircle size={20} />
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div>
          <label className="mb-2 block text-sm font-semibold text-slate-700">
            Select Course
          </label>

          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            disabled={courses.length === 0}
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-violet-500"
          >
            {courses.length === 0 && <option value="">No courses available</option>}

            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-2 block text-sm font-semibold text-slate-700">
            Material Title
          </label>

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Introduction to JavaScript"
            minLength={2}
            maxLength={150}
            required
            className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
          />
        </div>

        <div>
          <label className="mb-2 block text-sm font-semibold text-slate-700">
            Upload Document
          </label>

          <label
            htmlFor="material-file"
            className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-violet-200 bg-violet-50/50 px-6 py-10 text-center transition hover:border-violet-400"
          >
            <UploadCloud size={36} className="text-violet-600" />

            <span className="mt-3 font-semibold text-slate-800">
              {file ? file.name : 'Choose a document to upload'}
            </span>

            <span className="mt-2 text-sm text-slate-500">
              PDF or DOCX · Maximum 10 MB
            </span>

            <input
              id="material-file"
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </label>
        </div>

        {file && (
          <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
            <FileText className="text-violet-600" />
            <span className="min-w-0 flex-1 truncate text-sm text-slate-700">
              {file.name}
            </span>
            <button
              type="button"
              onClick={() => {
                setFile(null)
                const input = document.getElementById('material-file')
                if (input) input.value = ''
              }}
              className="text-sm font-semibold text-red-600"
            >
              Remove
            </button>
          </div>
        )}

        <button
          type="submit"
          disabled={loading || courses.length === 0}
          className="w-full rounded-xl bg-violet-600 px-5 py-3 font-semibold text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? 'Uploading and processing...' : 'Upload Material'}
        </button>
      </form>
    </div>
  )
}
