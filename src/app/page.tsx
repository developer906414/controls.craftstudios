import HomeView from '@/components/pages/HomeView';
import { fetchMarketplaceHomeData } from '@/lib/marketplace';
import { getSiteOrigin } from '@/lib/site';

export const revalidate = 30;

export default async function HomePage() {
  const origin = getSiteOrigin();

  const homeData = await fetchMarketplaceHomeData(origin);

  return <HomeView data={homeData} />;
}
