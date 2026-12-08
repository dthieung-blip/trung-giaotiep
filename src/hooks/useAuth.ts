import { useCallback, useState } from 'react';
import type { AuthSession, SavedAccountSummary } from '../types/learning';
import {
  getCurrentSession,
  getGuestStoredXp,
  listSavedAccounts,
  loginAccount,
  logoutAccount,
  registerAccount,
  type AuthResult,
} from '../utils/authStorage';

export type AuthModalMode = 'login' | 'register';

export interface UseAuthReturn {
  session: AuthSession | null;
  savedAccounts: SavedAccountSummary[];
  guestXp: number;
  isAuthModalOpen: boolean;
  authModalMode: AuthModalMode;
  openAuthModal: (mode?: AuthModalMode) => void;
  closeAuthModal: () => void;
  register: (
    displayName: string,
    password: string,
    options?: { adoptGuestProgress?: boolean },
  ) => Promise<AuthResult>;
  login: (username: string, password: string) => Promise<AuthResult>;
  logout: () => void;
}

export function useAuth(): UseAuthReturn {
  const [session, setSession] = useState<AuthSession | null>(() => getCurrentSession());
  const [savedAccounts, setSavedAccounts] = useState<SavedAccountSummary[]>(() =>
    listSavedAccounts(),
  );
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('login');
  const [guestXp, setGuestXp] = useState<number>(() => getGuestStoredXp());

  const refreshMeta = useCallback(() => {
    setSavedAccounts(listSavedAccounts());
    setGuestXp(getGuestStoredXp());
  }, []);

  const openAuthModal = useCallback(
    (mode?: AuthModalMode) => {
      refreshMeta();
      const accounts = listSavedAccounts();
      setAuthModalMode(mode ?? (accounts.length > 0 ? 'login' : 'register'));
      setIsAuthModalOpen(true);
    },
    [refreshMeta],
  );

  const closeAuthModal = useCallback(() => {
    setIsAuthModalOpen(false);
  }, []);

  const register = useCallback(
    async (
      displayName: string,
      password: string,
      options?: { adoptGuestProgress?: boolean },
    ): Promise<AuthResult> => {
      const result = await registerAccount(displayName, password, options);
      if (result.ok) {
        setSession(result.session);
        setIsAuthModalOpen(false);
        refreshMeta();
      }
      return result;
    },
    [refreshMeta],
  );

  const login = useCallback(
    async (username: string, password: string): Promise<AuthResult> => {
      const result = await loginAccount(username, password);
      if (result.ok) {
        setSession(result.session);
        setIsAuthModalOpen(false);
        refreshMeta();
      }
      return result;
    },
    [refreshMeta],
  );

  const logout = useCallback(() => {
    logoutAccount();
    setSession(null);
    refreshMeta();
  }, [refreshMeta]);

  return {
    session,
    savedAccounts,
    guestXp,
    isAuthModalOpen,
    authModalMode,
    openAuthModal,
    closeAuthModal,
    register,
    login,
    logout,
  };
}
