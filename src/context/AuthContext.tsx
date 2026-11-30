import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import { apiRequest } from '../lib/api';
import { auth, googleAuthProvider } from '../lib/firebase';

export type UserRole = 'CANDIDATE' | 'HR' | 'COMPANY_ADMIN' | 'PLATFORM_ADMIN';

export interface AuthUser {
  id: number;
  uid: string;
  email: string;
  name: string;
  role: UserRole;
  isDemo: boolean;
  isActive: boolean;
}

export interface ProfileBundle {
  user: AuthUser;
  candidateProfile: {
    phone: string | null;
    location: string | null;
    currentTitle: string | null;
    experienceYears: number | null;
    skills: string | null;
    linkedinUrl: string | null;
    bio: string | null;
  } | null;
  hrProfile: {
    id: number;
    companyId: number | null;
    corporateEmail: string;
    designation: string;
    employeeId: string | null;
    verificationStatus: string;
  } | null;
  hrCompany: {
    id: number;
    name: string;
    emailDomain: string;
    verificationStatus: string;
  } | null;
  managedCompanies: Array<{
    id: number;
    name: string;
    emailDomain: string;
    verificationStatus: string;
  }>;
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  profile: ProfileBundle | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    role: 'CANDIDATE' | 'HR' | 'COMPANY_ADMIN';
    companyId?: number;
    designation?: string;
    employeeId?: string;
  }) => Promise<AuthUser>;
  demoLogin: (email: string) => Promise<AuthUser>;
  loginWithGoogle: () => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Keep JWT / ID token strictly in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<ProfileBundle | null>(null);
  const [loading, setLoading] = useState(false);

  const loadProfileWithToken = useCallback(async (authToken: string) => {
    const data = await apiRequest<ProfileBundle>('/api/auth/me', {
      token: authToken,
    });
    setProfile(data);
    setUser(data.user);
    return data.user;
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!token) return;
    await loadProfileWithToken(token);
  }, [token, loadProfileWithToken]);

  useEffect(() => {
    if (!token) {
      setProfile(null);
      return;
    }
    loadProfileWithToken(token).catch(() => {
      setToken(null);
      setUser(null);
      setProfile(null);
    });
  }, [token, loadProfileWithToken]);

  const login = async (email: string, password: string): Promise<AuthUser> => {
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: AuthUser }>(
        '/api/auth/login',
        {
          method: 'POST',
          body: { email, password },
        }
      );
      setToken(res.token);
      setUser(res.user);
      return res.user;
    } finally {
      setLoading(false);
    }
  };

  const register = async (payload: {
    name: string;
    email: string;
    password: string;
    role: 'CANDIDATE' | 'HR' | 'COMPANY_ADMIN';
    companyId?: number;
    designation?: string;
    employeeId?: string;
  }): Promise<AuthUser> => {
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: AuthUser }>(
        '/api/auth/register',
        {
          method: 'POST',
          body: payload,
        }
      );
      setToken(res.token);
      setUser(res.user);
      return res.user;
    } finally {
      setLoading(false);
    }
  };

  const demoLogin = async (email: string): Promise<AuthUser> => {
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: AuthUser }>(
        '/api/auth/demo-login',
        {
          method: 'POST',
          body: { email },
        }
      );
      setToken(res.token);
      setUser(res.user);
      return res.user;
    } finally {
      setLoading(false);
    }
  };

  const loginWithGoogle = async (): Promise<AuthUser> => {
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await cred.user.getIdToken();
      setToken(idToken);
      const loadedUser = await loadProfileWithToken(idToken);
      return loadedUser;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    setToken(null);
    setUser(null);
    setProfile(null);
    try {
      await signOut(auth);
    } catch {
      // Ignore if not signed in via Firebase
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        profile,
        loading,
        login,
        register,
        demoLogin,
        loginWithGoogle,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
