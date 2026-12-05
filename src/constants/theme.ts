export const Colors = {
  primary: '#E11D2E',
  primaryPressed: '#B5121F',
  primarySoft: '#FFECEE',
  text: '#0B0B0F',
  textSecondary: '#62656E',
  background: '#FFFFFF',
  surface: '#F5F5F7',
  border: '#E4E5EA',
  danger: '#B5121F',
  success: '#12804A',
  warning: '#9A6200',
} as const;

/** Sombras suaves que dan profundidad a tarjetas y botones. */
export const Shadows = {
  card: '0 8px 24px rgba(11, 11, 15, 0.08)',
  button: '0 8px 18px rgba(225, 29, 46, 0.28)',
} as const;

export const Spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

export const MaxContentWidth = 480;
