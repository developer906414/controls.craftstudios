import React, { Suspense } from 'react';
import DeveloperStudioView from '@/components/pages/DeveloperStudioView';

export const dynamic = 'force-dynamic';

export default function StudioPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-4">
          <div className="h-32 mc-skeleton" />
          <div className="h-64 mc-skeleton" />
        </div>
      }
    >
      <DeveloperStudioView />
    </Suspense>
  );
}
