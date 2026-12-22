
import { useCallback, useEffect, useState } from 'react'
import {
  Plus,
  BookOpen,
  Search,
  Pencil,
  Eye,
  EyeOff,
  Users,
  FileText,
  ClipboardCheck,
  Loader2,
  X,
  Save,
  RefreshCw,
  GraduationCap,
} from 'lucide-react'

import api from '../../services/api'

const emptyForm = {
  title: '',
  description: '',
  category: '',
}

export default function InstructorCourses() {
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('ALL')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingCourse, setEditingCourse] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [actionId, setActionId] = useState(null)

  const fetchCourses = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const response = await api.get('/courses/my')
      setCourses(response.data.courses || [])
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to load your courses.'
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchCourses()
  }, [fetchCourses])

  const openCreateModal = () => {
    setEditingCourse(null)
    setForm(emptyForm)
    setError('')
    setMessage('')
    setModalOpen(true)
  }

  const openEditModal = (course) => {
    setEditingCourse(course)
    setForm({
      title: course.title || '',
      description: course.description || '',
      category: course.category || '',
    })
    setError('')
    setMessage('')
    setModalOpen(true)
  }

  const closeModal = () => {
    if (saving) return
    setModalOpen(false)
    setEditingCourse(null)
    setForm(emptyForm)
  }

  const handleChange = (event) => {
    setForm((previous) => ({
      ...previous,
      [event.target.name]: event.target.value,
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setMessage('')

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      ...(form.category.trim()
        ? { category: form.category.trim() }
        : {}),
    }

    if (payload.title.length < 3) {
      setError('Course title must contain at least 3 characters.')
      return
    }

    if (payload.description.length < 10) {
      setError('Description must contain at least 10 characters.')
      return
    }

    setSaving(true)

    try {
      if (editingCourse) {
        await api.put(`/courses/${editingCourse.id}`, payload)
        setMessage('Course updated successfully.')
      } else {
        await api.post('/courses', payload)
        setMessage('Course created successfully.')
      }

      setModalOpen(false)
      setEditingCourse(null)
      setForm(emptyForm)
      await fetchCourses()
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to save course. Please try again.'
      )
    } finally {
      setSaving(false)
    }
  }

  const handleStatusChange = async (course) => {
    const isPublished = course.status === 'PUBLISHED'
    const action = isPublished ? 'unpublish' : 'publish'

    const confirmed = window.confirm(
      `Are you sure you want to ${action} "${course.title}"?`
    )

    if (!confirmed) return

    setActionId(course.id)
    setError('')
    setMessage('')

    try {
      const endpoint = `/courses/${course.id}/${action}`

      await api.patch(endpoint)

      setMessage(
        isPublished
          ? 'Course unpublished successfully.'
          : 'Course published successfully.'
      )

      await fetchCourses()
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to update course status.'
      )
    } finally {
      setActionId(null)
    }
  }

  const filteredCourses = courses.filter((course) => {
    const matchesSearch = [
      course.title,
      course.description,
      course.category,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(search.toLowerCase())

    const matchesFilter =
      filter === 'ALL' || course.status === filter

    return matchesSearch && matchesFilter
  })

  const publishedCount = courses.filter(
    (course) => course.status === 'PUBLISHED'
  ).length

  const draftCount = courses.filter(
    (course) => course.status === 'DRAFT'
  ).length

  return (
    <div className="space-y-8">
      {/* Page heading */}
      <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-violet-600">
            <GraduationCap size={18} />
            Instructor workspace
          </div>

          <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
            Course Management
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Create, manage and publish your learning experiences.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-600/20 transition hover:bg-violet-700"
        >
          <Plus size={18} />
          Create course
        </button>
      </section>

      {/* Notifications */}
      {message && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
        >
          {message}
        </div>
      )}

      {error && !modalOpen && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* Statistics */}
      <section className="grid gap-4 sm:grid-cols-3">
        {[
          {
            label: 'Total courses',
            value: courses.length,
            icon: BookOpen,
            color: 'bg-violet-50 text-violet-600',
          },
          {
            label: 'Published courses',
            value: publishedCount,
            icon: Eye,
            color: 'bg-emerald-50 text-emerald-600',
          },
          {
            label: 'Draft courses',
            value: draftCount,
            icon: FileText,
            color: 'bg-amber-50 text-amber-600',
          },
        ].map(({ label, value, icon: Icon, color }) => (
          <div
            key={label}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${color}`}>
              <Icon size={21} />
            </div>

            <p className="mt-5 text-2xl font-bold text-slate-900">
              {value}
            </p>

            <p className="mt-1 text-sm text-slate-500">{label}</p>
          </div>
        ))}
      </section>

      {/* Course listing */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Your courses
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Manage all your published and draft courses.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative">
                <Search
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  type="search"
                  placeholder="Search courses..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-violet-500 sm:w-56"
                />
              </div>

              <select
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-violet-500"
              >
                <option value="ALL">All courses</option>
                <option value="PUBLISHED">Published</option>
                <option value="DRAFT">Draft</option>
                <option value="ARCHIVED">Archived</option>
              </select>

              <button
                onClick={fetchCourses}
                disabled={loading}
                aria-label="Refresh courses"
                className="flex items-center justify-center rounded-xl border border-slate-200 px-3 py-2.5 text-slate-600 hover:bg-slate-50"
              >
                <RefreshCw
                  size={17}
                  className={loading ? 'animate-spin' : ''}
                />
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 size={30} className="animate-spin text-violet-600" />
          </div>
        ) : filteredCourses.length === 0 ? (
          <div className="px-6 py-20 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
              <BookOpen size={30} />
            </div>

            <h3 className="mt-5 font-semibold text-slate-900">
              {courses.length === 0
                ? 'No courses created yet'
                : 'No matching courses'}
            </h3>

            <p className="mt-2 text-sm text-slate-500">
              {courses.length === 0
                ? 'Create your first course and start building your learning platform.'
                : 'Try changing your search or filter.'}
            </p>

            {courses.length === 0 && (
              <button
                onClick={openCreateModal}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-700"
              >
                <Plus size={17} />
                Create your first course
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredCourses.map((course) => {
              const isPublished = course.status === 'PUBLISHED'
              const isArchived = course.status === 'ARCHIVED'

              return (
                <article
                  key={course.id}
                  className="flex flex-col justify-between gap-5 p-5 transition hover:bg-slate-50/70 sm:p-6 xl:flex-row xl:items-center"
                >
                  <div className="flex min-w-0 gap-4">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-100 to-indigo-100 text-violet-600">
                      <BookOpen size={25} />
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">
                          {course.title}
                        </h3>

                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            isPublished
                              ? 'bg-emerald-50 text-emerald-700'
                              : isArchived
                                ? 'bg-slate-100 text-slate-600'
                                : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {course.status || 'DRAFT'}
                        </span>
                      </div>

                      <p className="mt-1 line-clamp-2 max-w-2xl text-sm leading-6 text-slate-500">
                        {course.description}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-400">
                        {course.category && (
                          <span>{course.category}</span>
                        )}

                        <span className="inline-flex items-center gap-1">
                          <Users size={14} />
                          {course._count?.enrollments ?? 0} students
                        </span>

                        <span className="inline-flex items-center gap-1">
                          <FileText size={14} />
                          {course._count?.materials ?? 0} materials
                        </span>

                        <span className="inline-flex items-center gap-1">
                          <ClipboardCheck size={14} />
                          {course._count?.quizzes ?? 0} quizzes
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 xl:shrink-0">
                    <button
                      onClick={() => openEditModal(course)}
                      disabled={isArchived}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Pencil size={15} />
                      Edit
                    </button>

                    {!isArchived && (
                      <button
                        onClick={() => handleStatusChange(course)}
                        disabled={actionId === course.id}
                        className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2.5 text-sm font-semibold transition disabled:opacity-50 ${
                          isPublished
                            ? 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                            : 'bg-violet-600 text-white hover:bg-violet-700'
                        }`}
                      >
                        {actionId === course.id ? (
                          <Loader2 size={15} className="animate-spin" />
                        ) : isPublished ? (
                          <EyeOff size={15} />
                        ) : (
                          <Eye size={15} />
                        )}

                        {isPublished ? 'Unpublish' : 'Publish'}
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal()
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="course-modal-title"
            className="my-auto w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl sm:p-8"
          >
            <div className="mb-7 flex items-start justify-between">
              <div>
                <h2
                  id="course-modal-title"
                  className="text-xl font-bold text-slate-900"
                >
                  {editingCourse ? 'Edit course' : 'Create new course'}
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Enter the details of your learning course.
                </p>
              </div>

              <button
                onClick={closeModal}
                disabled={saving}
                aria-label="Close dialog"
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={20} />
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="course-title"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Course title
                </label>

                <input
                  id="course-title"
                  name="title"
                  value={form.title}
                  onChange={handleChange}
                  minLength={3}
                  maxLength={150}
                  required
                  placeholder="e.g. Complete Python Programming"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10"
                />
              </div>

              <div>
                <label
                  htmlFor="course-description"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Description
                </label>

                <textarea
                  id="course-description"
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                  minLength={10}
                  maxLength={5000}
                  rows={5}
                  required
                  placeholder="Describe what students will learn in this course..."
                  className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 text-sm leading-6 outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10"
                />
                <p className="mt-1 text-right text-xs text-slate-400">
                  {form.description.length}/5000
                </p>
              </div>

              <div>
                <label
                  htmlFor="course-category"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Category
                </label>

                <input
                  id="course-category"
                  name="category"
                  value={form.category}
                  onChange={handleChange}
                  maxLength={100}
                  placeholder="e.g. Programming, AI, Mathematics"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10"
                />
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 size={17} className="animate-spin" />
                  ) : (
                    <Save size={17} />
                  )}

                  {saving
                    ? 'Saving...'
                    : editingCourse
                      ? 'Save changes'
                      : 'Create course'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
