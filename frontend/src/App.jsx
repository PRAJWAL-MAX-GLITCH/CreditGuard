import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import LoadingSpinner from './components/common/LoadingSpinner'
import ProtectedRoute from './components/ProtectedRoute'
import { AuthProvider } from './context/AuthContext'
import DashboardLayout from './layouts/DashboardLayout'
import MainLayout from './layouts/MainLayout'

const AddCard = lazy(() => import('./pages/AddCard'))
const AddPayment = lazy(() => import('./pages/AddPayment'))
const AIAssistant = lazy(() => import('./pages/AIAssistant'))
const CardDetails = lazy(() => import('./pages/CardDetails'))
const Cards = lazy(() => import('./pages/Cards'))
const CreditInsights = lazy(() => import('./pages/CreditInsights'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const HomePage = lazy(() => import('./pages/HomePage'))
const Login = lazy(() => import('./pages/Login'))
const NotificationCenter = lazy(() => import('./pages/NotificationCenter'))
const PaymentHistory = lazy(() => import('./pages/PaymentHistory'))
const Payments = lazy(() => import('./pages/Payments'))
const Profile = lazy(() => import('./pages/Profile'))
const Register = lazy(() => import('./pages/Register'))
const Reminders = lazy(() => import('./pages/Reminders'))
const ReminderSettings = lazy(() => import('./pages/ReminderSettings'))
const Settings = lazy(() => import('./pages/Settings'))
const UpcomingPayments = lazy(() => import('./pages/UpcomingPayments'))

function PrivatePage({ children }) {
  return (
    <ProtectedRoute>
      <DashboardLayout>
        <Suspense fallback={<LoadingSpinner message="Loading page..." />}>
          {children}
        </Suspense>
      </DashboardLayout>
    </ProtectedRoute>
  )
}

function PublicPage({ children }) {
  return (
    <MainLayout>
      <Suspense fallback={<LoadingSpinner message="Loading page..." />}>
        {children}
      </Suspense>
    </MainLayout>
  )
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public routes */}
          <Route path="/" element={<PublicPage><HomePage /></PublicPage>} />
          <Route
            path="/login"
            element={
              <Suspense fallback={<LoadingSpinner message="Loading..." />}>
                <Login />
              </Suspense>
            }
          />
          <Route
            path="/register"
            element={
              <Suspense fallback={<LoadingSpinner message="Loading..." />}>
                <Register />
              </Suspense>
            }
          />

          {/* Authenticated SaaS Dashboard routes */}
          <Route path="/dashboard" element={<PrivatePage><Dashboard /></PrivatePage>} />
          <Route path="/cards" element={<PrivatePage><Cards /></PrivatePage>} />
          <Route path="/cards/new" element={<PrivatePage><AddCard /></PrivatePage>} />
          <Route path="/cards/:cardId" element={<PrivatePage><CardDetails /></PrivatePage>} />
          <Route path="/payments" element={<PrivatePage><Payments /></PrivatePage>} />
          <Route path="/payments/new" element={<PrivatePage><AddPayment /></PrivatePage>} />
          <Route path="/payments/history" element={<PrivatePage><PaymentHistory /></PrivatePage>} />
          <Route path="/upcoming" element={<PrivatePage><UpcomingPayments /></PrivatePage>} />
          <Route path="/reminders" element={<PrivatePage><Reminders /></PrivatePage>} />
          <Route path="/reminders/settings" element={<PrivatePage><ReminderSettings /></PrivatePage>} />
          <Route path="/notifications" element={<PrivatePage><NotificationCenter /></PrivatePage>} />
          <Route path="/insights" element={<PrivatePage><CreditInsights /></PrivatePage>} />
          <Route path="/ai-assistant" element={<PrivatePage><AIAssistant /></PrivatePage>} />
          <Route path="/settings" element={<PrivatePage><Settings /></PrivatePage>} />
          <Route path="/profile" element={<PrivatePage><Profile /></PrivatePage>} />

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
