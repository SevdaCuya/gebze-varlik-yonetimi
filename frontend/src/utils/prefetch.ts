import type { QueryClient, QueryKey } from '@tanstack/react-query';

let activeTimer: number | null = null;
let lastScheduledKey = '';

/**
 * Bağlantı veya tablo satırı üzerine gelindiğinde (hover) arka planda tekil veri ön getirmesi.
 * - 120ms gecikme ile hızlı imleç geçişlerini yoksayar
 * - Aynı anda yalnızca tek zamanlayıcı çalıştırır; staleTime içinde tekrar istek atmaz
 */
export function schedulePrefetch<TData>(
  queryClient: QueryClient,
  queryKey: QueryKey,
  queryFn: () => Promise<TData>,
  delayMs = 120
): void {
  if (typeof window === 'undefined') return;
  const serialized = JSON.stringify(queryKey);
  if (lastScheduledKey === serialized && activeTimer !== null) {
    return;
  }
  cancelPrefetch();
  lastScheduledKey = serialized;
  activeTimer = window.setTimeout(() => {
    activeTimer = null;
    if (queryClient.isFetching({ queryKey }) > 0) return;
    void queryClient.prefetchQuery({
      queryKey,
      queryFn,
      staleTime: 30_000,
    });
  }, delayMs);
}

export function cancelPrefetch(): void {
  if (activeTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(activeTimer);
    activeTimer = null;
  }
  lastScheduledKey = '';
}
