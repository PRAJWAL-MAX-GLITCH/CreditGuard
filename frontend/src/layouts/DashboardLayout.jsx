import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Navbar from '../components/layout/Navbar'
import Sidebar from '../components/layout/Sidebar'
import { useAuth } from '../context/AuthContext'

function DashboardLayout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    setSidebarOpen(false)
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex min-h-screen overflow-x-hidden bg-slate-100/80 text-slate-900">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onLogout={handleLogout}
      />

      <div className="flex min-w-0 flex-1 flex-col lg:pl-[260px]">
        <Navbar onMenuClick={() => setSidebarOpen(true)} />
        <main className="w-full flex-1 px-5 py-6 sm:px-8">
          {children}
        </main>
        <footer className="border-t border-slate-200/80 bg-white/70 px-6 py-3 text-center text-xs text-slate-500">
          CreditGuard &mdash; &ldquo;Never miss a payment. Build healthier credit habits.&rdquo;
        </footer>
      </div>
    </div>
  )
}

export default DashboardLayout
