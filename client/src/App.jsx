import StudentQuizHistory from './pages/student/StudentQuizHistory'
import QuizResult from './pages/student/QuizResult'
import QuizAttempt from './pages/student/QuizAttempt'
import StudentQuizzes from './pages/student/StudentQuizzes'
import QuizReview from './pages/instructor/QuizReview'
import AIQuizGenerator from './pages/instructor/AIQuizGenerator'
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useNavigate,
} from 'react-router-dom'

import { useEffect } from 'react'

import { useAuth } from './context/AuthContext'
import AuthLayout from './layouts/AuthLayout'
import MainLayout from './layouts/MainLayout'
import ProtectedRoute from './components/common/ProtectedRoute'

import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import NotFound from './pages/NotFound'

import StudentDashboard from './pages/student/StudentDashboard'
import MyLearning from './pages/student/MyLearning'
import CourseDetails from './pages/courses/CourseDetails'

import InstructorDashboard from './pages/instructor/InstructorDashboard'
import InstructorCourses from './pages/instructor/InstructorCourses'
import MaterialUpload from './pages/instructor/MaterialUpload'

function HomeRedirect() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-violet-200 border-t-violet-600" />
      </div>
    )
  }

  if (!user) return <Navigate to="/login" replace />

  return (
    <Navigate
      to={user.role === 'INSTRUCTOR' ? '/instructor' : '/student'}
      replace
    />
  )
}

function WorkspacePlaceholder({ title, description }) {
  const navigate = useNavigate()

  return (
    <div className="rounded-3xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
      <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
      <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-slate-500">
        {description}
      </p>
      <button
        onClick={() => navigate(-1)}
        className="mt-6 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-700"
      >
        Go back
      </button>
    </div>
  )
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />

      <Route element={<AuthLayout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>

      <Route element={<ProtectedRoute allowedRoles={['STUDENT']} />}>
  <Route element={<MainLayout />}>
    <Route path="/student" element={<StudentDashboard />} />

    <Route path="/student/courses" element={<MyLearning />} />

    {/* Student Assessments */}
    <Route
      path="/student/quizzes"
      element={<StudentQuizzes />}
    />
    {/* Student Quiz History */}
<Route
  path="/student/quiz-history"
  element={<StudentQuizHistory />}
/>

    {/* Start Quiz */}
    <Route
      path="/student/quizzes/:quizId/attempt"
      element={<QuizAttempt />}
    />

    {/* Detailed Quiz Result */}
    <Route
      path="/student/quizzes/attempts/:attemptId/result"
      element={<QuizResult />}
    />

    <Route path="/courses/:courseId" element={<CourseDetails />} />
  </Route>
</Route>
      <Route element={<ProtectedRoute allowedRoles={['INSTRUCTOR']} />}>
        <Route element={<MainLayout />}>
          <Route path="/instructor" element={<InstructorDashboard />} />

          <Route path="/instructor/courses" element={<InstructorCourses />} />

          <Route
            path="/instructor/materials/upload"
            element={<MaterialUpload />}
          />

          <Route
            path="/instructor/courses/:courseId"
            element={
              <WorkspacePlaceholder
                title="Manage Course"
                description="Course materials and course settings will appear here."
              />
            }
          />

         <Route
  path="/instructor/quizzes"
  element={<AIQuizGenerator />}
/>
<Route
  path="/instructor/quizzes/:quizId/review"
  element={<QuizReview />}
/>
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}

export default function App() {
  const { user } = useAuth()

  useEffect(() => {
    document.title = 'LearnAI | AI-Powered Learning Platform'
  }, [user])

  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}
