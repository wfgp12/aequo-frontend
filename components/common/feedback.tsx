import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Lock, LockReport } from '@/components/ui/lock';
import { Text } from '@/components/ui/text';
import { explainFailure, isApiStatus, type Failure, type Verb } from '@/lib/domain/errors';
import { t } from '@/lib/domain/texts';
import { useSessionUserId } from '@/lib/session/session-user';
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type Context,
  type ReactNode,
} from 'react';
import { AccessibilityInfo, ActivityIndicator, Modal, Platform, View } from 'react-native';

// El resultado de guardar, editar y eliminar (criteria/26): el aviso breve cuando sale bien y la ventana cuando falla.
// iOS no presenta un Modal al lado de otro abierto: con una hoja abierta, los dos se pintan dentro de su ventana.

const TOAST_MS = 4000;
/** Lo que tarda iOS en cerrar una ventana: mientras tanto descarta la que se quiera abrir. */
const IOS_CLOSING_MS = 500;

type ToastData = { text: string; afterSession: boolean };
type FailureEntry = Failure & {
  id: number;
  /** Con él, la ventana trae «Reintentar» y «Cerrar». */
  retry?: () => unknown;
  /** Lo que se escribió sigue en el formulario de detrás. */
  written: boolean;
  onClose?: () => void;
};

type Api = {
  toast: (text: string, options?: { afterSession?: boolean }) => void;
  open: (entry: Omit<FailureEntry, 'id'>) => void;
};

type Layer = {
  toast: string | null;
  failure: FailureEntry | undefined;
  /** «Reintentar» en curso: no se puede cerrar ni tocar nada. */
  busy: boolean;
  dismiss: () => void;
  retry: () => void;
  /** Las ventanas abiertas, de la más antigua a la más nueva: pinta la última. */
  hosts: string[];
  addHost: (id: string) => () => void;
};

// Separados: que aparezca un aviso no vuelve a pintar los formularios
const ApiContext = createContext<Api | null>(null);
const LayerContext = createContext<Layer | null>(null);
const InsideModal = createContext(false);

function useRequired<T>(context: Context<T | null>) {
  const value = useContext(context);
  if (!value) throw new Error('Los avisos deben usarse dentro de FeedbackProvider');
  return value;
}

/** Hay una ventana alrededor que puede mostrar el fallo. */
export const useInsideModal = () => useContext(InsideModal);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const userId = useSessionUserId();
  const [owner, setOwner] = useState(userId);
  const [toast, setToast] = useState<ToastData | null>(null);
  const [failures, setFailures] = useState<FailureEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [hosts, setHosts] = useState<string[]>([]);
  const currentUser = useRef(userId);
  const nextId = useRef(0);
  const retrying = useRef(false);
  const openModals = useRef(0);
  const lastClosed = useRef(0);

  // Con otra persona (o sin sesión) no queda nada de la anterior, salvo «Cuenta eliminada»
  if (owner !== userId) {
    setOwner(userId);
    setFailures([]);
    setToast((current) => (current?.afterSession ? current : null));
  }
  useLayoutEffect(() => {
    currentUser.current = userId;
  }, [userId]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const api = useMemo<Api>(() => {
    // Una respuesta que llega con la sesión ya cerrada no dice nada a quien esté ahora
    const sameSession = () => currentUser.current === userId;
    return {
      toast: (text, { afterSession = false } = {}) => {
        if (!afterSession && !sameSession()) return;
        setToast({ text, afterSession });
        AccessibilityInfo.announceForAccessibility(text);
      },
      open: (entry) => {
        const show = () => {
          if (!sameSession()) return;
          const id = ++nextId.current;
          setFailures((current) => [...current, { ...entry, id }]);
        };
        const closing = Date.now() - lastClosed.current < IOS_CLOSING_MS;
        // ponytail: espera fija; si iOS tardara más en cerrar, habría que esperar el `onDismiss` de esa ventana
        if (Platform.OS === 'ios' && openModals.current === 0 && closing) {
          setTimeout(show, IOS_CLOSING_MS);
        } else show();
      },
    };
  }, [userId]);

  const [addHost] = useState(() => (id: string) => {
    openModals.current += 1;
    setHosts((current) => [...current, id]);
    return () => {
      openModals.current -= 1;
      lastClosed.current = Date.now();
      setHosts((current) => current.filter((host) => host !== id));
    };
  });

  const failure = failures[0];
  const remove = (id: number) =>
    setFailures((current) => current.filter((entry) => entry.id !== id));

  function dismiss() {
    if (!failure || busy) return;
    remove(failure.id);
    failure.onClose?.();
  }

  async function retry() {
    if (!failure?.retry || retrying.current) return;
    retrying.current = true;
    setBusy(true);
    try {
      await failure.retry();
    } finally {
      // Si volvió a fallar, la ventana nueva ya está en la fila
      retrying.current = false;
      setBusy(false);
      remove(failure.id);
    }
  }

  const layer: Layer = {
    toast: toast?.text ?? null,
    failure,
    busy,
    dismiss,
    retry: () => void retry(),
    hosts,
    addHost,
  };

  return (
    <ApiContext.Provider value={api}>
      <LayerContext.Provider value={layer}>
        {children}
        {hosts.length === 0 ? <ScreenLayer layer={layer} /> : null}
      </LayerContext.Provider>
    </ApiContext.Provider>
  );
}

type FailOptions = {
  /** Se envió algo que la persona escribió. */
  written?: boolean;
  /** En vez del reintento del componente. */
  retry?: () => unknown;
  /** «Reintentar» con cualquier fallo, no solo sin conexión. */
  alwaysRetry?: boolean;
  onClose?: () => void;
};

/**
 * Avisar el resultado de una acción. `retry` es volver a tocar «Guardar» o «Eliminar»: se llama la versión del último
 * pintado, y solo se ofrece si quien envió sigue en pantalla.
 */
export function useFeedback(retry?: () => unknown) {
  const { toast, open } = useRequired(ApiContext);
  const latest = useRef(retry);
  const mounted = useRef(false);

  useEffect(() => {
    latest.current = retry;
  });
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  /** Abre la ventana con `text` partido. Un 401 no la abre: ya cerró la sesión. Devuelve si la abrió. */
  function fail(e: unknown, text: string, verb: Verb, options: FailOptions = {}) {
    if (isApiStatus(e, 401)) return false;
    const failure = explainFailure(e, text, verb);
    const canRetry = mounted.current && (failure.offline || options.alwaysRetry);
    open({
      ...failure,
      written: mounted.current && (options.written ?? false),
      retry: canRetry ? (options.retry ?? (() => latest.current?.())) : undefined,
      onClose: options.onClose,
    });
    return true;
  }

  return { toast, fail };
}

function Toast({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <View
      className="absolute inset-x-5 bottom-24 items-center"
      // No bloquea lo de debajo
      style={{ pointerEvents: 'none' }}
    >
      <View
        testID="toast"
        accessibilityLiveRegion="polite"
        className="w-full max-w-[420px] flex-row items-center gap-3 rounded-xl border border-foreground bg-card px-4 py-3"
      >
        <View className="size-7 items-center justify-center rounded-full bg-foreground">
          <Icon name="check" size={16} tone="inverse" />
        </View>
        <Text className="flex-1 font-semibold">{text}</Text>
      </View>
    </View>
  );
}

/** Qué pasó y qué puede hacer la persona. */
function Explanation({ failure }: { failure: FailureEntry }) {
  const { cause, action, offline, written } = failure;
  return (
    <>
      {cause ? <Text className="mt-2 text-center">{cause}</Text> : null}
      {action && !offline ? (
        <Text variant="muted" className="mt-4 text-center">
          {t('whatYouCanDo')}
        </Text>
      ) : null}
      {action ? <Text className="text-center">{action}</Text> : null}
      {offline && written ? (
        <Text variant="muted" className="text-center">
          {t('stillThere')}
        </Text>
      ) : null}
    </>
  );
}

function FailureWindow({ layer, failure }: { layer: Layer; failure: FailureEntry }) {
  const { busy, dismiss, retry } = layer;
  const view = useRef<ComponentRef<typeof View>>(null);

  // En la web el teclado entra a la ventana; en el móvil lo hace `accessibilityViewIsModal`
  useEffect(() => {
    if (Platform.OS === 'web') view.current?.focus();
  }, []);

  return (
    <View
      ref={view}
      testID="failure-window"
      accessibilityViewIsModal
      tabIndex={-1}
      className="absolute inset-0 items-center justify-center bg-black/50 px-6"
    >
      <View
        accessibilityLiveRegion="assertive"
        className="w-full max-w-[312px] items-center rounded-2xl bg-card p-5"
      >
        <Icon name="alert" size={40} tone="destructive" />
        <Text role="alert" className="mt-3 text-center text-lg font-semibold">
          {failure.title}
        </Text>
        <Explanation failure={failure} />
        <View className="mt-5 w-full gap-3">
          {failure.retry ? (
            <Button
              className="h-[50px] w-full"
              // Sin esto el botón pierde su nombre mientras muestra el indicador
              accessibilityLabel={t('retry')}
              disabled={busy}
              onPress={retry}
            >
              {busy ? <ActivityIndicator /> : <Text className="font-semibold">{t('retry')}</Text>}
            </Button>
          ) : null}
          <Button
            variant={failure.retry ? 'outline' : 'default'}
            className="h-[50px] w-full"
            disabled={busy}
            onPress={dismiss}
          >
            <Text className="font-semibold">{t(failure.retry ? 'close' : 'gotIt')}</Text>
          </Button>
        </View>
      </View>
    </View>
  );
}

/** El aviso y, en su propio Modal, la ventana: donde no hay una hoja abierta. */
function ScreenLayer({ layer }: { layer: Layer }) {
  const { failure, toast, dismiss } = layer;
  return (
    <>
      <Toast text={toast} />
      {failure ? (
        <Modal transparent animationType="fade" onRequestClose={dismiss}>
          <FailureWindow key={failure.id} layer={layer} failure={failure} />
        </Modal>
      ) : null}
    </>
  );
}

/** Se anota como el lugar donde se pintan los avisos mientras `on`; con la ventana abierta se queda hasta cerrarla. */
function useHost(on: boolean) {
  const layer = useRequired(LayerContext);
  const id = useId();
  const { addHost, hosts } = layer;
  const top = hosts[hosts.length - 1] === id;
  const active = on || (top && layer.failure !== undefined);
  useLayoutEffect(() => (active ? addHost(id) : undefined), [active, addHost, id]);
  return { layer, top, active };
}

/** Para una pantalla que iOS presenta encima de las demás: lo que se pinta en la raíz queda detrás de ella. */
export function FeedbackHost() {
  const { layer, top } = useHost(true);
  return top ? <ScreenLayer layer={layer} /> : null;
}

type FeedbackModalProps = {
  onRequestClose: () => void;
  /** Con false solo sigue abierta si tiene un fallo que mostrar. */
  on?: boolean;
  animationType?: 'fade' | 'none';
  children?: ReactNode;
};

/** El Modal de las hojas y los diálogos que guardan: el aviso y la ventana de fallo van dentro, encima de su contenido. */
export function FeedbackModal({
  onRequestClose,
  on = true,
  animationType = 'fade',
  children,
}: FeedbackModalProps) {
  const { layer, top, active } = useHost(on);
  const failure = top ? layer.failure : undefined;
  if (!active) return null;
  return (
    <Modal
      transparent
      animationType={animationType}
      // «Atrás» cierra primero la ventana de fallo
      onRequestClose={failure ? layer.dismiss : onRequestClose}
    >
      <InsideModal.Provider value>
        {/* Este bloqueo es solo de lo de detrás: si se reportara, la pantalla bloquearía también «Entendido» */}
        <LockReport value={null}>
          <Lock locked={failure !== undefined}>
            <View className="flex-1" aria-hidden={failure !== undefined}>
              {children}
            </View>
          </Lock>
        </LockReport>
      </InsideModal.Provider>
      <Toast text={top ? layer.toast : null} />
      {failure ? <FailureWindow key={failure.id} layer={layer} failure={failure} /> : null}
    </Modal>
  );
}
