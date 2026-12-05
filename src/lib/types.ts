export type UserRole = 'driver' | 'provider' | 'admin';
export type VerificationStatus = 'pending' | 'approved' | 'rejected';

export type Profile = {
  id: string;
  role: UserRole;
  full_name: string;
  phone: string;
  accepted_terms_version: string | null;
  accepted_privacy_version: string | null;
  provider_declaration_at: string | null;
  marketing_opt_in: boolean;
  /** Foto de la persona; obligatoria para pedir u ofrecer servicios. */
  photo_path: string | null;
  /** Ya registró su número de DNI (el número no se guarda en el perfil). */
  has_id: boolean;
  /** Documentos que subió quien pide ayuda (solo los nombres). */
  doc_types: string[];
  /** Cuenta bloqueada por incumplir las reglas (no puede pedir ni ofertar). */
  banned_at: string | null;
};

export type Provider = {
  id: string;
  business_name: string;
  verification_status: VerificationStatus;
  is_available: boolean;
  rating_avg: number | null;
  rating_count: number;
  /** Documentos que presentó (solo los nombres; el chofer los ve como checks). */
  doc_types: string[];
  /** Formas de pago que acepta: 'cash', 'yape', 'plin'. */
  pay_methods: string[];
  /** Hasta cuántos km atiende; null = sin límite. */
  radius_km?: number | null;
};

export type ServiceType = {
  id: string;
  name: string;
  description: string;
  icon: string;
};

export type RequestStatus =
  | 'open'
  | 'accepted'
  | 'en_route'
  | 'in_progress'
  | 'completed'
  | 'cancelled';
export type OfferStatus = 'pending' | 'accepted' | 'rejected' | 'withdrawn';

export type ServiceRequest = {
  id: string;
  driver_id: string;
  service_type_id: string;
  status: RequestStatus;
  lat: number;
  lng: number;
  address: string;
  description: string;
  vehicle: string;
  accepted_offer_id: string | null;
  /** Con qué se pagó: lo anota el proveedor al terminar. */
  payment_method: string | null;
  /** Respuestas propias del servicio (destino de la grúa, tipo de combustible...). */
  details: { label: string; value: string }[] | null;
  /** Foto del problema, si el chofer tomó una. */
  photo_path: string | null;
  /** Se cerró sola porque nadie la atendió a tiempo. */
  expired: boolean;
  /** Cambio de precio propuesto por el proveedor, a la espera del chofer. */
  proposed_amount: number | null;
  /** Lo que el chofer confirmó que pagó al terminar. */
  paid_amount?: number | null;
  proposed_reason: string;
  created_at: string;
};

export type Offer = {
  id: string;
  request_id: string;
  provider_id: string;
  amount: number;
  eta_minutes: number;
  note: string;
  status: OfferStatus;
};

export type Coords = { lat: number; lng: number };
