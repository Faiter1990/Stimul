import React, { useEffect, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import type { CriteriaSection } from '../types';

interface EditSectionModalProps {
  section: CriteriaSection | null;
  isModified: boolean;
  onClose: () => void;
  onSave: (sectionId: number, patch: Partial<CriteriaSection>) => void;
  onRestoreDefault: (sectionId: number) => void;
}

export const EditSectionModal: React.FC<EditSectionModalProps> = ({
  section,
  isModified,
  onClose,
  onSave,
  onRestoreDefault,
}) => {
  const [title, setTitle] = useState('');
  const [shortTitle, setShortTitle] = useState('');
  const [maxPoints, setMaxPoints] = useState(10);
  const [summary, setSummary] = useState('');
  const [defaultResponsibleRole, setDefaultResponsibleRole] = useState('');

  useEffect(() => {
    if (!section) return;
    setTitle(section.title);
    setShortTitle(section.shortTitle);
    setMaxPoints(section.maxPoints);
    setSummary(section.summary);
    setDefaultResponsibleRole(section.defaultResponsibleRole ?? '');
  }, [section]);

  if (!section) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const safeMax = Math.max(1, Number(maxPoints) || section.maxPoints);
    onSave(section.id, {
      title: title.trim() || section.title,
      shortTitle: shortTitle.trim() || section.shortTitle,
      maxPoints: safeMax,
      summary: summary.trim(),
      defaultResponsibleRole: defaultResponsibleRole.trim(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label={`Редактирование раздела ${section.id}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="animate-sheet-up w-full sm:max-w-lg max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-xl border border-[#d8e2df] bg-white overflow-hidden shadow-xl"
      >
        <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
          <span className="w-10 h-1.5 rounded-full bg-[#cbd5d2]" />
        </div>
        <div className="flex items-start justify-between gap-4 border-b border-[#e7eeec] px-5 pt-2 sm:pt-4 pb-3.5 shrink-0">
          <div>
            <h3 className="text-base font-semibold text-[#13262f]">
              Настройки раздела {section.id}
            </h3>
            <p className="mt-0.5 text-xs text-[#5a6f76]">
              Изменения отразятся в списке критериев, итоговой таблице, печати и Excel.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#5a6f76] hover:bg-[#f4f7f6] hover:text-[#13262f] cursor-pointer"
            aria-label="Закрыть"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3.5 text-xs overflow-y-auto">
          <label className="block">
            <span className="font-medium text-[#374a52]">Полное название раздела</span>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#d8e2df] px-3 py-2 text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
            />
          </label>

          <div className="grid sm:grid-cols-[1fr_140px] gap-3">
            <label className="block">
              <span className="font-medium text-[#374a52]">Краткое название</span>
              <input
                type="text"
                required
                value={shortTitle}
                onChange={(e) => setShortTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d8e2df] px-3 py-2 text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="font-medium text-[#374a52]">Макс. баллов</span>
              <input
                type="number"
                min={1}
                max={100}
                step={1}
                required
                value={maxPoints}
                onChange={(e) => setMaxPoints(Number(e.target.value) || 1)}
                className="mt-1 w-full rounded-lg border border-[#d8e2df] px-3 py-2 font-mono text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
              />
            </label>
          </div>

          <label className="block">
            <span className="font-medium text-[#374a52]">Краткое описание</span>
            <textarea
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#d8e2df] px-3 py-2 text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="font-medium text-[#374a52]">
              Должность ответственного сотрудника (по умолчанию)
            </span>
            <input
              type="text"
              value={defaultResponsibleRole}
              onChange={(e) => setDefaultResponsibleRole(e.target.value)}
              placeholder="Заместитель директора по УВР"
              className="mt-1 w-full rounded-lg border border-[#d8e2df] px-3 py-2 text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e7eeec] bg-[#f8fbfa] px-5 py-3.5 pb-safe shrink-0">
          <div>
            {isModified && (
              <button
                type="button"
                onClick={() => {
                  onRestoreDefault(section.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#d8e2df] bg-white px-3 py-2 text-xs font-medium text-[#5a6f76] hover:text-[#b45309] hover:border-[#e6cf96] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Стандартный раздел</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#d8e2df] bg-white px-4 py-2 text-xs font-medium text-[#5a6f76] hover:text-[#13262f] cursor-pointer"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0f6e6a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0b5855] cursor-pointer"
            >
              Сохранить
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
