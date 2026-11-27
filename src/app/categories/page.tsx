import Link from 'next/link';
import { ArrowRight, Layers } from 'lucide-react';
import { CategoryPixelIcon } from '@/components/ui/McIcons';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { CATEGORY_METADATA } from '@/lib/types';

export const revalidate = 60;

export default async function CategoriesDirectoryPage() {
  const supabase = createAdminSupabaseClient();
  const { data } = await supabase
    .from('controls')
    .select('category, downloads')
    .eq('status', 'published');

  const counts: Record<string, { total: number; downloads: number }> = {};
  for (const row of data || []) {
    const c = String(row.category || 'Other');
    if (!counts[c]) counts[c] = { total: 0, downloads: 0 };
    counts[c].total += 1;
    counts[c].downloads += Number(row.downloads ?? 0);
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
      <div className="mb-7 reveal is-visible" data-reveal>
        <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#7ED959]">
          <Layers className="w-4 h-4" />
          <span>Discovery Directory</span>
        </div>
        <h1 className="text-2xl sm:text-4xl font-black text-white mc-heading mt-1">
          Minecraft Control Categories
        </h1>
        <p className="text-xs sm:text-sm text-slate-300 mt-1.5 max-w-2xl">
          Every Minecraft playstyle demands different thumb geometry, hotbar
          reach, and button sizing. Pick a category below to explore dedicated
          control configurations.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {CATEGORY_METADATA.map((cat) => {
          const stat = counts[cat.id] || { total: 0, downloads: 0 };
          return (
            <Link
              key={cat.id}
              href={`/categories/${cat.slug}`}
              className="mc-card p-5 flex flex-col justify-between gap-4 group"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div
                    className="w-12 h-12 flex items-center justify-center border-2 "
                    style={{
                      backgroundColor: cat.badgeBg,
                      borderColor: cat.accentHex,
                    }}
                  >
                    <CategoryPixelIcon
                      iconKey={cat.iconKey}
                      className="w-7 h-7"
                    />
                  </div>
                  <span className="px-2.5 py-1 text-xs font-mono font-bold bg-[#17181f] text-[#7ED959] border border-[#2f3038] rounded-lg">
                    {stat.total} {stat.total === 1 ? 'Pack' : 'Packs'}
                  </span>
                </div>

                <h2 className="text-base sm:text-lg font-extrabold text-white group-hover:text-[#7ED959] transition-colors mt-3.5">
                  {cat.title}
                </h2>
                <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                  {cat.description}
                </p>
              </div>

              <div className="pt-3 border-t border-[#2f3038] flex items-center justify-between text-xs">
                <span className="text-slate-400 font-semibold">
                  {stat.downloads.toLocaleString()} total downloads
                </span>
                <span className="inline-flex items-center gap-1 font-extrabold uppercase tracking-wider text-[#7ED959]">
                  <span>Browse</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
