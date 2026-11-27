import { NextRequest, NextResponse } from 'next/server';
import { fetchMarketplaceHomeData } from '@/lib/marketplace';
import { getPublicOrigin } from '@/lib/security';

export async function GET(req: NextRequest) {
  const origin = getPublicOrigin(req);
  try {
    const payload = await fetchMarketplaceHomeData(origin);
    return NextResponse.json(
      {
        status: 'success',
        data: payload,
      },
      {
        headers: {
          'Cache-Control':
            'public, s-maxage=60, stale-while-revalidate=300',
        },
      }
    );
  } catch {
    return NextResponse.json(
      { status: 'error', message: 'Failed to load marketplace sections.' },
      { status: 500 }
    );
  }
}
