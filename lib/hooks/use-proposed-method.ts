import { listCards } from '@/lib/api/cards';
import type { TransactionType } from '@/lib/api/categories';
import { getLastPaymentMethod } from '@/lib/api/transactions';
import { hasInput, withProposal, type Proposal, type TransactionData } from '@/lib/domain/drafts';
import { useEffect, useRef, useState } from 'react';

async function loadProposal(type: TransactionType): Promise<Proposal> {
  const { paymentMethod, cardId } = await getLastPaymentMethod(type);
  // Sin la lista (o si la tarjeta ya no existe) se propone solo el método
  const cards = cardId ? await listCards().catch(() => []) : [];
  return { paymentMethod, card: cards.find((c) => c.id === cardId) ?? null };
}

/**
 * El último método usado, para proponerlo. No es algo escrito por la persona: en móvil solo se marca, y en
 * escritorio se muestra elegido (`shown`) y pasa al registro cuando la persona ya escribió algo.
 */
export function useProposedMethod(
  type: TransactionType,
  desktop: boolean,
  data: TransactionData,
  setData: (data: TransactionData) => void,
  firstDate: string,
  /** Lo que quedó al volver de un préstamo o un abono: mientras no cambie, la propuesta solo se muestra. */
  kept: TransactionData | null,
) {
  const [proposal, setProposal] = useState<Proposal | null>(null);
  // Con un método ya elegido, una respuesta que llegue después se descarta entera
  const chosen = useRef(data.method !== null);

  useEffect(() => {
    chosen.current ||= data.method !== null;
  }, [data.method]);

  useEffect(() => {
    let current = true;
    loadProposal(type)
      .then((loaded) => {
        if (current && !chosen.current) setProposal(loaded);
      })
      // Sin propuesta no hay aviso: es una ayuda, no un dato del registro
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [type]);

  const shown = desktop ? withProposal(data, proposal) : data;
  if (shown !== data && data !== kept && hasInput(data, firstDate)) setData(shown);
  return { proposal, shown };
}
