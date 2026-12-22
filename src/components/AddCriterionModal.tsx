import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { CriteriaSection, CriterionRow } from '../types';

interface AddCriterionModalProps {
  open: boolean;
  sections: CriteriaSection[];
  onClose: () => void;
  onAdd: (criterion: CriterionRow) => void;
}

export const AddCriterionModal: React.FC<AddCriterionModalProps> = ({
  open,
  sections,
  onClose,
  onAdd,
}) => {
  const [sectionId, setSectionId] = useState(sections[0]?.id ?? 1);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [conditionText, setConditionText] = useState('');
  const [maxPoints, setMaxPoints] = useState('2');
  const [docHint, setDocHint] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    const max = Math.max(0.5, Math.min(30, parseFloat(maxPoints.replace(',', '.')) || 2));
    const newRow: CriterionRow = {
      id: `custom_${Date.now()}`,
      sourceRow: 900 + Math.floor(Math.random() * 100),
      sectionId,
      code: code.trim() || `${sectionId}.+`,
      indicatorGroup: 'Дополнительный показатель',
      criterionTitle: trimmed,
      conditionText: conditionText.trim() || 'Условия определяются локальным актом школы.',
      indicatorsText: `Да — ${max}\nНет — 0`,
      limitLabel: String(max),
      maxPoints: max,
      step: 0.5,
      acceptedDocs: [docHint.trim() || 'Подтверждающая справка, приказ или протокол'],
      explanation: 'Пользовательский критерий, добавленный для учёта в локальной таблице школы.',
      tips: 'При необходимости уточните формулировку и лимит баллов по положению вашей школы.',
      keywords: trimmed.toLowerCase().split(/\s+/).filter((w) => w.length > 3),
      scoringOptions: [
        { label: 'Выполнено', points: max },
        { label: 'Не выполнено', points: 0 },
      ],
      sample: {
        title: 'СПРАВКА (подтверждение дополнительного показателя)',
        issuer: '[Наименование образовательной организации]',
        numberLine: '№ ___ от «___» ________ 2026 г.',
        body: `Подтверждается выполнение учителем [ФИО учителя] показателя «${trimmed}».\n\n[Укажите конкретный результат, дату и основание]`,
        signatoryRole: 'Заместитель директора / ____________ / [ФИО]',
        sealNote: 'М.П. (печать ОО)',
        checklist: ['Указано ФИО педагога и период', 'Подпись руководителя и печать'],
      },
      isCustom: true,
    };
    onAdd(newRow);
    setCode('');
    setTitle('');
    setConditionText('');
    setDocHint('');
    setMaxPoints('2');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Добавить свой критерий"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="animate-sheet-up w-full sm:max-w-lg max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-xl border border-[#d8e2df] bg-white overflow-hidden"
      >
        <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
          <span className="w-10 h-1.5 rounded-full bg-[#cbd5d2]" />
        </div>
        <div className="flex items-center justify-between border-b border-[#e7eeec] px-5 pt-2 sm:pt-4 pb-3.5 shrink-0">
          <h3 className="text-base font-semibold text-[#13262f]">Новый критерий</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#5a6f76] hover:bg-[#f4f7f6] hover:text-[#13262f] cursor-pointer"
            aria-label="Закрыть"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3.5 text-sm overflow-y-auto">
          <div className="grid grid-cols-3 gap-3">
            <label className="col-span-2 block text-xs">
              <span className="font-medium text-[#5a6f76]">Раздел таблицы</span>
              <select
                value={sectionId}
                onChange={(e) => setSectionId(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[#d8e2df] bg-white px-3 py-2 text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
              >
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id}. {s.shortTitle}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs">
              <span className="font-medium text-[#5a6f76]">Макс. балл</span>
              <input
                type="number"
                min={0.5}
                max={30}
                step={0.5}
                value={maxPoints}
                onChange={(e) => setMaxPoints(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d8e2df] px-3 py-2 font-mono text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <label className="block text-xs">
              <span className="font-medium text-[#5a6f76]">Код (напр. 3.5)</span>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder={`${sectionId}.+`}
                className="mt-1 w-full rounded-lg border border-[#d8e2df] px-3 py-2 font-mono text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
              />
            </label>
            <label className="col-span-2 block text-xs">
              <span className="font-medium text-[#5a6f76]">Название критерия *</span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Наставничество молодого педагога"
                className="mt-1 w-full rounded-lg border border-[#d8e2df] px-3 py-2 text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
              />
            </label>
          </div>

          <label className="block text-xs">
            <span className="font-medium text-[#5a6f76]">Условия получения баллов</span>
            <textarea
              rows={2}
              value={conditionText}
              onChange={(e) => setConditionText(e.target.value)}
              placeholder="Опишите условие начисления баллов согласно положению школы"
              className="mt-1 w-full rounded-lg border border-[#d8e2df] px-3 py-2 text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
            />
          </label>

          <label className="block text-xs">
            <span className="font-medium text-[#5a6f76]">Какой документ подтверждает</span>
            <input
              type="text"
              value={docHint}
              onChange={(e) => setDocHint(e.target.value)}
              placeholder="Приказ о закреплении наставника, справка завуча"
              className="mt-1 w-full rounded-lg border border-[#d8e2df] px-3 py-2 text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
            />
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#e7eeec] bg-[#f9fbfa] px-5 py-3.5 pb-safe shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#d8e2df] bg-white px-4 py-2 text-xs font-medium text-[#5a6f76] hover:text-[#13262f] cursor-pointer"
          >
            Отмена
          </button>
          <button
            type="submit"
            className="rounded-lg bg-[#0f6e6a] px-4 py-2 text-xs font-medium text-white hover:bg-[#0b5855] cursor-pointer"
          >
            Добавить критерий
          </button>
        </div>
      </form>
    </div>
  );
};
