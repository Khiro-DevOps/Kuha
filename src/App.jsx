import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { SystemProvider } from './context/SystemContext.jsx';
import Role from './components/Role.jsx';
import { ROLES } from './config/constants.js';
import LoginPage from './pages/LoginPage.jsx';
import StudentPortal from './pages/StudentPortal.jsx';
import RegistrarKiosk from './pages/RegistrarKiosk.jsx';
import RegistrarLayout from './pages/registrar/RegistrarLayout.jsx';
import OverviewPage from './pages/registrar/OverviewPage.jsx';
import Station1FeedPage from './pages/registrar/Station1FeedPage.jsx';
import Station2QueuePage from './pages/registrar/Station2QueuePage.jsx';
import LockedTicketsPage from './pages/registrar/LockedTicketsPage.jsx';
import AuditLogsPage from './pages/registrar/AuditLogsPage.jsx';
import SystemHealthPage from './pages/registrar/SystemHealthPage.jsx';

export default function App() {
  return (
    <AuthProvider>
      <SystemProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LoginPage />} />
            <Route
              path="/student"
              element={
                <Role allowed={[ROLES.STUDENT]}>
                  <StudentPortal />
                </Role>
              }
            />
            <Route
              path="/kiosk"
              element={
                <Role allowed={[ROLES.KIOSK]}>
                  <RegistrarKiosk />
                </Role>
              }
            />
            <Route
              path="/registrar"
              element={
                <Role allowed={[ROLES.REGISTRAR]}>
                  <RegistrarLayout />
                </Role>
              }
            >
              <Route index element={<OverviewPage />} />
              <Route path="station-1" element={<Station1FeedPage />} />
              <Route path="station-2" element={<Station2QueuePage />} />
              <Route path="locked" element={<LockedTicketsPage />} />
              <Route path="audit" element={<AuditLogsPage />} />
              <Route path="health" element={<SystemHealthPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </SystemProvider>
    </AuthProvider>
  );
}
