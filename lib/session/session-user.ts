import { createContext, useContext } from 'react';

// Aparte de session.tsx para que leer de quién es el borrador no arrastre Firebase
export const SessionUserContext = createContext<string | null>(null);

/** De quién es el borrador; null sin sesión o sin proveedor (entonces no hay borrador). */
export const useSessionUserId = () => useContext(SessionUserContext);
