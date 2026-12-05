import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { AdminModuleProvider } from './AdminBridge.jsx'
import useAdminData from './useAdminData.js'

/**
 * S17, S18, S20–S23 load server data independently of the Phase 4 mock DataContext.
 */
export default function AdminWorkspace({ children }) {
  const auth = useAuth()
  const data = useAdminData(auth.user)
  const navigate = useNavigate()

  return (
    <AdminModuleProvider auth={auth} data={data} navigate={navigate}>
      {children}
    </AdminModuleProvider>
  )
}
