import { useAuth } from '@/lib/auth';
import { needsLegalAcceptance } from '@/lib/legal';
import { usePushNotifications } from '@/lib/push';

/** Activa los avisos al teléfono para quien tiene la sesión iniciada. */
export function PushNotifications() {
  const { session, profile } = useAuth();
  const ready = session && profile && !needsLegalAcceptance(profile);
  usePushNotifications(ready ? session.user.id : null);
  return null;
}
