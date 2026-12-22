import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, FolderArchive, Plus, Printer, Trash2, UserCheck } from 'lucide-react';
import type {
  CriteriaSection,
  CriterionRow,
  CriterionScoreEntry,
  TeacherProfile,
} from '../types';

interface SummaryTableViewProps {
  profile: TeacherProfile;
  sections: CriteriaSection[];
  criteria: CriterionRow[];
  scores: Record<string, CriterionScoreEntry>;
  onUpdateProfile: (patch: Partial<TeacherProfile>) => void;
  onSetScore: (
    criterionId: string,
    patch: Partial<CriterionScoreEntry> & { teacherScore?: number | null; commissionScore?: number | null },
  ) => void;
  onExportXlsx: () => void;
  onExportZip: () => void;
  onPrint: () => void;
}

interface GroupedRow {
  item: CriterionRow;
  groupIndex: number;
  isGroupStart: boolean;
  isGroupEnd: boolean;
}

function buildGroupedRows(items: CriterionRow[]): GroupedRow[] {
  const result: GroupedRow[] = [];
  let i = 0;
  let groupIndex = 0;
  while (i < items.length) {
    const groupText = items[i].indicatorGroup.trim();
    let j = i + 1;
    while (j < items.length && items[j].indicatorGroup.trim() === groupText) {
      j += 1;
    }
    for (let k = i; k < j; k += 1) {
      result.push({
        item: items[k],
        groupIndex,
        isGroupStart: k === i,
        isGroupEnd: k === j - 1,
      });
    }
    groupIndex += 1;
    i = j;
  }
  return result;
}

export const SummaryTableView: React.FC<SummaryTableViewProps> = ({
  profile,
  sections,
  criteria,
  scores,
  onUpdateProfile,
  onSetScore,
  onExportXlsx,
  onExportZip,
  onPrint,
}) => {
  const [onlyFilled, setOnlyFilled] = useState(false);
  const [showSignatories, setShowSignatories] = useState(false);
  const [newItemSigId, setNewItemSigId] = useState<string>('');
  const [mobileLayout, setMobileLayout] = useState<'cards' | 'table'>('cards');

  const getSignatory = (sec: CriteriaSection) => {
    const custom = profile.sectionSignatories?.[sec.id];
    return {
      role: custom?.role !== undefined ? custom.role : (sec.defaultResponsibleRole ?? 'Ответственный сотрудник'),
      name: custom?.name ?? '',
    };
  };

  const updateSignatory = (sectionId: number, patch: { role?: string; name?: string }) => {
    const existing = profile.sectionSignatories ?? {};
    const prev = existing[sectionId] ?? {};
    onUpdateProfile({
      sectionSignatories: {
        ...existing,
        [sectionId]: { ...prev, ...patch },
      },
    });
  };

  const getItemSignatory = (item: CriterionRow) => {
    const custom = profile.criterionSignatories?.[item.id];
    const role = custom?.role !== undefined ? custom.role : (item.responsibleRole ?? '');
    const name = custom?.name !== undefined ? custom.name : (item.responsibleName ?? '');
    const hasConfigured = Boolean(custom || item.responsibleRole || item.responsibleName);
    return { role, name, hasConfigured };
  };

  const updateItemSignatory = (criterionId: string, patch: { role?: string; name?: string }) => {
    const existing = profile.criterionSignatories ?? {};
    const prev = existing[criterionId] ?? {};
    onUpdateProfile({
      criterionSignatories: {
        ...existing,
        [criterionId]: { ...prev, ...patch },
      },
    });
  };

  const removeItemSignatory = (criterionId: string) => {
    const existing = { ...(profile.criterionSignatories ?? {}) };
    delete existing[criterionId];
    onUpdateProfile({ criterionSignatories: existing });
  };

  const configuredItemSigIds = useMemo(() => {
    const ids = new Set<string>();
    for (const c of criteria) {
      if (profile.criterionSignatories?.[c.id] || c.responsibleRole || c.responsibleName) {
        ids.add(c.id);
      }
    }
    return criteria.filter((c) => ids.has(c.id));
  }, [criteria, profile.criterionSignatories]);

  const unconfiguredCriteria = useMemo(
    () =>
      criteria.filter(
        (c) => !profile.criterionSignatories?.[c.id] && !c.responsibleRole && !c.responsibleName,
      ),
    [criteria, profile.criterionSignatories],
  );

  const sectionTotals = useMemo(
    () =>
      sections.map((sec) => {
        const items = criteria.filter((c) => c.sectionId === sec.id);
        const teacherRaw = items.reduce((s, c) => s + (scores[c.id]?.teacherScore ?? 0), 0);
        const commissionRaw = items.reduce((s, c) => s + (scores[c.id]?.commissionScore ?? 0), 0);
        const hasCommission = items.some(
          (c) => scores[c.id]?.commissionScore !== null && scores[c.id]?.commissionScore !== undefined,
        );
        const filledCount = items.filter((c) => (scores[c.id]?.teacherScore ?? 0) > 0).length;
        return {
          sectionId: sec.id,
          teacherRaw,
          teacherCapped: Math.min(sec.maxPoints, teacherRaw),
          commissionRaw,
          commissionCapped: Math.min(sec.maxPoints, commissionRaw),
          hasCommission,
          filledCount,
          totalCount: items.length,
        };
      }),
    [sections, criteria, scores],
  );

  const totalMaxPoints = useMemo(
    () => sections.reduce((s, sec) => s + sec.maxPoints, 0) || 100,
    [sections],
  );
  const grandTeacher = Math.min(
    totalMaxPoints,
    sectionTotals.reduce((s, t) => s + t.teacherCapped, 0),
  );
  const grandCommission = Math.min(
    totalMaxPoints,
    sectionTotals.reduce((s, t) => s + t.commissionCapped, 0),
  );
  const anyCommission = sectionTotals.some((t) => t.hasCommission);
  const totalFilledCount = sectionTotals.reduce((s, t) => s + t.filledCount, 0);

  return (
    <div className="space-y-5">
      {/* Toolbar + Profile */}
      <div className="rounded-xl border border-[#d8e2df] bg-white p-5 space-y-4 no-print shadow-[0_1px_2px_rgba(19,38,47,0.03)]">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#13262f]">
              Итоговая таблица стимулирующих выплат
            </h2>
            <p className="text-xs text-[#5a6f76] mt-0.5">
              Баллы можно редактировать прямо в таблице — итоги по разделам и общий балл пересчитываются автоматически.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex md:hidden items-center rounded-lg bg-[#f0f4f3] p-0.5 mr-1">
              <button
                type="button"
                onClick={() => setMobileLayout('cards')}
                className={`px-2.5 min-h-[34px] text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  mobileLayout === 'cards'
                    ? 'bg-white text-[#13262f] shadow-xs'
                    : 'text-[#5a6f76]'
                }`}
              >
                Карточки
              </button>
              <button
                type="button"
                onClick={() => setMobileLayout('table')}
                className={`px-2.5 min-h-[34px] text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  mobileLayout === 'table'
                    ? 'bg-white text-[#0f6e6a] shadow-xs'
                    : 'text-[#5a6f76]'
                }`}
              >
                Таблица
              </button>
            </div>

            <div className="inline-flex items-center rounded-lg bg-[#f0f4f3] p-0.5 mr-1">
              <button
                type="button"
                onClick={() => setOnlyFilled(false)}
                className={`px-2.5 min-h-[34px] md:min-h-0 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  !onlyFilled
                    ? 'bg-white text-[#13262f] shadow-xs'
                    : 'text-[#5a6f76] hover:text-[#13262f]'
                }`}
              >
                Все ({criteria.length})
              </button>
              <button
                type="button"
                onClick={() => setOnlyFilled(true)}
                className={`px-2.5 min-h-[34px] md:min-h-0 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                  onlyFilled
                    ? 'bg-white text-[#0f6e6a] shadow-xs'
                    : 'text-[#5a6f76] hover:text-[#13262f]'
                }`}
              >
                С баллами ({totalFilledCount})
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowSignatories((v) => !v)}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                showSignatories
                  ? 'border-[#0f6e6a] bg-[#e6f2ee] text-[#0f6e6a]'
                  : 'border-[#d8e2df] bg-white text-[#13262f] hover:border-[#0f6e6a] hover:text-[#0f6e6a]'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Ответственные</span>
            </button>
            <button
              type="button"
              onClick={onExportXlsx}
              className="flex items-center gap-1.5 rounded-lg bg-[#0f6e6a] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#0b5855] transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={onExportZip}
              className="flex items-center gap-1.5 rounded-lg border border-[#d8e2df] bg-white px-3.5 py-2 text-xs font-medium text-[#13262f] hover:border-[#0f6e6a] hover:text-[#0f6e6a] transition-colors cursor-pointer whitespace-nowrap"
            >
              <FolderArchive className="w-3.5 h-3.5" />
              <span>Архив ZIP</span>
            </button>
            <button
              type="button"
              onClick={onPrint}
              className="flex items-center gap-1.5 rounded-lg border border-[#d8e2df] bg-white px-3.5 py-2 text-xs font-medium text-[#13262f] hover:border-[#0f6e6a] hover:text-[#0f6e6a] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Печать / PDF</span>
            </button>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-[#eef2f1]">
          <label className="block text-xs">
            <span className="text-[#5a6f76] font-medium">ФИО учителя</span>
            <input
              type="text"
              value={profile.fullName}
              onChange={(e) => onUpdateProfile({ fullName: e.target.value })}
              placeholder="Иванова Мария Петровна"
              className="mt-1 w-full rounded-lg border border-[#d8e2df] bg-[#fbfcfc] px-3 py-1.5 text-sm text-[#13262f] focus:border-[#0f6e6a] focus:bg-white focus:outline-none"
            />
          </label>
          <label className="block text-xs">
            <span className="text-[#5a6f76] font-medium">Образовательная организация</span>
            <input
              type="text"
              value={profile.schoolName}
              onChange={(e) => onUpdateProfile({ schoolName: e.target.value })}
              placeholder="МБОУ СОШ № …"
              className="mt-1 w-full rounded-lg border border-[#d8e2df] bg-[#fbfcfc] px-3 py-1.5 text-sm text-[#13262f] focus:border-[#0f6e6a] focus:bg-white focus:outline-none"
            />
          </label>
          <label className="block text-xs">
            <span className="text-[#5a6f76] font-medium">Предмет / классы</span>
            <input
              type="text"
              value={profile.subjects}
              onChange={(e) => onUpdateProfile({ subjects: e.target.value })}
              placeholder="Математика, 5–9 классы"
              className="mt-1 w-full rounded-lg border border-[#d8e2df] bg-[#fbfcfc] px-3 py-1.5 text-sm text-[#13262f] focus:border-[#0f6e6a] focus:bg-white focus:outline-none"
            />
          </label>
          <label className="block text-xs">
            <span className="text-[#5a6f76] font-medium">Отчётный период</span>
            <input
              type="text"
              value={profile.periodLabel}
              onChange={(e) => onUpdateProfile({ periodLabel: e.target.value })}
              placeholder="2026 год"
              className="mt-1 w-full rounded-lg border border-[#d8e2df] bg-[#fbfcfc] px-3 py-1.5 text-sm text-[#13262f] focus:border-[#0f6e6a] focus:bg-white focus:outline-none"
            />
          </label>
        </div>

        {/* Editable per-section and per-criterion responsible signatories */}
        {showSignatories && (
          <div className="pt-3 border-t border-[#eef2f1] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-semibold text-[#13262f]">
                  Ответственные сотрудники (подписи при печати и в Excel)
                </h3>
                <p className="text-[11px] text-[#5a6f76] mt-0.5">
                  Можно указать должность и ФИО для целого раздела и/или для отдельных подпунктов. Пустое ФИО заполняется от руки после распечатки.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#13262f] cursor-pointer shrink-0 select-none">
                <input
                  type="checkbox"
                  checked={Boolean(profile.showAllItemSignatories)}
                  onChange={(e) => onUpdateProfile({ showAllItemSignatories: e.target.checked })}
                  className="rounded border-[#b9c7c3] accent-[#0f6e6a] w-4 h-4 cursor-pointer"
                />
                <span>Строка подписи в каждом подпункте</span>
              </label>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5a6f76]">
                По разделам
              </p>
              <div className="grid gap-2">
                {sections.map((sec) => {
                  const sig = getSignatory(sec);
                  return (
                    <div
                      key={sec.id}
                      className="grid grid-cols-1 md:grid-cols-[minmax(180px,1fr)_minmax(200px,1.2fr)_minmax(200px,1fr)] gap-2 items-center rounded-lg border border-[#e5ecea] bg-[#f9fbfa] px-3 py-2 text-xs"
                    >
                      <div className="font-medium text-[#13262f] truncate">
                        {sec.id}. {sec.shortTitle}
                      </div>
                      <input
                        type="text"
                        value={sig.role}
                        onChange={(e) => updateSignatory(sec.id, { role: e.target.value })}
                        placeholder="Должность ответственного"
                        aria-label={`Должность для раздела ${sec.id}`}
                        className="rounded-md border border-[#d8e2df] bg-white px-2.5 py-1.5 text-xs text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={sig.name}
                        onChange={(e) => updateSignatory(sec.id, { name: e.target.value })}
                        placeholder="ФИО (необязательно)"
                        aria-label={`ФИО ответственного для раздела ${sec.id}`}
                        className="rounded-md border border-[#d8e2df] bg-white px-2.5 py-1.5 text-xs text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-[#eef2f1]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5a6f76]">
                По отдельным подпунктам
              </p>

              {configuredItemSigIds.length > 0 && (
                <div className="grid gap-2">
                  {configuredItemSigIds.map((c) => {
                    const sig = getItemSignatory(c);
                    return (
                      <div
                        key={c.id}
                        className="grid grid-cols-1 md:grid-cols-[minmax(180px,1fr)_minmax(180px,1.1fr)_minmax(180px,1fr)_auto] gap-2 items-center rounded-lg border border-[#dce6e3] bg-white px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 truncate text-[#13262f]">
                          <span className="font-mono font-semibold text-[#0f6e6a] mr-1.5">
                            {c.code}
                          </span>
                          <span>{c.criterionTitle}</span>
                        </div>
                        <input
                          type="text"
                          value={sig.role}
                          onChange={(e) => updateItemSignatory(c.id, { role: e.target.value })}
                          placeholder="Должность / учитель"
                          aria-label={`Должность для пункта ${c.code}`}
                          className="rounded-md border border-[#d8e2df] bg-[#fbfcfc] px-2.5 py-1.5 text-xs text-[#13262f] focus:border-[#0f6e6a] focus:bg-white focus:outline-none"
                        />
                        <input
                          type="text"
                          value={sig.name}
                          onChange={(e) => updateItemSignatory(c.id, { name: e.target.value })}
                          placeholder="ФИО (необязательно)"
                          aria-label={`ФИО для пункта ${c.code}`}
                          className="rounded-md border border-[#d8e2df] bg-[#fbfcfc] px-2.5 py-1.5 text-xs text-[#13262f] focus:border-[#0f6e6a] focus:bg-white focus:outline-none"
                        />
                        {profile.criterionSignatories?.[c.id] ? (
                          <button
                            type="button"
                            onClick={() => removeItemSignatory(c.id)}
                            className="p-1.5 rounded-md text-[#5a6f76] hover:text-[#b91c1c] hover:bg-[#fef2f2] cursor-pointer justify-self-end"
                            title="Убрать подпись для этого подпункта"
                            aria-label={`Убрать ответственного для ${c.code}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <span className="text-[10px] text-[#6a7f86] px-1">из критерия</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {unconfiguredCriteria.length > 0 && (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <select
                    value={newItemSigId}
                    onChange={(e) => setNewItemSigId(e.target.value)}
                    aria-label="Выбрать подпункт для подписи"
                    className="flex-1 rounded-md border border-[#d8e2df] bg-white px-2.5 py-1.5 text-xs text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
                  >
                    <option value="">Выберите подпункт, чтобы назначить подпись…</option>
                    {unconfiguredCriteria.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} — {c.criterionTitle.slice(0, 72)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!newItemSigId}
                    onClick={() => {
                      if (!newItemSigId) return;
                      updateItemSignatory(newItemSigId, { role: '', name: '' });
                      setNewItemSigId('');
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#0f6e6a] bg-white px-3 py-1.5 text-xs font-medium text-[#0f6e6a] hover:bg-[#e6f2ee] disabled:opacity-45 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Назначить ответственного</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Printable Official Sheet */}
      <div className="print-sheet rounded-xl border border-[#cfd9d6] bg-white shadow-[0_2px_8px_rgba(19,38,47,0.04)] overflow-hidden">
        {/* Sheet Header */}
        <div className="print-header px-6 pt-6 pb-4 border-b border-[#e3ebe8] bg-gradient-to-b from-[#f9fbfa] to-white">
          <div className="text-center max-w-4xl mx-auto">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#0f6e6a]">
              Оценочный лист педагогического работника
            </p>
            <h1 className="mt-1.5 text-[15px] sm:text-base font-bold text-[#13262f] leading-snug">
              Показатели и критерии оценки эффективности и результативности профессиональной деятельности учителей за{' '}
              <span className="whitespace-nowrap">{profile.periodLabel || '2026 год'}</span>
            </h1>
          </div>

          <div className="print-meta-grid mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 rounded-lg border border-[#dce6e3] bg-white divide-y sm:divide-y-0 sm:divide-x divide-[#e5ecea] text-xs">
            <div className="px-3 py-2">
              <div className="text-[10px] uppercase tracking-wider text-[#6a7f86]">ФИО учителя</div>
              <div className="mt-0.5 font-semibold text-[#13262f] truncate">
                {profile.fullName || '_________________________'}
              </div>
            </div>
            <div className="px-3 py-2">
              <div className="text-[10px] uppercase tracking-wider text-[#6a7f86]">Организация</div>
              <div className="mt-0.5 font-medium text-[#13262f] truncate">
                {profile.schoolName || '_________________________'}
              </div>
            </div>
            <div className="px-3 py-2">
              <div className="text-[10px] uppercase tracking-wider text-[#6a7f86]">Предмет / классы</div>
              <div className="mt-0.5 font-medium text-[#13262f] truncate">
                {profile.subjects || '_________________________'}
              </div>
            </div>
            <div className="px-3 py-2 flex items-center justify-between gap-2 bg-[#f5faf8]">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[#0f6e6a]">Предв. итог</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-[#0f6e6a] tabular-nums">
                  {grandTeacher.toLocaleString('ru-RU')}{' '}
                  <span className="text-[11px] font-normal text-[#5a6f76]">/ {totalMaxPoints}</span>
                </div>
              </div>
              {anyCommission && (
                <div className="text-right">
                  <div className="text-[10px] uppercase tracking-wider text-[#5a6f76]">Комиссия</div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-[#13262f] tabular-nums">
                    {grandCommission.toLocaleString('ru-RU')}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Card View (thumb-friendly Android layout) */}
        {mobileLayout === 'cards' && (
          <div className="md:hidden no-print px-3.5 pb-4 space-y-4">
            {sections.map((sec) => {
              const allItems = criteria.filter((c) => c.sectionId === sec.id);
              const visibleItems = onlyFilled
                ? allItems.filter((c) => (scores[c.id]?.teacherScore ?? 0) > 0)
                : allItems;
              if (visibleItems.length === 0) return null;
              const tot = sectionTotals.find((t) => t.sectionId === sec.id)!;

              return (
                <div key={sec.id} className="rounded-2xl border border-[#d8e2df] overflow-hidden bg-white">
                  <div className="bg-[#e3efec] px-3.5 py-2.5 flex items-center justify-between gap-2 border-b border-[#cfe0da]">
                    <span className="text-xs font-bold text-[#0d3b3e] leading-snug">
                      {sec.id}. {sec.shortTitle}
                    </span>
                    <span className="font-mono text-xs font-bold text-[#0f6e6a] tabular-nums shrink-0">
                      {tot.teacherCapped.toLocaleString('ru-RU')} / {sec.maxPoints}
                    </span>
                  </div>
                  <div className="divide-y divide-[#eef2f1]">
                    {visibleItems.map((item) => {
                      const sc = scores[item.id];
                      const tVal = sc?.teacherScore;
                      const cVal = sc?.commissionScore;
                      const hasScore = (tVal ?? 0) > 0;
                      return (
                        <div
                          key={item.id}
                          className={`p-3.5 space-y-2.5 ${hasScore ? 'bg-[#f4faf8]' : 'bg-white'}`}
                        >
                          <div>
                            <div className="flex items-center gap-2 text-[11px] text-[#5a6f76]">
                              <span className="font-mono font-semibold text-[#0f6e6a]">
                                {item.code}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">макс. {item.maxPoints} б.</span>
                            </div>
                            <p className="mt-0.5 text-xs font-semibold text-[#13262f] leading-snug">
                              {item.criterionTitle}
                            </p>
                          </div>

                          <div className="grid grid-cols-2 gap-2.5">
                            <label className="block text-[11px]">
                              <span className="text-[#5a6f76] font-medium">Учитель</span>
                              <input
                                type="number"
                                min={0}
                                max={item.maxPoints}
                                step={item.step ?? 0.5}
                                value={tVal === null || tVal === undefined ? '' : tVal}
                                placeholder="—"
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  if (raw === '') {
                                    onSetScore(item.id, { teacherScore: null, source: 'none' });
                                    return;
                                  }
                                  const n = Math.max(
                                    0,
                                    Math.min(item.maxPoints, parseFloat(raw.replace(',', '.')) || 0),
                                  );
                                  onSetScore(item.id, { teacherScore: n, source: 'manual' });
                                }}
                                className="mt-1 w-full rounded-xl border border-[#d8e2df] bg-white px-3 min-h-[42px] font-mono text-sm font-semibold text-[#0f6e6a] text-center tabular-nums focus:border-[#0f6e6a] focus:outline-none"
                              />
                            </label>
                            <label className="block text-[11px]">
                              <span className="text-[#5a6f76] font-medium">Комиссия</span>
                              <input
                                type="number"
                                min={0}
                                max={item.maxPoints}
                                step={item.step ?? 0.5}
                                value={cVal === null || cVal === undefined ? '' : cVal}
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
                                className="mt-1 w-full rounded-xl border border-[#d8e2df] bg-white px-3 min-h-[42px] font-mono text-sm font-semibold text-[#13262f] text-center tabular-nums focus:border-[#0f6e6a] focus:outline-none"
                              />
                            </label>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {onlyFilled && totalFilledCount === 0 && (
              <div className="rounded-xl border border-[#d8e2df] bg-[#f9fbfa] p-6 text-center text-xs text-[#5a6f76]">
                Пока нет критериев с баллами. Переключитесь на «Все» или заполните баллы во вкладке «Критерии».
              </div>
            )}

            <div className="rounded-2xl border border-[#7b9a84] bg-[#e3efda] px-4 py-3.5 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#13262f]">
                Итого по всем разделам
              </span>
              <span className="font-mono text-base font-bold text-[#0f6e6a] tabular-nums">
                {grandTeacher.toLocaleString('ru-RU')} / {totalMaxPoints} б.
              </span>
            </div>
          </div>
        )}

        {/* Table Container */}
        <div className={`print-table-wrap overflow-x-auto px-4 sm:px-6 py-4 ${mobileLayout === 'cards' ? 'hidden md:block print:block' : 'block'}`}>
          <table className="print-table w-full min-w-[960px] table-fixed border-collapse text-[12px] text-[#13262f]">
            <colgroup>
              <col className="w-[5.5%]" />
              <col className="w-[16%]" />
              <col className="w-[18.5%]" />
              <col className="w-[21%]" />
              <col className="w-[20.5%]" />
              <col className="w-[6.5%]" />
              <col className="w-[6%]" />
              <col className="w-[6%]" />
            </colgroup>

            <thead>
              <tr className="bg-[#0f6e6a] text-white text-[11px] font-semibold leading-tight">
                <th className="border border-[#0d5d5a] border-r-white/20 px-2 py-2.5 text-center whitespace-nowrap">
                  № пп
                </th>
                <th className="border border-[#0d5d5a] border-r-white/20 px-2.5 py-2.5 text-left">
                  Наименование показателя
                </th>
                <th className="border border-[#0d5d5a] border-r-white/20 px-2.5 py-2.5 text-left">
                  Наименование критерия
                </th>
                <th className="border border-[#0d5d5a] border-r-white/20 px-2.5 py-2.5 text-left">
                  Условия получения выплаты
                </th>
                <th className="border border-[#0d5d5a] border-r-white/20 px-2.5 py-2.5 text-left">
                  Индикаторы показателя
                </th>
                <th className="border border-[#0d5d5a] border-r-white/20 px-2 py-2.5 text-center">
                  Макс. балл
                </th>
                <th className="border border-[#0d5d5a] border-r-white/20 px-2 py-2.5 text-center">
                  Учитель
                </th>
                <th className="border border-[#0d5d5a] px-2 py-2.5 text-center">
                  Комиссия
                </th>
              </tr>
            </thead>

            <tbody>
              {sections.map((sec) => {
                const allItems = criteria.filter((c) => c.sectionId === sec.id);
                const visibleItems = onlyFilled
                  ? allItems.filter((c) => (scores[c.id]?.teacherScore ?? 0) > 0)
                  : allItems;
                if (visibleItems.length === 0) return null;

                const tot = sectionTotals.find((t) => t.sectionId === sec.id)!;
                const groupedRows = buildGroupedRows(visibleItems);
                const fillPct = sec.maxPoints > 0 ? Math.min(100, Math.round((tot.teacherCapped / sec.maxPoints) * 100)) : 0;

                return (
                  <React.Fragment key={sec.id}>
                    {/* Section Banner */}
                    <tr className="print-section-row bg-[#e3efec]">
                      <td
                        colSpan={8}
                        className="border border-[#9bb4ae] border-l-[3px] border-l-[#0f6e6a] px-3 py-2"
                      >
                        <div className="flex items-center justify-between gap-4">
                          <span className="font-bold text-[12.5px] text-[#0d3b3e]">
                            {sec.title}
                          </span>
                          <div className="no-print flex items-center gap-2.5 shrink-0">
                            <div className="hidden sm:block w-24 h-1.5 rounded-full bg-white/80 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#0f6e6a] transition-all duration-300"
                                style={{ width: `${fillPct}%` }}
                              />
                            </div>
                            <span className="font-mono text-[11px] font-semibold text-[#0f6e6a] tabular-nums">
                              {tot.teacherCapped.toLocaleString('ru-RU')} / {sec.maxPoints} б.
                            </span>
                          </div>
                        </div>
                      </td>
                    </tr>

                    {/* Data Rows with seamless visual grouping (no rowSpan so print flows smoothly across pages) */}
                    {groupedRows.map(({ item, groupIndex, isGroupStart, isGroupEnd }) => {
                      const sc = scores[item.id];
                      const tVal = sc?.teacherScore;
                      const cVal = sc?.commissionScore;
                      const hasScore = (tVal ?? 0) > 0;
                      const rowBg = hasScore
                        ? 'bg-[#f1f9f6]'
                        : groupIndex % 2 === 1
                          ? 'bg-[#fafcfb]'
                          : 'bg-white';
                      const bottomBorder = isGroupEnd
                        ? 'border-b-[#9eb4af]'
                        : 'border-b-[#dce5e2]';
                      const groupBg = groupIndex % 2 === 1 ? 'bg-[#f6faf9]' : 'bg-white';
                      const itemSig = getItemSignatory(item);
                      const showItemSig = Boolean(profile.showAllItemSignatories) || itemSig.hasConfigured;

                      return (
                        <React.Fragment key={item.id}>
                        <tr
                          className={`${rowBg} hover:bg-[#eaf4f1] transition-colors ${hasScore ? 'print-scored-row' : ''}`}
                        >
                          <td
                            className={`border border-[#cfd9d6] ${bottomBorder} px-1.5 py-2 text-center font-mono text-[11.5px] font-semibold align-top whitespace-nowrap tabular-nums ${
                              hasScore ? 'text-[#0f6e6a]' : 'text-[#3c535a]'
                            }`}
                          >
                            {item.code}
                          </td>

                          <td
                            className={`border-x border-[#cfd9d6] ${
                              isGroupStart ? 'border-t border-t-[#cfd9d6] pt-2' : 'border-t-0 pt-0.5 print-group-cont-top'
                            } ${
                              isGroupEnd || showItemSig
                                ? 'border-b border-b-[#cfd9d6] pb-2'
                                : 'border-b-0 pb-0.5 print-group-cont-bottom'
                            } px-2.5 align-top leading-[1.36] text-[11.5px] text-[#28414a] ${groupBg} print-group-cell`}
                          >
                            {isGroupStart ? (
                              <span>{item.indicatorGroup}</span>
                            ) : (
                              <span className="sr-only">{item.indicatorGroup}</span>
                            )}
                          </td>

                          <td
                            className={`border border-[#cfd9d6] ${bottomBorder} px-2.5 py-2 align-top leading-[1.38] font-medium text-[#13262f]`}
                          >
                            {item.criterionTitle}
                          </td>

                          <td
                            className={`border border-[#cfd9d6] ${bottomBorder} px-2.5 py-2 align-top whitespace-pre-line leading-[1.38] text-[11.5px] text-[#3d5259]`}
                          >
                            {item.conditionText}
                          </td>

                          <td
                            className={`border border-[#cfd9d6] ${bottomBorder} px-2.5 py-2 align-top whitespace-pre-line leading-[1.38] text-[11.5px] text-[#3d5259]`}
                          >
                            {item.indicatorsText}
                          </td>

                          <td
                            className={`border border-[#cfd9d6] ${bottomBorder} px-1.5 py-2 text-center align-top font-mono text-[11px] text-[#455c63] whitespace-pre-line leading-[1.35] tabular-nums`}
                          >
                            {item.limitLabel}
                          </td>

                          <td
                            className={`border border-[#cfd9d6] ${bottomBorder} px-1.5 py-1.5 text-center align-top`}
                          >
                            <div className="no-print flex flex-col items-center">
                              <input
                                type="number"
                                min={0}
                                max={item.maxPoints}
                                step={item.step ?? 0.5}
                                value={tVal === null || tVal === undefined ? '' : tVal}
                                placeholder="—"
                                aria-label={`Учитель ${item.code}`}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  if (raw === '') {
                                    onSetScore(item.id, { teacherScore: null, source: 'none' });
                                    return;
                                  }
                                  const n = Math.max(
                                    0,
                                    Math.min(item.maxPoints, parseFloat(raw.replace(',', '.')) || 0),
                                  );
                                  onSetScore(item.id, { teacherScore: n, source: 'manual' });
                                }}
                                className={`w-14 rounded-md border px-1.5 py-1 text-center font-mono text-[12px] tabular-nums transition-colors focus:border-[#0f6e6a] focus:bg-white focus:outline-none ${
                                  hasScore
                                    ? 'border-[#8bc2b8] bg-white font-semibold text-[#0f6e6a]'
                                    : 'border-transparent bg-transparent text-[#6f8389] hover:border-[#cfd9d6] hover:bg-white'
                                }`}
                              />
                              {sc?.source === 'suggested' && (
                                <span className="mt-0.5 text-[9.5px] font-medium text-[#0f6e6a]">
                                  прогр.
                                </span>
                              )}
                              {sc?.source === 'manual' && hasScore && (
                                <span className="mt-0.5 text-[9.5px] text-[#5a6f76]">вручную</span>
                              )}
                            </div>
                            <span
                              className={`print-only font-mono tabular-nums ${
                                hasScore ? 'font-bold text-[#0f6e6a]' : 'text-[#64748b]'
                              }`}
                            >
                              {tVal !== null && tVal !== undefined && tVal > 0
                                ? tVal.toLocaleString('ru-RU')
                                : tVal === 0
                                  ? '0'
                                  : ''}
                            </span>
                          </td>

                          <td
                            className={`border border-[#cfd9d6] ${bottomBorder} px-1.5 py-1.5 text-center align-top`}
                          >
                            <div className="no-print">
                              <input
                                type="number"
                                min={0}
                                max={item.maxPoints}
                                step={item.step ?? 0.5}
                                value={cVal === null || cVal === undefined ? '' : cVal}
                                placeholder="—"
                                aria-label={`Комиссия ${item.code}`}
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
                                className={`w-14 rounded-md border px-1.5 py-1 text-center font-mono text-[12px] tabular-nums transition-colors focus:border-[#0f6e6a] focus:bg-white focus:outline-none ${
                                  cVal !== null && cVal !== undefined && cVal > 0
                                    ? 'border-[#b9c7c3] bg-white font-semibold text-[#13262f]'
                                    : 'border-transparent bg-transparent text-[#6f8389] hover:border-[#cfd9d6] hover:bg-white'
                                }`}
                              />
                            </div>
                            <span className="print-only font-mono tabular-nums">
                              {cVal !== null && cVal !== undefined ? cVal.toLocaleString('ru-RU') : ''}
                            </span>
                          </td>
                        </tr>

                        {showItemSig && (
                          <tr className="print-item-signoff-row bg-[#fcfdfd]">
                            <td
                              colSpan={8}
                              className={`border border-[#cfd9d6] ${
                                isGroupEnd ? 'border-b-[#9eb4af]' : 'border-b-[#d2ddda]'
                              } px-3 py-1.5 text-[10.5px] text-[#3d5259]`}
                            >
                              <div className="flex flex-wrap items-end justify-between gap-x-5 gap-y-1">
                                <div className="flex flex-wrap items-baseline gap-x-1.5">
                                  <span className="font-mono font-semibold text-[#0f6e6a]">
                                    ↳ п. {item.code}:
                                  </span>
                                  <span>
                                    {itemSig.role || 'Подтверждающий сотрудник / учитель'}
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-end gap-x-4 gap-y-1 shrink-0">
                                  <span className="inline-flex items-end gap-1">
                                    <span className="text-[9.5px] text-[#6a7f86]">ФИО:</span>
                                    <span className="inline-block min-w-[130px] border-b border-[#90a5a0] px-1 font-medium text-[#13262f]">
                                      {itemSig.name || '\u00A0'}
                                    </span>
                                  </span>
                                  <span className="inline-flex items-end gap-1">
                                    <span className="text-[9.5px] text-[#6a7f86]">Подпись:</span>
                                    <span className="inline-block w-[88px] border-b border-[#90a5a0]">
                                      {'\u00A0'}
                                    </span>
                                  </span>
                                  <span className="inline-flex items-end gap-1">
                                    <span className="text-[9.5px] text-[#6a7f86]">Дата:</span>
                                    <span className="inline-block w-[78px] border-b border-[#90a5a0] text-center text-[9.5px] text-[#6a7f86]">
                                      «___» ______
                                    </span>
                                  </span>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                        </React.Fragment>
                      );
                    })}

                    {/* Section Subtotal */}
                    <tr className="print-total-row bg-[#eff4f3] font-semibold">
                      <td
                        colSpan={5}
                        className="border border-[#9bb4ae] px-3 py-2 text-right text-[11.5px] text-[#28414a]"
                      >
                        Итого по разделу {sec.id} ({sec.shortTitle}):
                      </td>
                      <td className="border border-[#9bb4ae] px-2 py-2 text-center font-mono text-[12px] tabular-nums text-[#28414a]">
                        {sec.maxPoints}
                      </td>
                      <td className="border border-[#9bb4ae] px-2 py-2 text-center font-mono text-[12.5px] tabular-nums text-[#0f6e6a]">
                        {tot.teacherCapped.toLocaleString('ru-RU')}
                        {tot.teacherRaw > sec.maxPoints && (
                          <span className="no-print block text-[9.5px] text-[#b45309] font-normal">
                            сумма {tot.teacherRaw.toLocaleString('ru-RU')}
                          </span>
                        )}
                      </td>
                      <td className="border border-[#9bb4ae] px-2 py-2 text-center font-mono text-[12.5px] tabular-nums text-[#13262f]">
                        {tot.hasCommission
                          ? tot.commissionCapped.toLocaleString('ru-RU')
                          : ''}
                      </td>
                    </tr>

                    {/* Per-section confirming employee signature row */}
                    {(() => {
                      const sig = getSignatory(sec);
                      return (
                        <tr className="print-signoff-row bg-[#fafcfb]">
                          <td
                            colSpan={8}
                            className="border border-[#b9c7c3] border-b-[#9bb4ae] px-3 py-2 text-[11px] text-[#28414a]"
                          >
                            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1.5">
                              <div className="flex flex-wrap items-baseline gap-x-1.5 min-w-0">
                                <span className="font-semibold text-[#13262f]">
                                  Подтверждение раздела {sec.id}:
                                </span>
                                <span className="text-[#455c63]">
                                  {sig.role || 'Ответственный сотрудник'}
                                </span>
                              </div>

                              <div className="flex flex-wrap items-end gap-x-5 gap-y-1 shrink-0">
                                <div className="flex items-end gap-1.5">
                                  <span className="text-[10px] text-[#6a7f86]">ФИО:</span>
                                  <span className="inline-block min-w-[140px] border-b border-[#7b928d] text-[11px] font-medium text-[#13262f] px-1">
                                    {sig.name || '\u00A0'}
                                  </span>
                                </div>
                                <div className="flex items-end gap-1.5">
                                  <span className="text-[10px] text-[#6a7f86]">Подпись:</span>
                                  <span className="inline-block w-[100px] border-b border-[#7b928d]">
                                    {'\u00A0'}
                                  </span>
                                </div>
                                <div className="flex items-end gap-1.5">
                                  <span className="text-[10px] text-[#6a7f86]">Дата:</span>
                                  <span className="inline-block w-[86px] border-b border-[#7b928d] text-center text-[10px] text-[#6a7f86]">
                                    «___» ______ 2026
                                  </span>
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })()}
                  </React.Fragment>
                );
              })}

              {/* Empty state when filtered */}
              {onlyFilled && totalFilledCount === 0 && (
                <tr>
                  <td
                    colSpan={8}
                    className="border border-[#cfd9d6] px-4 py-10 text-center text-sm text-[#5a6f76]"
                  >
                    Пока нет критериев с проставленными баллами. Переключитесь на «Все» или заполните баллы во вкладке «Критерии».
                  </td>
                </tr>
              )}

              {/* Grand Total */}
              <tr className="print-grand-row bg-[#e3efda] font-bold">
                <td
                  colSpan={5}
                  className="border border-[#7b9a84] border-t-2 border-t-[#0f6e6a] px-3 py-3 text-right text-[13px] text-[#13262f]"
                >
                  ИТОГО ПО ВСЕМ РАЗДЕЛАМ (максимум {totalMaxPoints} баллов):
                </td>
                <td className="border border-[#7b9a84] border-t-2 border-t-[#0f6e6a] px-2 py-3 text-center font-mono text-[13px] tabular-nums text-[#13262f]">
                  {totalMaxPoints}
                </td>
                <td className="border border-[#7b9a84] border-t-2 border-t-[#0f6e6a] px-2 py-3 text-center font-mono text-[14px] tabular-nums text-[#0f6e6a]">
                  {grandTeacher.toLocaleString('ru-RU')}
                </td>
                <td className="border border-[#7b9a84] border-t-2 border-t-[#0f6e6a] px-2 py-3 text-center font-mono text-[14px] tabular-nums text-[#13262f]">
                  {anyCommission ? grandCommission.toLocaleString('ru-RU') : ''}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Structured Signature Block */}
        <div className="print-signatures px-6 pb-6 pt-2">
          <p className="text-[11px] italic text-[#5a6f76] mb-3">
            Максимальное количество баллов по всем направлениям — {totalMaxPoints} баллов.
          </p>

          <div className="print-signatures-grid grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-lg border border-[#dce6e3] bg-[#fafcfb] p-4 text-xs text-[#13262f]">
            <div className="space-y-2">
              <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#5a6f76]">
                Педагогический работник
              </div>
              <div className="font-medium truncate">
                {profile.fullName || '___________________________'}
              </div>
              <div className="flex items-end justify-between gap-2 pt-2">
                <div className="flex-1 border-b border-[#7b928d] pb-0.5 text-[10px] text-[#6a7f86]">
                  подпись
                </div>
                <div className="shrink-0 rounded border border-[#b9c7c3] bg-white px-2.5 py-1 font-mono font-bold text-[#0f6e6a] tabular-nums">
                  {grandTeacher.toLocaleString('ru-RU')} б.
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#5a6f76]">
                Председатель / комиссия
              </div>
              <div className="text-[#6a7f86]">___________________________</div>
              <div className="flex items-end justify-between gap-2 pt-2">
                <div className="flex-1 border-b border-[#7b928d] pb-0.5 text-[10px] text-[#6a7f86]">
                  подпись
                </div>
                <div className="shrink-0 rounded border border-[#b9c7c3] bg-white px-2.5 py-1 font-mono font-bold text-[#13262f] tabular-nums">
                  {anyCommission ? `${grandCommission.toLocaleString('ru-RU')} б.` : '_____ б.'}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#5a6f76]">
                Ознакомлен с решением
              </div>
              <div className="text-[#3d5259]">
                Дата: <span className="font-medium">{profile.commissionDate || '«___» ________ 2026 г.'}</span>
              </div>
              <div className="pt-2">
                <div className="border-b border-[#7b928d] pb-0.5 text-[10px] text-[#6a7f86]">
                  подпись учителя
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
