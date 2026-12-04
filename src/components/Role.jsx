import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLE_HOME } from '../config/constants.js';

/**
 * Role-based route guard component.
 * - Redirects unauthenticated visitors to `/` (Direct Login).
 * - Redirects authenticated users whose role is not in `allowed` to their own role's workspace.
 */
export default function Role({ allowed = [], children }) {
  const { isAuthenticated, role } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  if (allowed.length > 0 && !allowed.includes(role)) {
    return <Navigate to={ROLE_HOME[role] || '/'} replace />;
  }

  return children;
}
