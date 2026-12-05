import { router } from 'expo-router';

import { HistoryList, type HistoryItem } from '@/components/history-list';
import { useAuth } from '@/lib/auth';
import { unwrap, usePolling } from '@/lib/polling';
import { supabase } from '@/lib/supabase';
import type { Offer, ServiceRequest } from '@/lib/types';

export default function ProviderHistory() {
  const { session } = useAuth();
  const userId = session?.user.id ?? '';

  const { data, failed, refresh } = usePolling(async (): Promise<HistoryItem[]> => {
    // Solo cuentan los servicios en los que el chofer eligió mi oferta.
    const offers = unwrap(
      await supabase.from('offers').select('*').eq('provider_id', userId).eq('status', 'accepted'),
    ) as Offer[];
    if (offers.length === 0) return [];
    const amounts = new Map(offers.map((offer) => [offer.id, offer.amount]));
    const requests = unwrap(
      await supabase
        .from('service_requests')
        .select('*')
        .in(
          'id',
          offers.map((offer) => offer.request_id),
        )
        .in('status', ['completed', 'cancelled'])
        .order('created_at', { ascending: false })
        .limit(200),
    ) as ServiceRequest[];
    return requests.map((request) => ({
      request,
      amount: (request.accepted_offer_id && amounts.get(request.accepted_offer_id)) || null,
    }));
  }, 30000);

  return (
    <HistoryList
      items={data}
      failed={failed}
      showEarnings
      onRetry={refresh}
      onOpen={(id) => router.push({ pathname: '/provider/request/[id]', params: { id } })}
    />
  );
}
