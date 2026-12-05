import { supabase } from './supabase';

export type PayMethod = 'cash' | 'yape' | 'plin';

export const PAY_METHODS: { id: PayMethod; label: string }[] = [
  { id: 'cash', label: 'Efectivo' },
  { id: 'yape', label: 'Yape' },
  { id: 'plin', label: 'Plin' },
];

/** "Efectivo · Yape" a partir de la lista que guarda el proveedor. */
export function payMethodsText(methods: string[] | null | undefined) {
  const list = PAY_METHODS.filter((method) => (methods ?? ['cash']).includes(method.id));
  return (list.length > 0 ? list : [PAY_METHODS[0]]).map((method) => method.label).join(' · ');
}

export function payMethodLabel(id: string | null | undefined) {
  return PAY_METHODS.find((method) => method.id === id)?.label ?? '';
}

/** Ajustes del negocio que fija el administrador. */
export type AppSettings = {
  commission_percent: number;
  pay_yape: string;
  pay_plin: string;
  pay_account: string;
  card_enabled: boolean;
};

export const NO_SETTINGS: AppSettings = {
  commission_percent: 0,
  pay_yape: '',
  pay_plin: '',
  pay_account: '',
  card_enabled: false,
};

export async function loadSettings(): Promise<AppSettings> {
  const { data } = await supabase
    .from('app_settings')
    .select('commission_percent, pay_yape, pay_plin, pay_account, card_enabled')
    .maybeSingle();
  if (!data) return NO_SETTINGS;
  const row = data as AppSettings;
  return { ...row, commission_percent: Number(row.commission_percent) };
}

export type Commission = {
  request_id: string;
  provider_id: string;
  amount: number;
  percent: number;
  fee: number;
  status: 'pending' | 'paid';
  created_at: string;
};
