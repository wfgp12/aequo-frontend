import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { registerSessionHandler } from '@/lib/api/authenticated';
import { login, devLogin, type LoginResponse, type User } from '@/lib/api/auth';
import { devSessionAvailable } from '@/lib/session/dev-session';
import { clearDrafts } from '@/lib/session/draft-store';
import { clearPendingSaves } from '@/lib/session/pending-saves';
import { auth } from '@/lib/session/firebase';
import { signInWithGoogle } from '@/lib/session/google-sign-in';
import { sessionStorage } from '@/lib/session/session-storage';
import { SessionUserContext } from '@/lib/session/session-user';

// La sesión es el JWT propio del backend (ADR-007); el ID Token de Firebase solo se usa en el login.
type Session = {
  accessToken: string;
  expiresAt: number;
  user: User;
  /** Entró con el usuario de prueba del backend (solo desarrollo). */
  test?: boolean;
};

type Status = 'loading' | 'signed-out' | 'active';

type SessionContext = {
  status: Status;
  session: Session | null;
  /** Abre el login de Google y crea la sesión. Devuelve false si el usuario cancela. */
  signIn: () => Promise<boolean>;
  /** Solo en desarrollo: entra con el usuario de prueba del backend (para Expo Go, donde no hay login de Google). */
  signInWithDevSession: () => Promise<void>;
  signOut: () => Promise<void>;
};

const Context = createContext<SessionContext | null>(null);

async function readStoredSession(): Promise<Session | null> {
  try {
    const savedItem = await sessionStorage.get();
    const session = savedItem ? (JSON.parse(savedItem) as Session) : null;
    if (session && session.expiresAt > Date.now()) return session;
  } catch {
    // almacenamiento ilegible: se trata como sin sesión
  }
  await sessionStorage.remove().catch(() => undefined);
  return null;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    // readStoredSession nunca rechaza: ante cualquier fallo devuelve null
    void readStoredSession().then((s) => {
      setSession(s);
      setStatus(s ? 'active' : 'signed-out');
    });
  }, []);

  const openSession = useCallback(async (response: LoginResponse, test?: boolean) => {
    const { accessToken, expiresIn, user } = response;
    const created: Session = { accessToken, user, expiresAt: Date.now() + expiresIn * 1000, test };
    await sessionStorage.set(JSON.stringify(created));
    setSession(created);
    setStatus('active');
  }, []);

  const signIn = useCallback(async () => {
    const idToken = await signInWithGoogle();
    if (!idToken) return false;
    await openSession(await login(idToken));
    return true;
  }, [openSession]);

  const signInWithDevSession = useCallback(async () => {
    // Doble guarda: aunque la interfaz no muestre el botón, fuera de desarrollo nunca se llama al backend
    if (!devSessionAvailable()) {
      throw new Error('La sesión de prueba solo está disponible en desarrollo');
    }
    await openSession(await devLogin(), true);
  }, [openSession]);

  // Un cierre en curso se comparte: dos toques seguidos (o el vencimiento y un 401) cierran la sesión una sola vez
  const signingOut = useRef<Promise<void> | null>(null);
  const endSession = useCallback(() => {
    signingOut.current ??= (async () => {
      // Cerrar sesión siempre debe completarse, aunque el almacenamiento falle
      await sessionStorage.remove().catch(() => undefined);
      await auth.signOut().catch(() => undefined);
      setSession(null);
      setStatus('signed-out');
    })().finally(() => {
      signingOut.current = null;
    });
    return signingOut.current;
  }, []);

  const currentSession = useRef<Session | null>(null);
  currentSession.current = session;

  // Salir a propósito borra los borradores; si la sesión vence o el backend la rechaza, se conservan
  const signOut = useCallback(() => {
    const userId = currentSession.current?.user.id;
    if (userId) {
      clearDrafts(userId);
      clearPendingSaves(userId);
    }
    return endSession();
  }, [endSession]);

  // Las llamadas autenticadas del Adapter leen la sesión actual y cierran la sesión si el backend la rechaza (401)
  useEffect(() => {
    return registerSessionHandler({
      getSession: () => currentSession.current,
      onSessionRejected: () => {
        void endSession();
      },
    });
  }, [endSession]);

  // La sesión dura 24 h (RNF-01): al vencer, la app cierra la sesión sola y vuelve al login
  useEffect(() => {
    if (!session) return;
    const timer = setTimeout(
      () => {
        void endSession();
      },
      Math.max(session.expiresAt - Date.now(), 0),
    );
    return () => clearTimeout(timer);
  }, [session, endSession]);

  const value = useMemo(
    () => ({ status, session, signIn, signInWithDevSession, signOut }),
    [status, session, signIn, signInWithDevSession, signOut],
  );

  return (
    <Context.Provider value={value}>
      <SessionUserContext.Provider value={session?.user.id ?? null}>
        {children}
      </SessionUserContext.Provider>
    </Context.Provider>
  );
}

export function useSession() {
  const ctx = useContext(Context);
  if (!ctx) throw new Error('useSession debe usarse dentro de SessionProvider');
  return ctx;
}
