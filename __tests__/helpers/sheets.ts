import { act, fireEvent, screen, within } from '@testing-library/react-native';

// Ayudas de las pruebas del fondo de las hojas (criteria/12-ajustes-iphone.md, CA-RF49-12 a CA-RF49-17). No son pruebas:
// Jest solo corre los archivos *.test.ts(x).

/** Los diálogos modales abiertos, del más antiguo al más nuevo. */
export const openModals = () => screen.container.queryAll((node) => node.type === 'Modal');

/** Con qué animación entra cada diálogo modal abierto. */
export const animations = () => openModals().map((modal) => modal.props.animationType);

/** El fondo oscuro de la hoja que está encima (el último diálogo modal abierto). */
export const backdrop = () => {
  const modals = openModals();
  return within(modals[modals.length - 1]).getByTestId('sheet-backdrop');
};

/** El diálogo que está encima no tiene fondo que cierre: un diálogo de confirmación no se cierra tocando fuera. */
export const hasBackdrop = () => {
  const modals = openModals();
  return within(modals[modals.length - 1]).queryByTestId('sheet-backdrop') !== null;
};

/** Toca el fondo de la hoja que está encima. */
export const tapBackdrop = () => fireEvent.press(backdrop());

/** Deja pasar lo pendiente (para comprobar que algo NO ocurrió). */
export const settle = async () => {
  await act(async () => {});
  await act(async () => {});
};
