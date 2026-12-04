import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { isValidStudentEmail, ROLE_HOME, ROLES, STUDENT_EMAIL_DOMAIN } from '../config/constants.js';
import { isSupabaseConfigured } from '../services/supabaseClient.js';
import { supabaseRepository } from '../services/supabaseRepository.js';

const AUTH_STORAGE_KEY = 'registrar_express_auth_v1';

const AuthContext = createContext(null);

function loadPersistedUser() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => loadPersistedUser());

  const persistUser = useCallback((nextUser) => {
    setUser(nextUser);
    try {
      if (nextUser) {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextUser));
      } else {
        localStorage.removeItem(AUTH_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  /**
   * Authenticates strictly against Supabase `public.users`.
   */
  const login = useCallback(
    async (email, password, expectedRole = null) => {
      if (!isSupabaseConfigured) {
        return {
          ok: false,
          error:
            'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.',
        };
      }

      if (expectedRole === ROLES.STUDENT && !isValidStudentEmail(email)) {
        return {
          ok: false,
          error: `Student login requires a valid ${STUDENT_EMAIL_DOMAIN} email address.`,
        };
      }

      try {
        const dbUser = await supabaseRepository.authenticateUser(
          email,
          password,
          expectedRole
        );
        if (!dbUser) {
          return {
            ok: false,
            error: 'Invalid email, password, or role.',
          };
        }
        persistUser(dbUser);
        return {
          ok: true,
          user: dbUser,
          redirectTo: ROLE_HOME[dbUser.role],
        };
      } catch (err) {
        return {
          ok: false,
          error: `Authentication error: ${err.message}`,
        };
      }
    },
    [persistUser]
  );

  const loginByRole = useCallback(
    async (role) => {
      if (!isSupabaseConfigured) {
        return {
          ok: false,
          error:
            'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.',
        };
      }

      try {
        const dbUser = await supabaseRepository.findUserByRole(role);
        if (!dbUser) {
          return {
            ok: false,
            error: `No '${role}' account found in Supabase public.users. Run supabase/schema.sql first.`,
          };
        }
        persistUser(dbUser);
        return {
          ok: true,
          user: dbUser,
          redirectTo: ROLE_HOME[dbUser.role],
        };
      } catch (err) {
        return {
          ok: false,
          error: `Supabase lookup error: ${err.message}`,
        };
      }
    },
    [persistUser]
  );

  const logout = useCallback(() => {
    persistUser(null);
  }, [persistUser]);

  const value = useMemo(
    () => ({
      user,
      role: user?.role || null,
      isAuthenticated: Boolean(user),
      homeRoute: user ? ROLE_HOME[user.role] : '/',
      login,
      loginByRole,
      logout,
    }),
    [user, login, loginByRole, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>.');
  }
  return ctx;
}
