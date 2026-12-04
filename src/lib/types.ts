export type UserRole = 'driver' | 'provider' | 'admin';
export type VerificationStatus = 'pending' | 'approved' | 'rejected';

export type Profile = {
  id: string;
  role: UserRole;
  full_name: string;
  phone: string;
};

export type Provider = {
  id: string;
  business_name: string;
  verification_status: VerificationStatus;
  is_available: boolean;
};

export type ServiceType = {
  id: string;
  name: string;
  description: string;
  icon: string;
};
