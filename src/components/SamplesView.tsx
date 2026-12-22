import React, { useMemo, useState } from 'react';
import { CheckCircle2, Download, FileText, Search } from 'lucide-react';
import type {
  CriteriaSection,
  CriterionRow,
  StoredDocument,
  TeacherProfile,
} from '../types';
import { exportSampleDoc } from '../utils/exportUtils';

interface SamplesViewProps {
  sections: CriteriaSection[];
  criteria: CriterionRow[];
  documents: StoredDocument[];
  profile: TeacherProfile;
  onOpenSample: (criterion: CriterionRow) => void;
}

export const SamplesView: React.FC<SamplesViewProps> = ({
  sections,
  criteria,
  documents,
  profile,
  onOpenSample,
}) => {
  const [query, setQuery] = useState('');
  const [sectionFilter, setSectionFilter] = useState<number | 'all'>('all');

  const docCountByCrit = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of documents) {
      for (const cid of d.criterionIds) {
        map.set(cid, (map.get(cid) ?? 0) + 1);
      }
    }
    return map;
  }, [documents]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return criteria.filter((c) => {
      if (sectionFilter !== 'all' && c.sectionId !== sectionFilter) return false;
      if (!q) return true;
      const hay = `${c.code} ${c.criterionTitle} ${c.sample.title} ${c.acceptedDocs.join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [criteria, query, sectionFilter]);

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#d8e2df] bg-white p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#13262f]">
              Памятка по документам и готовые образцы
            </h2>
            <p className="text-xs text-[#5a6f76] mt-0.5">
              Откройте образец справки, служебной записки или выписки, скопируйте текст или скачайте файл для Microsoft Word (.doc).
            </p>
          </div>
          <div className="relative md:w-72">
            <Search className="w-4 h-4 text-[#5a6f76] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Найти образец справки…"
              className="w-full rounded-lg border border-[#d8e2df] bg-[#f9fbfa] pl-9 pr-3 py-2 text-xs text-[#13262f] focus:border-[#0f6e6a] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-nowrap overflow-x-auto no-scrollbar md:flex-wrap gap-1.5 border-t border-[#eef2f1] pt-3 -mx-1 px-1">
          <button
            type="button"
            onClick={() => setSectionFilter('all')}
            className={`px-3 min-h-[38px] md:min-h-0 py-1.5 text-xs font-medium rounded-lg md:rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
              sectionFilter === 'all'
                ? 'bg-[#0f6e6a] text-white'
                : 'text-[#5a6f76] hover:bg-[#f0f4f3] hover:text-[#13262f]'
            }`}
          >
            Все разделы
          </button>
          {sections.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => setSectionFilter(sec.id)}
              className={`px-3 min-h-[38px] md:min-h-0 py-1.5 text-xs font-medium rounded-lg md:rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                sectionFilter === sec.id
                  ? 'bg-[#0f6e6a] text-white'
                  : 'text-[#5a6f76] hover:bg-[#f0f4f3] hover:text-[#13262f]'
              }`}
            >
              {sec.id}. {sec.shortTitle}
            </button>
          ))}
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {filtered.map((c) => {
          const count = docCountByCrit.get(c.id) ?? 0;
          return (
            <article
              key={c.id}
              className="rounded-xl border border-[#d8e2df] bg-white p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-[#5a6f76]">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-[#0f6e6a]">{c.code}</span>
                    <span aria-hidden="true">·</span>
                    <span>до {c.maxPoints} б.</span>
                  </div>
                  {count > 0 && (
                    <span className="inline-flex items-center gap-1 text-[#0f6e6a] font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Загружен ({count})</span>
                    </span>
                  )}
                </div>

                <h3 className="mt-1.5 text-sm font-semibold text-[#13262f] leading-snug">
                  {c.sample.title}
                </h3>
                <p className="mt-1 text-xs text-[#5a6f76] leading-relaxed">
                  {c.criterionTitle}
                </p>

                <div className="mt-3 pt-3 border-t border-[#eef2f1] text-xs">
                  <p className="font-semibold text-[#13262f] mb-1">Что приложить:</p>
                  <ul className="space-y-1 text-[#374a52] list-disc list-inside">
                    {c.acceptedDocs.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => onOpenSample(c)}
                  className="flex items-center gap-1.5 rounded-lg bg-[#0f6e6a] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#0b5855] cursor-pointer whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Открыть образец</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportSampleDoc(c, profile)}
                  className="flex items-center gap-1.5 rounded-lg border border-[#d8e2df] bg-white px-3.5 py-2 text-xs font-medium text-[#13262f] hover:border-[#0f6e6a] hover:text-[#0f6e6a] cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Word (.doc)</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
