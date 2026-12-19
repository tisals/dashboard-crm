import { useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider } from './context/ThemeContext'
import { AuthProvider, useAuth } from './context/AuthContext'
import { FiltroTenantProvider } from './context/FiltroTenantContext'
import { Sidebar } from './components/layout/Sidebar'
import { BottomNav } from './components/layout/BottomNav'
import { Header } from './components/layout/Header'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { ForgotPasswordPage } from './pages/ForgotPasswordPage'
import { DashboardPage } from './pages/DashboardPage'
import { DirectorioPage } from './pages/DirectorioPage'
import { CRMPage } from './pages/CRMPage'
import { CRMLayout } from './pages/CRMLayout'
import { PipelineAdmin } from './pages/PipelineAdmin'
import BotSessionsIndexPage from './pages/bot-sessions/BotSessionsIndexPage'
import BotSessionDetailPage from './pages/bot-sessions/BotSessionDetailPage'
import { OperacionesPage, FinanzasPage, TalentosPage } from './pages/ModulosPages'
import { SeguridadDashboardPage } from './pages/SeguridadDashboardPage'
import { MarcasPage } from './pages/MarcasPage'
import { UsuariosPage } from './pages/UsuariosPage'
import { ContactosPage } from './pages/ContactosPage'
import { CiudadesPage } from './pages/CiudadesPage'
import { ProductosPage } from './pages/ProductosPage'
import { MaestrosPage } from './pages/MaestrosPage'
import { SeguimientosPage } from './pages/SeguimientosPage'
import { FrioCampanasPage } from './pages/FrioCampanasPage'
import { FrioCuentasPage } from './pages/FrioCuentasPage'
import { SeguimientoCalendarioPage } from './pages/SeguimientoCalendarioPage'
import { PersonasPage } from './pages/PersonasPage'
import { AppsPorEntidadPage } from './pages/AppsPorEntidadPage'
import { UsuarioPermisosPage } from './pages/UsuarioPermisosPage'
import RolesPorAppPage from './pages/RolesPorAppPage'
import './index.css'
import { ToastContainer } from './components/Toast'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      refetchOnWindowFocus: true,
      staleTime: 300000, // 5 min
    },
  },
})

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <FiltroTenantProvider>
            <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
              <Routes>
                {/* Public routes */}
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />

                {/* Protected routes */}
                <Route path="/*" element={<ProtectedLayout />} />
              </Routes>
              <ToastContainer />
            </BrowserRouter>
          </FiltroTenantProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  )
}

function ProtectedLayout() {
  const { isAuthenticated } = useAuth()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  function handleMobileNavClick() {
    setMobileMenuOpen(false)
  }

  return (
    <div className="h-screen flex flex-col md:flex-row overflow-hidden">
      {/* Sidebar - Desktop */}
      <div className="hidden md:block">
        <Sidebar onMobileNavClick={handleMobileNavClick} />
      </div>

      {/* Mobile sidebar overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          {/* Sidebar */}
          <div className="absolute left-0 top-0 h-full">
            <Sidebar onMobileNavClick={handleMobileNavClick} />
          </div>
        </div>
      )}

      {/* Contenido principal */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        <Header onMenuToggle={() => setMobileMenuOpen(prev => !prev)} mobileMenuOpen={mobileMenuOpen} />

        <main className="flex-1 overflow-y-auto overflow-x-hidden p-4 pb-20 md:pb-4">
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/directorio" element={<DirectorioPage />} />
            <Route path="/crm" element={<CRMLayout />}>
              <Route index element={<Navigate to="/crm/oportunidad" replace />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="pipelines" element={<PipelineAdmin />} />
              <Route path="oportunidad" element={<CRMPage />} />
              <Route path="frio" element={<FrioCampanasPage />} />
              <Route path="frio/cuentas" element={<FrioCuentasPage />} />
            </Route>
            <Route path="/bot-sessions" element={<BotSessionsIndexPage />} />
            <Route path="/bot-sessions/:key" element={<BotSessionDetailPage />} />
            <Route path="/operaciones" element={<OperacionesPage />} />
            <Route path="/finanzas" element={<FinanzasPage />} />
            <Route path="/talento" element={<TalentosPage />} />
            <Route path="/seguridad" element={<SeguridadDashboardPage />} />
            <Route path="/marcas" element={<MarcasPage />} />
            <Route path="/usuarios" element={<UsuariosPage />} />
            <Route path="/contactos" element={<ContactosPage />} />
            <Route path="/ciudades" element={<CiudadesPage />} />
            <Route path="/productos" element={<ProductosPage />} />
            <Route path="/maestros" element={<MaestrosPage />} />
            <Route path="/erp" element={<DashboardPage />} />
            <Route path="/seguimientos/calendario" element={<SeguimientoCalendarioPage />} />
            <Route path="/seguimientos" element={<SeguimientosPage />} />
            <Route path="/settings/personas" element={<PersonasPage />} />
            <Route path="/settings/apps" element={<AppsPorEntidadPage />} />
            <Route path="/settings/usuarios/:userId/permisos" element={<UsuarioPermisosPage />} />
            <Route path="/settings/roles-por-app" element={<RolesPorAppPage />} />
          </Routes>
        </main>

        {/* Bottom Nav - Mobile */}
        <BottomNav />
      </div>
    </div>
  )
}

export default App