import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  EyeOff,
  FileCheck2,
  FileText,
  HelpCircle,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  CriteriaSection,
  CriterionRow,
  CriterionScoreEntry,
  StoredDocument,
} from '../types';

interface CriteriaViewProps {
  sections: CriteriaSection[];
  criteria: CriterionRow[];
  hiddenCriteria: CriterionRow[];
  modifiedCriterionIds: Set<string>;
  modifiedSectionIds: Set<number>;
  builtInCriterionIds: Set<string>;
  scores: Record<string, CriterionScoreEntry>;
  documents: StoredDocument[];
  adminMode: boolean;
  onToggleAdminMode: () => void;
  onSetScore: (
    criterionId: string,
    patch: Partial<CriterionScoreEntry> & { teacherScore?: number | null; commissionScore?: number | null },
  ) => void;
  onResetScore: (criterionId: string) => void;
  onOpenSample: (criterion: CriterionRow) => void;
  onUploadForCriterion: (criterionId: string, files: FileList) => void;
  onScanForCriterion: (criterionId: string) => void;
  onOpenDocPreview: (doc: StoredDocument) => void;
  onOpenAddCustom: () => void;
  onEditCriterion: (criterion: CriterionRow) => void;
  onEditSection: (section: CriteriaSection) => void;
  onHideBuiltIn: (criterionId: string) => void;
  onRestoreHidden: (criterionId: string) => void;
  onRestoreAllDefaults: () => void;
  onExportCriteriaConfig: () => void;
  onImportCriteriaConfig: (file: File) => void;
  onDeleteCustom: (criterionId: string) => void;
}

export const CriteriaView: React.FC<CriteriaViewProps> = ({
  sections,
  criteria,
  hiddenCriteria,
  modifiedCriterionIds,
  modifiedSectionIds,
  builtInCriterionIds,
  scores,
  documents,
  adminMode,
  onToggleAdminMode,
  onSetScore,
  onResetScore,
  onOpenSample,
  onUploadForCriterion,
  onScanForCriterion,
  onOpenDocPreview,
  onOpenAddCustom,
  onEditCriterion,
  onEditSection,
  onHideBuiltIn,
  onRestoreHidden,
  onRestoreAllDefaults,
  onExportCriteriaConfig,
  onImportCriteriaConfig,
  onDeleteCustom,
}) => {
  const [selectedSection, setSelectedSection] = useState<number | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'scored' | 'missing_docs'>('all');
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(criteria[0]?.id ?? null);
  const [showHidden, setShowHidden] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const configImportRef = useRef<HTMLInputElement | null>(null);
  const pendingCriterionRef = useRef<string | null>(null);

  const docsByCriterion = useMemo(() => {
    const map = new Map<string, StoredDocument[]>();
    for (const doc of documents) {
      for (const cid of doc.criterionIds) {
        const list = map.get(cid) ?? [];
        list.push(doc);
        map.set(cid, list);
      }
    }
    return map;
  }, [documents]);

  const filteredCriteria = useMemo(() => {
    const q = query.trim().toLowerCase();
    return criteria.filter((c) => {
      if (selectedSection !== 'all' && c.sectionId !== selectedSection) return false;
      const sc = scores[c.id];
      const hasScore = (sc?.teacherScore ?? 0) > 0;
      const hasDocs = (docsByCriterion.get(c.id)?.length ?? 0) > 0;
      if (statusFilter === 'scored' && !hasScore) return false;
      if (statusFilter === 'missing_docs' && hasDocs) return false;
      if (q) {
        const hay = `${c.code} ${c.indicatorGroup} ${c.criterionTitle} ${c.conditionText} ${c.indicatorsText} ${c.acceptedDocs.join(' ')}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [criteria, selectedSection, statusFilter, query, scores, docsByCriterion]);

  const triggerUpload = (criterionId: string) => {
    pendingCriterionRef.current = criterionId;
    fileInputRef.current?.click();
  };

  return (
    <div className="space-y-5">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,.csv"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0 && pendingCriterionRef.current) {
            onUploadForCriterion(pendingCriterionRef.current, e.target.files);
          }
          e.target.value = '';
        }}
      />

      {/* Filter Toolbar */}
      <div className="rounded-xl border border-[#d8e2df] bg-white p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#5a6f76] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Поиск по номеру «1.1.3», «4.4.2» или слову «ВПР», «ГТО»…"
              className="w-full rounded-lg border border-[#d8e2df] bg-[#f9fbfa] pl-9 pr-3 py-2 text-sm text-[#13262f] placeholder:text-[#7c9096] focus:border-[#0f6e6a] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-lg bg-[#f0f4f3] p-1 gap-0.5">
              {(
                [
                  { id: 'all', label: 'Все' },
                  { id: 'scored', label: 'С баллами' },
                  { id: 'missing_docs', label: 'Без файлов' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStatusFilter(item.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    statusFilter === item.id
                      ? 'bg-white text-[#13262f] shadow-xs'
                      : 'text-[#5a6f76] hover:text-[#13262f]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onOpenAddCustom}
              className="flex items-center gap-1.5 rounded-lg border border-[#d8e2df] bg-white px-3 py-2 text-xs font-medium text-[#13262f] hover:border-[#0f6e6a] hover:text-[#0f6e6a] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Свой критерий</span>
            </button>

            <button
              type="button"
              onClick={onToggleAdminMode}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                adminMode
                  ? 'border-[#0f6e6a] bg-[#0f6e6a] text-white'
                  : 'border-[#d8e2df] bg-white text-[#13262f] hover:border-[#0f6e6a] hover:text-[#0f6e6a]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Режим администрации</span>
            </button>
          </div>
        </div>

        {/* Admin Mode Management Bar */}
        {adminMode && (
          <div className="rounded-lg border border-[#b9d6cf] bg-[#eff7f4] px-4 py-3 space-y-2.5 text-xs">
            <input
              ref={configImportRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportCriteriaConfig(file);
                e.target.value = '';
              }}
            />
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
              <div>
                <p className="font-semibold text-[#0d3b3e]">
                  Режим редактирования критериев включён
                </p>
                <p className="text-[11px] text-[#455c63] mt-0.5 tabular-nums">
                  Изменено стандартных: {modifiedCriterionIds.size} · Скрыто: {hiddenCriteria.length} · Изменено разделов: {modifiedSectionIds.size}. Можно выгрузить шаблон критериев и раздать педагогам.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onExportCriteriaConfig}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#0f6e6a] bg-white px-2.5 py-1.5 font-medium text-[#0f6e6a] hover:bg-[#e6f2ee] cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Экспорт критериев</span>
                </button>
                <button
                  type="button"
                  onClick={() => configImportRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#d8e2df] bg-white px-2.5 py-1.5 font-medium text-[#13262f] hover:border-[#0f6e6a] cursor-pointer whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Импорт критериев</span>
                </button>
                {hiddenCriteria.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowHidden((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#d8e2df] bg-white px-2.5 py-1.5 font-medium text-[#13262f] hover:border-[#0f6e6a] cursor-pointer whitespace-nowrap"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>{showHidden ? 'Скрыть список' : `Скрытые (${hiddenCriteria.length})`}</span>
                  </button>
                )}
                {(modifiedCriterionIds.size > 0 || hiddenCriteria.length > 0 || modifiedSectionIds.size > 0) && (
                  <button
                    type="button"
                    onClick={onRestoreAllDefaults}
                    className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 font-medium text-[#9a3412] hover:bg-[#ffedd5] cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Сбросить всё</span>
                  </button>
                )}
              </div>
            </div>

            {showHidden && hiddenCriteria.length > 0 && (
              <div className="pt-2 border-t border-[#cce0db] space-y-1.5">
                <p className="font-medium text-[#0d3b3e]">Скрытые стандартные критерии:</p>
                <div className="flex flex-wrap gap-2">
                  {hiddenCriteria.map((hc) => (
                    <button
                      key={hc.id}
                      type="button"
                      onClick={() => onRestoreHidden(hc.id)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#d8e2df] bg-white px-2.5 py-1 text-[11px] text-[#13262f] hover:border-[#0f6e6a] cursor-pointer"
                    >
                      <span className="font-mono font-semibold text-[#0f6e6a]">{hc.code}</span>
                      <span className="max-w-[240px] truncate">{hc.criterionTitle}</span>
                      <RotateCcw className="w-3 h-3 text-[#0f6e6a]" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Section filter bar */}
        <div className="flex flex-nowrap overflow-x-auto no-scrollbar md:flex-wrap items-center gap-1.5 pt-2 border-t border-[#eef2f1] -mx-1 px-1">
          <button
            type="button"
            onClick={() => setSelectedSection('all')}
            className={`px-3 min-h-[38px] md:min-h-0 py-1.5 text-xs font-medium rounded-lg md:rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedSection === 'all'
                ? 'bg-[#0f6e6a] text-white'
                : 'text-[#5a6f76] hover:bg-[#f0f4f3] hover:text-[#13262f]'
            }`}
          >
            Все разделы
          </button>
          {sections.map((sec) => {
            const rawSum = criteria
              .filter((c) => c.sectionId === sec.id)
              .reduce((acc, c) => acc + (scores[c.id]?.teacherScore ?? 0), 0);
            const active = selectedSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setSelectedSection(sec.id)}
                className={`px-3 min-h-[38px] md:min-h-0 py-1.5 text-xs font-medium rounded-lg md:rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  active
                    ? 'bg-[#0f6e6a] text-white'
                    : 'text-[#5a6f76] hover:bg-[#f0f4f3] hover:text-[#13262f]'
                }`}
              >
                {sec.id}. {sec.shortTitle}{' '}
                <span className={active ? 'text-[#d4ee6a]' : 'text-[#7c9096]'}>
                  {Math.min(sec.maxPoints, rawSum).toLocaleString('ru-RU')}/{sec.maxPoints}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Grouped Criteria Sections */}
      {sections
        .filter((sec) => selectedSection === 'all' || sec.id === selectedSection)
        .map((sec) => {
          const items = filteredCriteria.filter((c) => c.sectionId === sec.id);
          if (items.length === 0) return null;

          const allSecItems = criteria.filter((c) => c.sectionId === sec.id);
          const rawTotal = allSecItems.reduce(
            (sum, c) => sum + (scores[c.id]?.teacherScore ?? 0),
            0,
          );
          const cappedTotal = Math.min(sec.maxPoints, rawTotal);
          const isOverCap = rawTotal > sec.maxPoints;

          return (
            <section
              key={sec.id}
              className="rounded-xl border border-[#d8e2df] bg-white overflow-hidden"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#e6f2ee] border-b border-[#cfe0da] px-5 py-3.5">
                <div className="min-w-0">
                  <div className="flex items-center flex-wrap gap-2">
                    <h2 className="text-sm font-semibold text-[#13262f]">{sec.title}</h2>
                    {adminMode && (
                      <button
                        type="button"
                        onClick={() => onEditSection(sec)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#b9d6cf] bg-white px-2 py-0.5 text-[11px] font-medium text-[#0f6e6a] hover:border-[#0f6e6a] cursor-pointer whitespace-nowrap"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Изменить раздел</span>
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-[#4b6369] mt-0.5">{sec.summary}</p>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-mono font-semibold tabular-nums text-[#0f6e6a]">
                    {cappedTotal.toLocaleString('ru-RU')} / {sec.maxPoints} б.
                  </div>
                  {isOverCap && (
                    <div className="text-[11px] font-medium text-[#b45309]">
                      Сумма {rawTotal.toLocaleString('ru-RU')} (учтено {sec.maxPoints})
                    </div>
                  )}
                </div>
              </div>

              <div className="divide-y divide-[#e7eeec]">
                {items.map((item) => {
                  const sc = scores[item.id];
                  const val = sc?.teacherScore ?? 0;
                  const attached = docsByCriterion.get(item.id) ?? [];
                  const isExpanded = expandedId === item.id;

                  return (
                    <div key={item.id} className="transition-colors">
                      {/* Main Row */}
                      <div className="px-5 py-4 flex flex-col md:flex-row md:items-start gap-4">
                        <div
                          className="flex-1 min-w-0 cursor-pointer"
                          onClick={() => setExpandedId(isExpanded ? null : item.id)}
                        >
                          <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs text-[#5a6f76]">
                            <span className="font-mono font-semibold text-[#0f6e6a]">
                              {item.code}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>Макс. {item.maxPoints} б.</span>
                            {modifiedCriterionIds.has(item.id) && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#b45309] font-medium">изменён</span>
                              </>
                            )}
                            {attached.length > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 text-[#0f6e6a] font-medium">
                                  <FileCheck2 className="w-3 h-3" />
                                  {attached.length}{' '}
                                  {attached.length === 1
                                    ? 'файл'
                                    : attached.length < 5
                                      ? 'файла'
                                      : 'файлов'}
                                </span>
                              </>
                            )}
                            {sc?.source === 'suggested' && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#0f6e6a] font-medium">
                                  Предложено программой
                                </span>
                              </>
                            )}
                            {sc?.source === 'manual' && val > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#5a6f76]">Введено вручную</span>
                              </>
                            )}
                          </div>

                          <h3 className="mt-1 text-sm font-semibold text-[#13262f] leading-snug">
                            {item.criterionTitle}
                          </h3>
                          <p className="mt-1 text-xs text-[#5a6f76] leading-relaxed">
                            {item.conditionText}
                          </p>
                        </div>

                        {/* Right Score Control */}
                        <div className="flex items-center gap-2 shrink-0 md:pt-1">
                          {adminMode && (
                            <div className="flex items-center gap-1 mr-1">
                              <button
                                type="button"
                                onClick={() => onEditCriterion(item)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#b9d6cf] bg-[#eff7f4] px-2.5 py-1.5 text-xs font-medium text-[#0f6e6a] hover:bg-[#dcebe7] cursor-pointer whitespace-nowrap"
                                title="Редактировать критерий"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Изменить</span>
                              </button>
                              {builtInCriterionIds.has(item.id) ? (
                                <button
                                  type="button"
                                  onClick={() => onHideBuiltIn(item.id)}
                                  className="p-1.5 rounded-lg border border-[#e7eeec] text-[#5a6f76] hover:text-[#b91c1c] hover:border-[#fecaca] cursor-pointer"
                                  title="Скрыть критерий"
                                  aria-label={`Скрыть ${item.code}`}
                                >
                                  <EyeOff className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => onDeleteCustom(item.id)}
                                  className="p-1.5 rounded-lg border border-[#e7eeec] text-[#5a6f76] hover:text-[#b91c1c] hover:border-[#fecaca] cursor-pointer"
                                  title="Удалить критерий"
                                  aria-label={`Удалить ${item.code}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                          <div className="flex flex-col items-end">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={0}
                                max={item.maxPoints}
                                step={item.step ?? 0.5}
                                value={sc?.teacherScore === null || sc?.teacherScore === undefined ? '' : sc.teacherScore}
                                placeholder="0"
                                aria-label={`Баллы учителя для ${item.code}`}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  if (raw === '') {
                                    onSetScore(item.id, { teacherScore: null, source: 'none' });
                                    return;
                                  }
                                  const num = Math.max(
                                    0,
                                    Math.min(item.maxPoints, parseFloat(raw.replace(',', '.')) || 0),
                                  );
                                  onSetScore(item.id, { teacherScore: num, source: 'manual' });
                                }}
                                className="w-20 md:w-18 min-h-[42px] md:min-h-0 rounded-xl md:rounded-lg border border-[#d8e2df] bg-white px-2.5 py-1.5 text-center font-mono text-sm font-semibold text-[#13262f] tabular-nums focus:border-[#0f6e6a] focus:outline-none"
                              />
                              <span className="text-xs font-mono text-[#5a6f76] w-9 tabular-nums">
                                / {item.maxPoints}
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => setExpandedId(isExpanded ? null : item.id)}
                            className="min-w-[42px] min-h-[42px] md:min-w-0 md:min-h-0 flex items-center justify-center p-2 rounded-xl md:rounded-lg border border-[#e7eeec] text-[#5a6f76] hover:text-[#13262f] hover:border-[#cfd9d6] cursor-pointer"
                            aria-label={isExpanded ? 'Свернуть подсказки' : 'Раскрыть подсказки и образец'}
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Expanded Guidance, Options, Sample & Attachments */}
                      {isExpanded && (
                        <div className="bg-[#f8fbfa] border-t border-[#eef2f1] px-5 py-4 space-y-4">
                          {/* Quick scoring helper */}
                          {item.scoringOptions.length > 0 && (
                            <div>
                              <p className="text-xs font-semibold text-[#13262f] mb-2">
                                Быстрый выбор баллов по индикаторам:
                              </p>
                              <div className="flex flex-wrap gap-2">
                                {item.scoringOptions.map((opt, idx) => {
                                  const isSelected = sc?.teacherScore === opt.points && sc.teacherScore !== null;
                                  return (
                                    <button
                                      key={idx}
                                      type="button"
                                      onClick={() =>
                                        onSetScore(item.id, {
                                          teacherScore: opt.points,
                                          source: 'manual',
                                        })
                                      }
                                      title={opt.hint}
                                      className={`rounded-xl md:rounded-lg border px-3 min-h-[40px] md:min-h-0 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                                        isSelected
                                          ? 'border-[#0f6e6a] bg-[#0f6e6a] text-white'
                                          : 'border-[#d8e2df] bg-white text-[#13262f] hover:border-[#0f6e6a] hover:text-[#0f6e6a]'
                                      }`}
                                    >
                                      {opt.label}{' '}
                                      <span className={`font-mono tabular-nums ${isSelected ? 'text-[#d4ee6a]' : 'text-[#5a6f76]'}`}>
                                        ({opt.points})
                                      </span>
                                    </button>
                                  );
                                })}
                                {val > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => onResetScore(item.id)}
                                    className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-[#5a6f76] hover:text-[#b91c1c] cursor-pointer whitespace-nowrap"
                                  >
                                    <RotateCcw className="w-3 h-3" />
                                    <span>Сбросить</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Official indicators + Plain language guide */}
                          <div className="grid lg:grid-cols-2 gap-4 text-xs">
                            <div className="space-y-2 border-t border-[#e2ebe8] pt-3">
                              <div className="flex items-center gap-1.5 font-semibold text-[#13262f]">
                                <HelpCircle className="w-3.5 h-3.5 text-[#0f6e6a]" />
                                <span>Объяснение простыми словами</span>
                              </div>
                              <p className="text-[#374a52] leading-relaxed">{item.explanation}</p>
                              <p className="text-[#5a6f76] leading-relaxed">
                                <strong className="text-[#13262f]">На что обратить внимание:</strong>{' '}
                                {item.tips}
                              </p>
                              <div className="pt-1">
                                <p className="font-semibold text-[#13262f] mb-1">
                                  Официальные индикаторы:
                                </p>
                                <p className="whitespace-pre-line text-[#5a6f76] leading-relaxed">
                                  {item.indicatorsText}
                                </p>
                              </div>
                            </div>

                            <div className="space-y-2.5 border-t border-[#e2ebe8] pt-3">
                              <p className="font-semibold text-[#13262f]">
                                Какие документы нужны:
                              </p>
                              <ul className="list-disc list-inside space-y-1 text-[#374a52]">
                                {item.acceptedDocs.map((docDesc, i) => (
                                  <li key={i}>{docDesc}</li>
                                ))}
                              </ul>

                              <div className="flex flex-wrap items-center gap-2 pt-2">
                                <button
                                  type="button"
                                  onClick={() => onOpenSample(item)}
                                  className="flex items-center gap-1.5 rounded-lg border border-[#0f6e6a] bg-white px-3 py-1.5 text-xs font-medium text-[#0f6e6a] hover:bg-[#e6f2ee] transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                  <span>Показать образец</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => triggerUpload(item.id)}
                                  className="flex items-center gap-1.5 rounded-lg bg-[#0f6e6a] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#0b5855] transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  <Upload className="w-3.5 h-3.5" />
                                  <span>Загрузить файл</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onScanForCriterion(item.id)}
                                  className="flex items-center gap-1.5 rounded-lg border border-[#d8e2df] bg-white px-3 py-1.5 text-xs font-medium text-[#13262f] hover:border-[#0f6e6a] hover:text-[#0f6e6a] transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  <Camera className="w-3.5 h-3.5" />
                                  <span>Скан камерой</span>
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Suggestion note if any */}
                          {sc?.suggestedReason && (
                            <div className="rounded-lg border border-[#cfe0da] bg-[#edf6f3] px-3.5 py-2.5 text-xs text-[#13262f]">
                              <span className="font-semibold text-[#0f6e6a]">
                                Обоснование программы ({sc.suggestedScore ?? 0} б.):
                              </span>{' '}
                              {sc.suggestedReason}
                            </div>
                          )}

                          {/* Attached files */}
                          {attached.length > 0 && (
                            <div className="border-t border-[#e2ebe8] pt-3">
                              <p className="text-xs font-semibold text-[#13262f] mb-2">
                                Прикреплённые подтверждения:
                              </p>
                              <div className="flex flex-wrap gap-2">
                                {attached.map((d) => (
                                  <button
                                    key={d.id}
                                    type="button"
                                    onClick={() => onOpenDocPreview(d)}
                                    className="inline-flex items-center gap-2 rounded-lg border border-[#d8e2df] bg-white px-3 py-1.5 text-xs text-[#13262f] hover:border-[#0f6e6a] hover:text-[#0f6e6a] cursor-pointer max-w-xs"
                                  >
                                    <span className="font-mono text-[10px] font-semibold text-[#0f6e6a]">
                                      {d.ext.toUpperCase()}
                                    </span>
                                    <span className="truncate">{d.name}</span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Optional note + Commission score */}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#e2ebe8] pt-3 text-xs">
                            <input
                              type="text"
                              value={sc?.note ?? ''}
                              onChange={(e) => onSetScore(item.id, { note: e.target.value })}
                              placeholder="Комментарий или номер приказа/справки (необязательно)"
                              className="flex-1 rounded-lg border border-[#d8e2df] bg-white px-3 py-1.5 text-xs text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
                            />
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[#5a6f76]">Баллы комиссии:</span>
                              <input
                                type="number"
                                min={0}
                                max={item.maxPoints}
                                step={item.step ?? 0.5}
                                value={
                                  sc?.commissionScore === null || sc?.commissionScore === undefined
                                    ? ''
                                    : sc.commissionScore
                                }
                                placeholder="—"
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  onSetScore(item.id, {
                                    commissionScore:
                                      raw === ''
                                        ? null
                                        : Math.max(
                                            0,
                                            Math.min(
                                              item.maxPoints,
                                              parseFloat(raw.replace(',', '.')) || 0,
                                            ),
                                          ),
                                  });
                                }}
                                className="w-16 rounded-lg border border-[#d8e2df] bg-white px-2 py-1 text-center font-mono text-xs tabular-nums text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
                              />
                              {item.isCustom && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteCustom(item.id)}
                                  className="text-[#b91c1c] hover:underline cursor-pointer ml-2"
                                >
                                  Удалить
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}

      {filteredCriteria.length === 0 && (
        <div className="rounded-xl border border-[#d8e2df] bg-white p-10 text-center">
          <p className="text-sm font-medium text-[#13262f]">
            По выбранным условиям критерии не найдены
          </p>
          <p className="mt-1 text-xs text-[#5a6f76]">
            Попробуйте изменить поисковый запрос или сбросить фильтр раздела.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSelectedSection('all');
              setStatusFilter('all');
            }}
            className="mt-4 rounded-lg border border-[#d8e2df] px-4 py-2 text-xs font-medium text-[#13262f] hover:border-[#0f6e6a] hover:text-[#0f6e6a] cursor-pointer"
          >
            Сбросить фильтры
          </button>
        </div>
      )}
    </div>
  );
};
