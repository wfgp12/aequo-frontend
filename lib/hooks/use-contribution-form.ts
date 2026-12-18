import { putContributionSettings, type ContributionSettings } from '@/lib/api/contributions';
import {
  isUnchanged,
  parseSettings,
  settingsFields,
  type SettingsFields,
} from '@/lib/domain/contributions';
import { failureMessage, isApiStatus } from '@/lib/domain/errors';
import { t } from '@/lib/domain/texts';
import { useRef, useState } from 'react';

type Options = {
  /** Lo que trajo el backend al abrir la pantalla. */
  settings: ContributionSettings;
  /** Se guardó bien: lo que depende de la configuración (el resumen) debe volver a pedirse. */
  onSaved: () => void;
  /** Empezó o terminó de guardar: mientras guarda no se puede salir de la pantalla. */
  onSavingChange: (saving: boolean) => void;
};

/** Un aviso del formulario: un error, o algo que no lo es ("Configuración guardada"). */
export type FormNotice = { text: string; isError: boolean };

/**
 * El formulario de seguridad social: valida antes de llamar, no envía si nada cambió y protege el doble toque. Al
 * guardar muestra lo que respondió el backend, que pasa a ser lo base para saber si algo cambió.
 */
export function useContributionForm({ settings, onSaved, onSavingChange }: Options) {
  const [saved, setSaved] = useState(settings);
  const [fields, setFields] = useState(() => settingsFields(settings));
  const [notice, setNotice] = useState<FormNotice | null>(null);
  const [saving, setSaving] = useState(false);
  // Bandera síncrona: dos toques muy rápidos pueden entrar antes de que se repinte el botón
  const inFlight = useRef(false);

  /** Editar un campo; mientras guarda no se puede, y el aviso anterior deja de verse. */
  const edit =
    <K extends keyof SettingsFields>(field: K) =>
    (value: SettingsFields[K]) => {
      if (inFlight.current) return;
      setFields((current) => ({ ...current, [field]: value }));
      setNotice(null);
    };

  async function save() {
    if (inFlight.current) return;
    const parsed = parseSettings(fields, saved);
    if ('error' in parsed) return setNotice({ text: parsed.error, isError: true });
    if (isUnchanged(parsed.data, saved)) {
      return setNotice({ text: t('noChangesToSave'), isError: false });
    }
    inFlight.current = true;
    setNotice(null);
    setSaving(true);
    onSavingChange(true);
    try {
      const response = await putContributionSettings(parsed.data);
      setSaved(response);
      setFields(settingsFields(response));
      setNotice({ text: t('settingsSaved'), isError: false });
      onSaved();
    } catch (e) {
      // Un 401 ya cerró la sesión y la app vuelve al login; aquí solo se explican los demás fallos
      if (!isApiStatus(e, 401)) {
        setNotice({ text: failureMessage(e, t('saveSettingsFailed')), isError: true });
      }
    } finally {
      inFlight.current = false;
      setSaving(false);
      onSavingChange(false);
    }
  }

  return { fields, edit, notice, saving, save };
}
