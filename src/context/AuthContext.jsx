import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { MOCK_USERS, ROLE_HOME } from '../data/mockData.js';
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
   * Authenticates against Supabase `public.users` when configured,
   * falling back to local mock accounts when `.env` is not set.
   */
  const login = useCallback(
    async (email, password, expectedRole = null) => {
      if (isSupabaseConfigured) {
        try {
          const dbUser = await supabaseRepository.authenticateUser(
            email,
            password,
            expectedRole
          );
          if (!dbUser) {
            return {
              ok: false,
              error: 'Invalid credentials for the selected role in Supabase.',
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
            error: `Supabase auth error: ${err.message}`,
          };
        }
      }

      const normalizedEmail = String(email || '').trim().toLowerCase();
      const matched = MOCK_USERS.find(
        (account) =>
          account.email.toLowerCase() === normalizedEmail &&
          account.password === password &&
          (!expectedRole || account.role === expectedRole)
      );

      if (!matched) {
        return {
          ok: false,
          error: 'Invalid credentials for the selected role. Use one of the demo accounts below.',
        };
      }

      const { password: _hidden, ...safeUser } = matched;
      persistUser(safeUser);
      return {
        ok: true,
        user: safeUser,
        redirectTo: ROLE_HOME[safeUser.role],
      };
    },
    [persistUser]
  );

  const loginAsDemoRole = useCallback(
    async (role) => {
      if (isSupabaseConfigured) {
        try {
          const dbUser = await supabaseRepository.findUserByRole(role);
          if (!dbUser) {
            return {
              ok: false,
              error: `No '${role}' user found in Supabase public.users. Run supabase/schema.sql first.`,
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
      }

      const matched = MOCK_USERS.find((account) => account.role === role);
      if (!matched) {
        return { ok: false, error: 'Unknown role.' };
      }
      const { password: _hidden, ...safeUser } = matched;
      persistUser(safeUser);
      return {
        ok: true,
        user: safeUser,
        redirectTo: ROLE_HOME[safeUser.role],
      };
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
      loginAsDemoRole,
      logout,
    }),
    [user, login, loginAsDemoRole, logout]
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
