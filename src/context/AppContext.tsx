import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  AdminRole,
  LanguageCode,
  MainRoute,
  NotificationItem,
  Season,
  UserPrivateInfo,
  UserProfile,
} from '../types/marketplace';

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface AppContextValue {
  user: User | null;
  authReady: boolean;
  dbConnected: boolean;
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  isAdmin: boolean;
  adminRole: AdminRole | null;
  lang: LanguageCode;
  setLang: (code: LanguageCode) => void;
  route: MainRoute;
  setRoute: (route: MainRoute) => void;
  selectedSeason: Season | 'All';
  setSelectedSeason: (season: Season | 'All') => void;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  notifications: NotificationItem[];
  unreadCount: number;
  refreshProfile: () => Promise<void>;
  handleSignIn: () => Promise<void>;
  handleSignOut: () => Promise<void>;
  toast: ToastState | null;
  showToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
  createNotification: (recipientId: string, type: NotificationItem['type'], title: string, body: string) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [dbConnected, setDbConnected] = useState(true);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminRole, setAdminRole] = useState<AdminRole | null>(null);
  const [lang, setLangState] = useState<LanguageCode>('en');
  const [route, setRoute] = useState<MainRoute>('home');
  const [selectedSeason, setSelectedSeason] = useState<Season | 'All'>('All');
  const [globalSearch, setGlobalSearch] = useState('');
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, tone: 'success' | 'error' | 'info' = 'info') => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const setLang = useCallback((code: LanguageCode) => {
    setLangState(code);
    try {
      localStorage.setItem('eafc_lang', code);
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('eafc_lang') as LanguageCode | null;
      if (saved && ['en', 'hi', 'mr', 'pa', 'te'].includes(saved)) {
        setLangState(saved);
      }
    } catch {
      // Ignore
    }
    testFirestoreConnection().then(setDbConnected);
  }, []);

  const loadUserRecords = useCallback(async (u: User) => {
    try {
      const profileSnap = await getDoc(doc(db, 'users', u.uid));
      if (profileSnap.exists()) {
        const data = profileSnap.data() as UserProfile;
        setProfile(data);
        if (data.preferredLanguage) {
          setLangState(data.preferredLanguage);
        }
      } else {
        setProfile(null);
      }

      const privSnap = await getDoc(doc(db, 'users', u.uid, 'private', 'info'));
      if (privSnap.exists()) {
        setPrivateInfo(privSnap.data() as UserPrivateInfo);
      } else {
        setPrivateInfo(null);
      }

      if (u.email === BOOTSTRAPPED_ADMIN_EMAIL && u.emailVerified) {
        setIsAdmin(true);
        setAdminRole('super_admin');
      } else {
        const adminSnap = await getDoc(doc(db, 'admins', u.uid));
        if (adminSnap.exists()) {
          setIsAdmin(true);
          setAdminRole(adminSnap.data().adminRole as AdminRole);
        } else {
          setIsAdmin(false);
          setAdminRole(null);
        }
      }
    } catch (error) {
      // Do not crash app on missing profile doc; surface real permission errors
      console.error('Error loading user profile:', error);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        await loadUserRecords(u);
      } else {
        setProfile(null);
        setPrivateInfo(null);
        setIsAdmin(false);
        setAdminRole(null);
        setNotifications([]);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [loadUserRecords]);

  // Live notification listener strictly gated on authReady + uid
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) return;
    const notifQuery = query(
      collection(db, 'notifications'),
      where('recipientId', '==', uid),
      limit(25),
    );
    const unsub = onSnapshot(
      notifQuery,
      (snap) => {
        const items: NotificationItem[] = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<NotificationItem, 'id'>),
          }))
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setNotifications(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'notifications');
      },
    );
    return unsub;
  }, [authReady, uid]);

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) {
      await loadUserRecords(auth.currentUser);
    }
  }, [loadUserRecords]);

  const handleSignIn = useCallback(async () => {
    try {
      const cred = await signInWithGoogle();
      showToast(`Welcome, ${cred.user.displayName || 'Member'}`, 'success');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Sign-in cancelled';
      if (!msg.includes('popup-closed-by-user')) {
        showToast('Unable to complete Google sign-in. Please allow popups and try again.', 'error');
      }
    }
  }, [showToast]);

  const handleSignOut = useCallback(async () => {
    await signOutUser();
    showToast('Signed out securely.', 'info');
  }, [showToast]);

  const createNotification = useCallback(
    async (recipientId: string, type: NotificationItem['type'], title: string, body: string) => {
      if (!auth.currentUser) return;
      const id = `ntf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      try {
        await setDoc(doc(db, 'notifications', id), {
          recipientId,
          type,
          title: title.slice(0, 120),
          body: body.slice(0, 300),
          isRead: false,
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        console.warn('Notification write skipped:', error);
      }
    },
    [],
  );

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <AppContext.Provider
      value={{
        user,
        authReady,
        dbConnected,
        profile,
        privateInfo,
        isAdmin,
        adminRole,
        lang,
        setLang,
        route,
        setRoute,
        selectedSeason,
        setSelectedSeason,
        globalSearch,
        setGlobalSearch,
        notifications,
        unreadCount,
        refreshProfile,
        handleSignIn,
        handleSignOut,
        toast,
        showToast,
        createNotification,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
