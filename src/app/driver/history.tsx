import { router } from 'expo-router';

import { HistoryList, type HistoryItem } from '@/components/history-list';
import { useAuth } from '@/lib/auth';
import { unwrap, usePolling } from '@/lib/polling';
import { supabase } from '@/lib/supabase';
import type { Offer, ServiceRequest } from '@/lib/types';

export default function DriverHistory() {
  const { session } = useAuth();
  const userId = session?.user.id ?? '';

  const { data, failed, refresh } = usePolling(async (): Promise<HistoryItem[]> => {
    const requests = unwrap(
      await supabase
        .from('service_requests')
        .select('*')
        .eq('driver_id', userId)
        .in('status', ['completed', 'cancelled'])
        .order('created_at', { ascending: false })
        .limit(30),
    ) as ServiceRequest[];
    const acceptedIds = requests.flatMap((request) => request.accepted_offer_id ?? []);
    const offers =
      acceptedIds.length > 0
        ? (unwrap(await supabase.from('offers').select('*').in('id', acceptedIds)) as Offer[])
        : [];
    const amounts = new Map(offers.map((offer) => [offer.id, offer.amount]));
    return requests.map((request) => ({
      request,
      amount: (request.accepted_offer_id && amounts.get(request.accepted_offer_id)) || null,
    }));
  }, 30000);

  return (
    <HistoryList
      items={data}
      failed={failed}
      onRetry={refresh}
      onOpen={(id) => router.push({ pathname: '/driver/request/[id]', params: { id } })}
    />
  );
}
