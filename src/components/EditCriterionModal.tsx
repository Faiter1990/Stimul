import React, { useEffect, useState } from 'react';
import { Plus, RotateCcw, Trash2, X } from 'lucide-react';
import type { CriteriaSection, CriterionRow, ScoringOption } from '../types';

interface EditCriterionModalProps {
  criterion: CriterionRow | null;
  sections: CriteriaSection[];
  isBuiltIn: boolean;
  isModified: boolean;
  onClose: () => void;
  onSave: (updated: CriterionRow) => void;
  onRestoreDefault?: (criterionId: string) => void;
}

type ModalTab = 'main' | 'scoring' | 'docs' | 'sample';

export const EditCriterionModal: React.FC<EditCriterionModalProps> = ({
  criterion,
  sections,
  isBuiltIn,
  isModified,
  onClose,
  onSave,
  onRestoreDefault,
}) => {
  const [tab, setTab] = useState<ModalTab>('main');
  const [code, setCode] = useState('');
  const [sectionId, setSectionId] = useState<number>(1);
  const [indicatorGroup, setIndicatorGroup] = useState('');
  const [criterionTitle, setCriterionTitle] = useState('');
  const [conditionText, setConditionText] = useState('');
  const [indicatorsText, setIndicatorsText] = useState('');
  const [limitLabel, setLimitLabel] = useState('');
  const [maxPoints, setMaxPoints] = useState<number>(5);
  const [step, setStep] = useState<number>(0.5);
  const [explanation, setExplanation] = useState('');
  const [tips, setTips] = useState('');
  const [acceptedDocsText, setAcceptedDocsText] = useState('');
  const [keywordsText, setKeywordsText] = useState('');
  const [scoringOptions, setScoringOptions] = useState<ScoringOption[]>([]);
  const [sampleTitle, setSampleTitle] = useState('');
  const [sampleIssuer, setSampleIssuer] = useState('');
  const [sampleBody, setSampleBody] = useState('');
  const [sampleSignatory, setSampleSignatory] = useState('');
  const [sampleSealNote, setSampleSealNote] = useState('');
  const [responsibleRole, setResponsibleRole] = useState('');
  const [responsibleName, setResponsibleName] = useState('');

  useEffect(() => {
    if (!criterion) return;
    setTab('main');
    setCode(criterion.code);
    setSectionId(criterion.sectionId);
    setIndicatorGroup(criterion.indicatorGroup);
    setCriterionTitle(criterion.criterionTitle);
    setConditionText(criterion.conditionText);
    setIndicatorsText(criterion.indicatorsText);
    setLimitLabel(criterion.limitLabel);
    setMaxPoints(criterion.maxPoints);
    setStep(criterion.step ?? 0.5);
    setExplanation(criterion.explanation);
    setTips(criterion.tips);
    setAcceptedDocsText(criterion.acceptedDocs.join('\n'));
    setKeywordsText(criterion.keywords.join(', '));
    setScoringOptions(criterion.scoringOptions.map((o) => ({ ...o })));
    setSampleTitle(criterion.sample.title);
    setSampleIssuer(criterion.sample.issuer);
    setSampleBody(criterion.sample.body);
    setSampleSignatory(criterion.sample.signatoryRole);
    setSampleSealNote(criterion.sample.sealNote);
    setResponsibleRole(criterion.responsibleRole ?? '');
    setResponsibleName(criterion.responsibleName ?? '');
  }, [criterion]);

  if (!criterion) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const safeMax = Math.max(0.5, Number(maxPoints) || 1);
    const docs = acceptedDocsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const keywords = keywordsText
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const cleanOptions = scoringOptions
      .map((o) => ({
        label: o.label.trim(),
        points: Math.max(0, Math.min(safeMax, Number(o.points) || 0)),
        ...(o.hint?.trim() ? { hint: o.hint.trim() } : {}),
      }))
      .filter((o) => o.label.length > 0);

    const updated: CriterionRow = {
      ...criterion,
      code: code.trim() || criterion.code,
      sectionId,
      indicatorGroup: indicatorGroup.trim() || 'Показатель',
      criterionTitle: criterionTitle.trim() || criterion.criterionTitle,
      conditionText: conditionText.trim(),
      indicatorsText: indicatorsText.trim(),
      limitLabel: limitLabel.trim() || String(safeMax),
      maxPoints: safeMax,
      step: step === 1 ? 1 : 0.5,
      explanation: explanation.trim(),
      tips: tips.trim(),
      acceptedDocs: docs.length > 0 ? docs : ['Подтверждающая справка / приказ'],
      keywords,
      scoringOptions: cleanOptions,
      sample: {
        ...criterion.sample,
        title: sampleTitle.trim() || criterion.sample.title,
        issuer: sampleIssuer.trim() || criterion.sample.issuer,
        body: sampleBody.trim() || criterion.sample.body,
        signatoryRole: sampleSignatory.trim() || criterion.sample.signatoryRole,
        sealNote: sampleSealNote.trim() || criterion.sample.sealNote,
      },
      responsibleRole: responsibleRole.trim() || undefined,
      responsibleName: responsibleName.trim() || undefined,
    };
    onSave(updated);
  };

  const tabs: Array<{ id: ModalTab; label: string }> = [
    { id: 'main', label: 'Основное' },
    { id: 'scoring', label: 'Баллы и условия' },
    { id: 'docs', label: 'Документы и подсказка' },
    { id: 'sample', label: 'Образец' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label={`Редактирование критерия ${criterion.code}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="animate-sheet-up w-full sm:max-w-2xl max-h-[92vh] sm:max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-xl border border-[#d8e2df] bg-white overflow-hidden shadow-xl"
      >
        <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
          <span className="w-10 h-1.5 rounded-full bg-[#cbd5d2]" />
        </div>
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#e7eeec] px-5 pt-2 sm:pt-4 pb-3.5 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold text-[#0f6e6a]">
                {criterion.code}
              </span>
              <span className="text-xs text-[#5a6f76]">
                {isBuiltIn
                  ? isModified
                    ? 'Стандартный критерий (изменён)'
                    : 'Стандартный критерий'
                  : 'Пользовательский критерий'}
              </span>
            </div>
            <h3 className="mt-0.5 text-base font-semibold text-[#13262f]">
              Редактирование критерия
            </h3>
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

        {/* Sub-tabs */}
        <div className="flex items-center gap-1 border-b border-[#e7eeec] bg-[#f8fbfa] px-5 py-2 overflow-x-auto shrink-0">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === t.id
                  ? 'bg-white text-[#0f6e6a] shadow-xs border border-[#d8e2df]'
                  : 'text-[#5a6f76] hover:text-[#13262f]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {tab === 'main' && (
            <>
              <div className="grid sm:grid-cols-[120px_1fr] gap-3">
                <label className="block">
                  <span className="font-medium text-[#374a52]">Код (№ пп)</span>
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="1.1.1"
                    className="mt-1 w-full rounded-lg border border-[#d8e2df] px-3 py-2 font-mono text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-[#374a52]">Раздел</span>
                  <select
                    value={sectionId}
                    onChange={(e) => setSectionId(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-[#d8e2df] bg-white px-3 py-2 text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
                  >
                    {sections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.id}. {s.shortTitle} (макс. {s.maxPoints})
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="font-medium text-[#374a52]">Наименование показателя (группа)</span>
                <input
                  type="text"
                  required
                  value={indicatorGroup}
                  onChange={(e) => setIndicatorGroup(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d8e2df] px-3 py-2 text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
                />
                <span className="mt-1 block text-[11px] text-[#6a7f86]">
                  Подряд идущие строки с одинаковым показателем объединяются в таблице автоматически.
                </span>
              </label>

              <label className="block">
                <span className="font-medium text-[#374a52]">Наименование критерия</span>
                <textarea
                  rows={2}
                  required
                  value={criterionTitle}
                  onChange={(e) => setCriterionTitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d8e2df] px-3 py-2 text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="font-medium text-[#374a52]">Условия получения выплаты</span>
                <textarea
                  rows={3}
                  value={conditionText}
                  onChange={(e) => setConditionText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d8e2df] px-3 py-2 text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
                />
              </label>

              <div className="pt-2 border-t border-[#eef2f1] space-y-2">
                <p className="font-semibold text-[#13262f]">
                  Подтверждающий сотрудник / учитель для этого подпункта (необязательно)
                </p>
                <div className="grid sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="font-medium text-[#374a52]">Должность / роль</span>
                    <input
                      type="text"
                      value={responsibleRole}
                      onChange={(e) => setResponsibleRole(e.target.value)}
                      placeholder="Напр.: Социальный педагог, Учитель ФК"
                      className="mt-1 w-full rounded-lg border border-[#d8e2df] px-3 py-2 text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="font-medium text-[#374a52]">ФИО сотрудника</span>
                    <input
                      type="text"
                      value={responsibleName}
                      onChange={(e) => setResponsibleName(e.target.value)}
                      placeholder="Можно оставить пустым"
                      className="mt-1 w-full rounded-lg border border-[#d8e2df] px-3 py-2 text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
                    />
                  </label>
                </div>
                <span className="block text-[11px] text-[#6a7f86]">
                  Если указать должность или ФИО, под этим подпунктом появится отдельная строка для подписи при печати и в Excel.
                </span>
              </div>
            </>
          )}

          {tab === 'scoring' && (
            <>
              <div className="grid grid-cols-3 gap-3">
                <label className="block">
                  <span className="font-medium text-[#374a52]">Макс. балл</span>
                  <input
                    type="number"
                    min={0.5}
                    max={100}
                    step={0.5}
                    required
                    value={maxPoints}
                    onChange={(e) => setMaxPoints(Number(e.target.value) || 0)}
                    className="mt-1 w-full rounded-lg border border-[#d8e2df] px-3 py-2 font-mono text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-[#374a52]">Подпись в колонке «Макс.»</span>
                  <input
                    type="text"
                    value={limitLabel}
                    onChange={(e) => setLimitLabel(e.target.value)}
                    placeholder="3 / 2 / 1"
                    className="mt-1 w-full rounded-lg border border-[#d8e2df] px-3 py-2 font-mono text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-[#374a52]">Шаг ввода баллов</span>
                  <select
                    value={step}
                    onChange={(e) => setStep(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-[#d8e2df] bg-white px-3 py-2 text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
                  >
                    <option value={1}>Целые (1)</option>
                    <option value={0.5}>Половинные (0,5)</option>
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="font-medium text-[#374a52]">Индикаторы показателя (текст для таблицы)</span>
                <textarea
                  rows={4}
                  value={indicatorsText}
                  onChange={(e) => setIndicatorsText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d8e2df] px-3 py-2 text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
                />
              </label>

              <div className="space-y-2 pt-2 border-t border-[#eef2f1]">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#13262f]">
                    Кнопки быстрого выбора баллов
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setScoringOptions((prev) => [...prev, { label: '', points: 0 }])
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-[#d8e2df] px-2.5 py-1 text-xs font-medium text-[#0f6e6a] hover:border-[#0f6e6a] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Добавить вариант</span>
                  </button>
                </div>

                {scoringOptions.length === 0 && (
                  <p className="text-[11px] text-[#6a7f86]">
                    Варианты быстрого выбора не заданы — учитель вводит баллы вручную.
                  </p>
                )}

                <div className="space-y-1.5">
                  {scoringOptions.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={opt.label}
                        onChange={(e) =>
                          setScoringOptions((prev) =>
                            prev.map((o, i) => (i === idx ? { ...o, label: e.target.value } : o)),
                          )
                        }
                        placeholder="Например: Да, подтверждено"
                        className="flex-1 rounded-md border border-[#d8e2df] px-2.5 py-1.5 text-xs text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
                      />
                      <input
                        type="number"
                        min={0}
                        max={maxPoints}
                        step={0.5}
                        value={opt.points}
                        onChange={(e) =>
                          setScoringOptions((prev) =>
                            prev.map((o, i) =>
                              i === idx ? { ...o, points: Number(e.target.value) || 0 } : o,
                            ),
                          )
                        }
                        className="w-20 rounded-md border border-[#d8e2df] px-2 py-1.5 text-center font-mono text-xs text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setScoringOptions((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1.5 rounded-md text-[#5a6f76] hover:text-[#b91c1c] hover:bg-[#fef2f2] cursor-pointer"
                        aria-label="Удалить вариант"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'docs' && (
            <>
              <label className="block">
                <span className="font-medium text-[#374a52]">
                  Какие документы нужны (по одному пункту на строку)
                </span>
                <textarea
                  rows={4}
                  value={acceptedDocsText}
                  onChange={(e) => setAcceptedDocsText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d8e2df] px-3 py-2 text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="font-medium text-[#374a52]">Объяснение простыми словами</span>
                <textarea
                  rows={3}
                  value={explanation}
                  onChange={(e) => setExplanation(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d8e2df] px-3 py-2 text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="font-medium text-[#374a52]">На что обратить внимание (совет)</span>
                <textarea
                  rows={2}
                  value={tips}
                  onChange={(e) => setTips(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d8e2df] px-3 py-2 text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="font-medium text-[#374a52]">
                  Ключевые слова для локального подбора (через запятую)
                </span>
                <input
                  type="text"
                  value={keywordsText}
                  onChange={(e) => setKeywordsText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d8e2df] px-3 py-2 text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
                />
              </label>
            </>
          )}

          {tab === 'sample' && (
            <>
              <label className="block">
                <span className="font-medium text-[#374a52]">Заголовок образца</span>
                <input
                  type="text"
                  value={sampleTitle}
                  onChange={(e) => setSampleTitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d8e2df] px-3 py-2 text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="font-medium text-[#374a52]">От кого / организация</span>
                <input
                  type="text"
                  value={sampleIssuer}
                  onChange={(e) => setSampleIssuer(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d8e2df] px-3 py-2 text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="font-medium text-[#374a52]">Текст образца</span>
                <textarea
                  rows={6}
                  value={sampleBody}
                  onChange={(e) => setSampleBody(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d8e2df] px-3 py-2 text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none font-normal"
                />
              </label>
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-medium text-[#374a52]">Подпись</span>
                  <input
                    type="text"
                    value={sampleSignatory}
                    onChange={(e) => setSampleSignatory(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#d8e2df] px-3 py-2 text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-[#374a52]">Примечание о печати</span>
                  <input
                    type="text"
                    value={sampleSealNote}
                    onChange={(e) => setSampleSealNote(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#d8e2df] px-3 py-2 text-sm text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
                  />
                </label>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e7eeec] bg-[#f8fbfa] px-5 py-3.5 pb-safe shrink-0">
          <div>
            {isBuiltIn && isModified && onRestoreDefault && (
              <button
                type="button"
                onClick={() => {
                  onRestoreDefault(criterion.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#d8e2df] bg-white px-3 py-2 text-xs font-medium text-[#5a6f76] hover:text-[#b45309] hover:border-[#e6cf96] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Восстановить стандартный</span>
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
              Сохранить изменения
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
