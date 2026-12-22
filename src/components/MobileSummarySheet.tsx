import React from 'react';
import {
  FileSpreadsheet,
  FolderArchive,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import type { TeacherProfile } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface SectionSummaryItem {
  id: number;
  shortTitle: string;
  maxPoints: number;
  raw: number;
  capped: number;
  isOver: boolean;
}

interface MobileSummarySheetProps {
  open: boolean;
  totalTeacherScore: number;
  totalMaxPoints: number;
  filledCriteriaCount: number;
  totalCriteriaCount: number;
  documentsCount: number;
  sectionSummaries: SectionSummaryItem[];
  profile: TeacherProfile;
  exportBusy: boolean;
  isLocalMode: boolean;
  onClose: () => void;
  onUpdateProfile: (patch: Partial<TeacherProfile>) => void;
  onExportXlsx: () => void;
  onExportZip: () => void;
  onPrint: () => void;
  onDownloadWindows: () => void;
  onRequestClearAll: () => void;
}

export const MobileSummarySheet: React.FC<MobileSummarySheetProps> = ({
  open,
  totalTeacherScore,
  totalMaxPoints,
  filledCriteriaCount,
  totalCriteriaCount,
  documentsCount,
  sectionSummaries,
  profile,
  exportBusy,
  isLocalMode,
  onClose,
  onUpdateProfile,
  onExportXlsx,
  onExportZip,
  onPrint,
  onDownloadWindows,
  onRequestClearAll,
}) => {
  if (!open) return null;

  const pct = totalMaxPoints > 0 ? Math.min(100, (totalTeacherScore / totalMaxPoints) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-50 lg:hidden flex items-end justify-center bg-black/45 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Итоговый расчёт и профиль педагога"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-sheet-up w-full max-h-[88vh] flex flex-col rounded-t-3xl bg-white border-t border-[#d8e2df] overflow-hidden">
        <div className="pt-3 pb-1 flex justify-center shrink-0">
          <span className="w-10 h-1.5 rounded-full bg-[#cbd5d2]" />
        </div>

        <div className="flex items-center justify-between px-5 pb-3 border-b border-[#eef2f1] shrink-0">
          <div>
            <h2 className="text-base font-semibold text-[#13262f]">Итоги и профиль</h2>
            <p className="text-xs text-[#5a6f76] tabular-nums">
              Заполнено критериев: {filledCriteriaCount}/{totalCriteriaCount} · Файлов: {documentsCount}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[#5a6f76] hover:bg-[#f4f7f6] cursor-pointer"
            aria-label="Закрыть"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Score highlight */}
          <div className="rounded-2xl bg-[#f1f6ea] p-4">
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono text-3xl font-bold tabular-nums text-[#13262f]">
                  {totalTeacherScore.toLocaleString('ru-RU')}
                </span>
                <span className="text-sm text-[#5a6f76] font-mono">
                  / {totalMaxPoints} б.
                </span>
              </div>
              <span className="text-xs font-semibold text-[#0f6e6a] tabular-nums">
                {Math.round(pct)}%
              </span>
            </div>
            <div className="mt-2.5 h-2 w-full rounded-full bg-[#dde6d2] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#0f6e6a] transition-all duration-200"
                style={{ width: `${pct}%` }}
              />
            </div>

            <div className="mt-3 pt-2.5 border-t border-[#dde6d2] divide-y divide-[#e5ecdc] text-xs">
              {sectionSummaries.map((s) => (
                <div key={s.id} className="py-1.5 flex items-center justify-between gap-2">
                  <span className="text-[#374a52] truncate">
                    {s.id}. {s.shortTitle}
                  </span>
                  <span
                    className={`font-mono font-semibold tabular-nums shrink-0 ${
                      s.isOver ? 'text-[#b45309]' : 'text-[#13262f]'
                    }`}
                  >
                    {s.capped.toLocaleString('ru-RU')}/{s.maxPoints}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Profile fields */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-[#13262f]">Данные педагога</h3>
            <input
              type="text"
              value={profile.fullName}
              onChange={(e) => onUpdateProfile({ fullName: e.target.value })}
              placeholder="ФИО учителя"
              className="w-full rounded-xl border border-[#d8e2df] bg-[#fbfcfc] px-3.5 min-h-[44px] text-sm text-[#13262f] focus:border-[#0f6e6a] focus:bg-white focus:outline-none"
            />
            <input
              type="text"
              value={profile.schoolName}
              onChange={(e) => onUpdateProfile({ schoolName: e.target.value })}
              placeholder="Название школы / ОО"
              className="w-full rounded-xl border border-[#d8e2df] bg-[#fbfcfc] px-3.5 min-h-[44px] text-sm text-[#13262f] focus:border-[#0f6e6a] focus:bg-white focus:outline-none"
            />
            <input
              type="text"
              value={profile.subjects}
              onChange={(e) => onUpdateProfile({ subjects: e.target.value })}
              placeholder="Предмет (напр. Математика)"
              className="w-full rounded-xl border border-[#d8e2df] bg-[#fbfcfc] px-3.5 min-h-[44px] text-sm text-[#13262f] focus:border-[#0f6e6a] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Quick export actions */}
          <div className="space-y-2">
            <button
              type="button"
              disabled={exportBusy}
              onClick={onExportXlsx}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#0f6e6a] px-4 min-h-[46px] text-sm font-semibold text-white hover:bg-[#0b5855] disabled:opacity-60 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Скачать Excel (.xlsx)</span>
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={exportBusy}
                onClick={onExportZip}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-[#d8e2df] bg-white px-3 min-h-[44px] text-xs font-medium text-[#13262f] cursor-pointer"
              >
                <FolderArchive className="w-4 h-4 text-[#0f6e6a]" />
                <span>Архив ZIP</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onPrint();
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-[#d8e2df] bg-white px-3 min-h-[44px] text-xs font-medium text-[#13262f] cursor-pointer"
              >
                <Printer className="w-4 h-4 text-[#0f6e6a]" />
                <span>Печать / PDF</span>
              </button>
            </div>
          </div>

          {/* Android App Install */}
          <div className="pt-2 border-t border-[#eef2f1] space-y-2 pb-safe">
            <PWAInstallButton
              variant="primary"
              isLocalMode={isLocalMode}
              busy={exportBusy}
              onDownloadWindows={onDownloadWindows}
            />
            {(documentsCount > 0 || filledCriteriaCount > 0) && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequestClearAll();
                }}
                className="w-full flex items-center justify-center gap-1.5 rounded-xl px-3 min-h-[44px] text-xs font-medium text-[#b91c1c] hover:bg-[#fdf5f5] cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Очистить локальные данные</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
