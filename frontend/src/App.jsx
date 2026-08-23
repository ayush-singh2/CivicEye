import { Routes, Route } from 'react-router-dom'
import Home from './pages/Home.jsx'
import Community from './pages/Community.jsx'
import Report from './pages/Report.jsx'
import Track from './pages/Track.jsx'
import Success from './pages/Success.jsx'
import MapView from './pages/MapView.jsx'
import Simulator from './pages/Simulator.jsx'
import Dashcam from './pages/Dashcam.jsx'
// auth
import RoleChoice from './pages/auth/RoleChoice.jsx'
import CitizenLogin from './pages/auth/CitizenLogin.jsx'
import StaffLogin from './pages/auth/StaffLogin.jsx'
import Signup from './pages/auth/Signup.jsx'
import RequestDemo from './pages/auth/RequestDemo.jsx'
import OpsPicker from './pages/OpsPicker.jsx'
import RequireRole from './components/site/RequireRole.jsx'
// ops dashboards
import FieldOfficer from './pages/ops/FieldOfficer.jsx'
import WardOfficer from './pages/ops/WardOfficer.jsx'
import DeptHead from './pages/ops/DeptHead.jsx'
import Commissioner from './pages/ops/Commissioner.jsx'
import DriverDashboard from './pages/ops/DriverDashboard.jsx'
import AdminConsole from './pages/ops/AdminConsole.jsx'
import { Navigate } from 'react-router-dom'

// EXACT-role guards — each stakeholder can reach ONLY its own console.
const only = (role, el) => <RequireRole roles={[role]}>{el}</RequireRole>

export default function App() {
  return (
    <Routes>
      {/* marketing + auth */}
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<RoleChoice />} />
      <Route path="/login/citizen" element={<CitizenLogin />} />
      <Route path="/login/staff" element={<StaffLogin />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/request-demo" element={<RequestDemo />} />

      {/* citizen app (open) */}
      <Route path="/community" element={<Community />} />
      <Route path="/report" element={<Report />} />
      <Route path="/track" element={<Track />} />
      <Route path="/track/:trackingId" element={<Track />} />
      <Route path="/success" element={<Success />} />
      <Route path="/map" element={<MapView />} />

      {/* capture */}
      <Route path="/simulator" element={<Simulator />} />
      <Route path="/dashcam" element={<Dashcam />} />

      {/* municipality portal — strict per-role, each reachable ONLY by its role */}
      <Route path="/portal/field" element={only('field', <FieldOfficer />)} />
      <Route path="/portal/ward" element={only('ward', <WardOfficer />)} />
      <Route path="/portal/dept" element={only('dept', <DeptHead />)} />
      <Route path="/portal/commissioner" element={only('commissioner', <Commissioner />)} />
      <Route path="/portal/driver" element={only('driver', <DriverDashboard />)} />
      <Route path="/portal/admin" element={only('admin', <AdminConsole />)} />
      {/* legacy /ops/* → redirect to the role picker (RequireRole then routes each to its home) */}
      <Route path="/ops" element={<Navigate to="/login" replace />} />
      <Route path="/ops/*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}
