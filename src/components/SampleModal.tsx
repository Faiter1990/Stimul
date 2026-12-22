import React, { useState } from 'react';
import { Check, Copy, Download, FileText, X } from 'lucide-react';
import type { CriterionRow, TeacherProfile } from '../types';
import { exportSampleDoc } from '../utils/exportUtils';

interface SampleModalProps {
  criterion: CriterionRow | null;
  profile: TeacherProfile;
  onClose: () => void;
}

export const SampleModal: React.FC<SampleModalProps> = ({ criterion, profile, onClose }) => {
  const [copied, setCopied] = useState(false);

  if (!criterion) return null;

  const fill = (text: string) =>
    text
      .replaceAll('[ФИО учителя]', profile.fullName || '[ФИО учителя]')
      .replaceAll(
        '[Наименование образовательной организации]',
        profile.schoolName || '[Наименование образовательной организации]',
      )
      .replaceAll('[предмет]', profile.subjects || '[предмет]');

  const sample = criterion.sample;
  const fullPlainText = [
    fill(sample.issuer),
    sample.recipient ? fill(sample.recipient) : '',
    '',
    sample.title,
    sample.numberLine ? fill(sample.numberLine) : '',
    '',
    fill(sample.body),
    '',
    fill(sample.signatoryRole),
    sample.sealNote,
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullPlainText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label={`Образец документа для критерия ${criterion.code}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-sheet-up w-full sm:max-w-3xl max-h-[92vh] sm:max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-xl border border-[#d8e2df] bg-white overflow-hidden">
        <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
          <span className="w-10 h-1.5 rounded-full bg-[#cbd5d2]" />
        </div>
        <div className="flex items-start justify-between gap-4 border-b border-[#e7eeec] px-5 sm:px-6 pt-2 sm:pt-4 pb-3.5 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-[#5a6f76]">
              <span className="font-mono font-semibold text-[#0f6e6a]">Критерий {criterion.code}</span>
              <span aria-hidden="true">·</span>
              <span>Образец подтверждающего документа</span>
            </div>
            <h3 className="mt-1 text-base font-semibold text-[#13262f] leading-snug">
              {criterion.criterionTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#5a6f76] hover:bg-[#f4f7f6] hover:text-[#13262f] cursor-pointer shrink-0"
            aria-label="Закрыть"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-6 space-y-5">
          {/* Paper preview */}
          <div className="rounded-lg border border-[#cfd9d6] bg-[#fcfdfd] p-6 sm:p-8 font-serif text-[#111827]">
            <p className="text-center font-bold text-sm">{fill(sample.issuer)}</p>
            {sample.recipient && (
              <p className="mt-3 text-right text-xs">{fill(sample.recipient)}</p>
            )}
            <h4 className="mt-5 text-center font-bold text-base tracking-tight">
              {sample.title}
            </h4>
            {sample.numberLine && (
              <p className="mt-1 text-center text-xs text-[#4b5563]">{fill(sample.numberLine)}</p>
            )}
            <div className="mt-6 text-sm leading-relaxed whitespace-pre-line">
              {fill(sample.body)}
            </div>
            <div className="mt-8 pt-4 border-t border-dashed border-[#cbd5e1] text-sm">
              <p>{fill(sample.signatoryRole)}</p>
              <p className="mt-1 text-xs text-[#4b5563]">{sample.sealNote}</p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 text-xs">
            <div className="border-t border-[#e7eeec] pt-3">
              <p className="font-semibold text-[#13262f] mb-1.5">Какие документы принимаются</p>
              <ul className="space-y-1 text-[#5a6f76] list-disc list-inside">
                {criterion.acceptedDocs.map((d, idx) => (
                  <li key={idx}>{d}</li>
                ))}
              </ul>
            </div>
            <div className="border-t border-[#e7eeec] pt-3">
              <p className="font-semibold text-[#13262f] mb-1.5">Перед загрузкой проверьте</p>
              <ul className="space-y-1 text-[#5a6f76] list-disc list-inside">
                {sample.checklist.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e7eeec] px-5 sm:px-6 py-3.5 bg-[#f9fbfa] pb-safe shrink-0">
          <div className="flex items-center gap-2 text-xs text-[#5a6f76]">
            <FileText className="w-3.5 h-3.5" />
            <span>Текст в скобках [ ] замените вашими данными</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1.5 rounded-lg border border-[#d8e2df] bg-white px-3.5 py-2 text-xs font-medium text-[#13262f] hover:border-[#0f6e6a] hover:text-[#0f6e6a] cursor-pointer whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Скопировано' : 'Копировать текст'}</span>
            </button>
            <button
              type="button"
              onClick={() => exportSampleDoc(criterion, profile)}
              className="flex items-center gap-1.5 rounded-lg bg-[#0f6e6a] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#0b5855] cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Скачать для Word (.doc)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
