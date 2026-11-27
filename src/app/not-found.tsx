import Link from 'next/link';
import { McBlockLogo } from '@/components/ui/McIcons';

export default function NotFound() {
  return (
    <div className="max-w-xl mx-auto px-4 py-16 text-center">
      <div className="mc-panel p-8 space-y-4">
        <McBlockLogo className="h-28 w-auto mx-auto" />
        <span className="text-xs font-extrabold uppercase tracking-wider text-[#FFAA00] block">
          Error 404 • Unloaded Chunk
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-white mc-heading">
          Page or Control Not Found
        </h1>
        <p className="text-xs sm:text-sm text-slate-300">
          The control configuration or creator profile you requested could not
          be found in this world.
        </p>
        <div className="pt-2 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="mc-btn-green h-11 px-5 text-xs uppercase tracking-wider"
          >
            Return Home
          </Link>
          <Link
            href="/explore"
            className="mc-btn-stone h-11 px-5 text-xs uppercase tracking-wider"
          >
            Browse Marketplace
          </Link>
        </div>
      </div>
    </div>
  );
}
