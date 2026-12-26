import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Apple,
  CheckCircle2,
  ChevronRight,
  Leaf,
  Search,
  Sparkles,
  ThermometerSnowflake,
  X,
} from 'lucide-react';
import { PRODUCE_GUIDE_ITEMS } from '../data/freshnessGuideData';
import { ProduceGuideItem } from '../types/smartveg';

export const FreshnessGuidePage: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | 'Fruits' | 'Vegetables'>('All');
  const [selectedItem, setSelectedItem] = useState<ProduceGuideItem | null>(null);

  useEffect(() => {
    if (!selectedItem) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedItem(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedItem]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return PRODUCE_GUIDE_ITEMS.filter((item) => {
      const matchesCategory = categoryFilter === 'All' || item.category === categoryFilter;
      const matchesQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.storageMethod.toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });
  }, [categoryFilter, searchQuery]);

  const fruits = filteredItems.filter((item) => item.category === 'Fruits');
  const vegetables = filteredItems.filter((item) => item.category === 'Vegetables');

  const renderSection = (title: string, items: ProduceGuideItem[]) => {
    if (items.length === 0) return null;

    return (
      <section className="space-y-4">
        <div className="flex items-baseline justify-between border-b border-[#203427] pb-2.5">
          <h2 className="text-[20px] font-bold tracking-tight text-white">{title}</h2>
          <span className="text-[12px] text-[#7E9486]">{items.length} items</span>
        </div>

        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => {
            const isFruit = item.category === 'Fruits';
            return (
              <article
                key={item.id}
                onClick={() => setSelectedItem(item)}
                className="group cursor-pointer overflow-hidden rounded-2xl border border-[#23382A] bg-[#14231A] transition-all duration-300 hover:-translate-y-1 hover:border-[#3F5E45] hover:shadow-[0_18px_40px_rgba(0,0,0,0.3)]"
              >
                {/* Rich Full-Bleed Top Produce Photograph */}
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0E1A13]">
                  <img
                    src={item.image}
                    alt={item.name}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#14231A] via-[#14231A]/20 to-transparent" />

                  <div className="absolute left-3.5 top-3.5 flex items-center gap-2">
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-xl border backdrop-blur-md ${
                        isFruit
                          ? 'border-[#613932] bg-[#3B2622]/90 text-[#E69C82]'
                          : 'border-[#3E5C35] bg-[#253A23]/90 text-[#B3E876]'
                      }`}
                    >
                      {isFruit ? <Apple className="h-4 w-4" /> : <Leaf className="h-4 w-4" />}
                    </div>
                    <span className="rounded-full border border-white/15 bg-[#0C1710]/75 px-2.5 py-1 text-[11px] font-medium text-[#E8F0EA] backdrop-blur-md">
                      {item.category}
                    </span>
                  </div>
                </div>

                {/* Editorial Details */}
                <div className="p-5">
                  <h3 className="text-[19px] font-bold tracking-tight text-white">{item.name}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[#9BB0A2]">{item.summary}</p>

                  <div className="mt-4 space-y-2 border-t border-[#203427] pt-3.5 text-[12.5px]">
                    <div className="flex gap-2">
                      <span className="shrink-0 font-semibold text-[#D4F366]">Fresh:</span>
                      <span className="text-[#C8D4CC]">{item.freshnessSigns[0]}</span>
                    </div>
                    <div className="flex gap-2">
                      <span className="shrink-0 font-semibold text-rose-300">Spoilage:</span>
                      <span className="text-[#B6C6BC]">{item.spoilageSigns[0]}</span>
                    </div>
                    <div className="flex gap-2">
                      <span className="shrink-0 font-semibold text-[#6EE7B7]">Store:</span>
                      <span className="text-[#9BB0A2]">{item.storageMethod}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedItem(item);
                    }}
                    className="mt-4 flex w-full items-center justify-between text-[12px] font-semibold text-[#D4F366] hover:underline"
                  >
                    <span>Full freshness &amp; storage guide</span>
                    <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    );
  };

  return (
    <div className="space-y-7">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-[30px] font-bold tracking-tight text-white">Freshness guide</h1>
          <p className="mt-1 text-[14px] text-[#92A599]">
            What to look for and how to store fruits and vegetables.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7E9486]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search produce..."
              className="w-52 rounded-xl border border-[#23382A] bg-[#14231A] py-2 pl-9 pr-3 text-[13px] text-white placeholder-[#7E9486] focus:border-[#3E5C43] focus:outline-none"
            />
          </div>

          {(['All', 'Fruits', 'Vegetables'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setCategoryFilter(tab)}
              className={`rounded-full border px-4 py-1.5 text-[12.5px] font-medium transition-colors ${
                categoryFilter === tab
                  ? 'border-[#3E5C43] bg-[#1D3123] text-[#D4F366]'
                  : 'border-[#23382A] bg-[#122017] text-[#9BB0A2] hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#273E2F] bg-[#14231A] p-12 text-center">
          <p className="text-[14px] font-medium text-[#D5E0D8]">
            No fruits or vegetables match &ldquo;{searchQuery}&rdquo;.
          </p>
        </div>
      ) : (
        <div className="space-y-9">
          {renderSection('Fruits', fruits)}
          {renderSection('Vegetables', vegetables)}
        </div>
      )}

      {/* Detailed Produce Modal rendered via Portal to body so it always centers in viewport */}
      {selectedItem &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            onClick={() => setSelectedItem(null)}
            role="dialog"
            aria-modal="true"
            aria-label={`${selectedItem.name} freshness and storage guide`}
          >
            <div
              className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#2B4333] bg-[#132219] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="relative h-56 w-full overflow-hidden">
                <img
                  src={selectedItem.image}
                  alt={selectedItem.name}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#132219] via-[#132219]/35 to-transparent" />
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="absolute right-4 top-4 rounded-full border border-white/15 bg-[#0C1710]/80 p-2 text-white backdrop-blur-md hover:bg-[#16291D]"
                  aria-label="Close produce details"
                >
                  <X className="h-4 w-4" />
                </button>
                <div className="absolute bottom-4 left-6">
                  <span className="rounded-full border border-[#3E5C43] bg-[#1B3022]/90 px-3 py-0.5 text-[11px] font-semibold text-[#D4F366]">
                    {selectedItem.category}
                  </span>
                  <h2 className="mt-1.5 text-[26px] font-bold text-white">{selectedItem.name}</h2>
                </div>
              </div>

              <div className="space-y-4 p-6">
                <p className="text-[13.5px] leading-relaxed text-[#9EB2A5]">
                  {selectedItem.summary}
                </p>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border border-[#263C2E] bg-[#0E1A13] p-4">
                    <div className="mb-2.5 flex items-center gap-2 text-[13px] font-semibold text-[#D4F366]">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Freshness Identification</span>
                    </div>
                    <ul className="space-y-1.5 text-[12.5px] text-[#C8D4CC]">
                      {selectedItem.freshnessSigns.map((sign) => (
                        <li key={sign} className="flex gap-2">
                          <span className="text-[#D4F366]">•</span>
                          <span>{sign}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-2xl border border-[#3B2B2B] bg-[#161817] p-4">
                    <div className="mb-2.5 flex items-center gap-2 text-[13px] font-semibold text-rose-300">
                      <AlertCircle className="h-4 w-4" />
                      <span>Signs of Spoilage</span>
                    </div>
                    <ul className="space-y-1.5 text-[12.5px] text-[#C8D4CC]">
                      {selectedItem.spoilageSigns.map((sign) => (
                        <li key={sign} className="flex gap-2">
                          <span className="text-rose-300">•</span>
                          <span>{sign}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#263C2E] bg-[#0E1A13] p-4">
                  <div className="mb-1.5 flex items-center gap-2 text-[13px] font-semibold text-white">
                    <ThermometerSnowflake className="h-4 w-4 text-[#6EE7B7]" />
                    <span>Recommended Storage</span>
                  </div>
                  <p className="text-[13px] text-[#B6C6BC]">{selectedItem.storageMethod}</p>
                  <div className="mt-2 text-[12px] text-[#8EA295]">
                    SmartVeg Mode:{' '}
                    <span className="font-semibold text-[#D4F366]">
                      {selectedItem.recommendedMode}
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#263C2E] bg-[#0E1A13] p-4">
                  <div className="mb-2 flex items-center gap-2 text-[13px] font-semibold text-white">
                    <Sparkles className="h-4 w-4 text-[#D4F366]" />
                    <span>Practical Storage Tips</span>
                  </div>
                  <ul className="space-y-1.5 text-[12.5px] text-[#B6C6BC]">
                    {selectedItem.storageTips.map((tip) => (
                      <li key={tip} className="flex gap-2">
                        <span className="text-[#D4F366]">•</span>
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
