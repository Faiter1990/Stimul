import React, { useRef } from 'react';
import {
  Download,
  FileSpreadsheet,
  FolderArchive,
  MonitorDown,
  Printer,
  Smartphone,
  Upload,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface ExportModalProps {
  open: boolean;
  docCount: number;
  totalPoints: number;
  busy: boolean;
  isLocalMode?: boolean;
  onClose: () => void;
  onExportXlsx: () => void;
  onExportZip: () => void;
  onDownloadWindows: () => void;
  onPrint: () => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  docCount,
  totalPoints,
  busy,
  isLocalMode,
  onClose,
  onExportXlsx,
  onExportZip,
  onDownloadWindows,
  onPrint,
  onExportBackup,
  onImportBackup,
}) => {
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const { isInstallable, isInstalled, isAndroid, install } = usePWAInstall();

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Экспорт таблицы и архива документов"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-sheet-up w-full sm:max-w-lg max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-xl border border-[#d8e2df] bg-white overflow-hidden">
        <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
          <span className="w-10 h-1.5 rounded-full bg-[#cbd5d2]" />
        </div>

        <div className="flex items-start justify-between gap-4 border-b border-[#e7eeec] px-5 pt-2 sm:pt-4 pb-3.5 shrink-0">
          <div>
            <h3 className="text-base font-semibold text-[#13262f]">Выгрузка и резервная копия</h3>
            <p className="mt-0.5 text-xs text-[#5a6f76] tabular-nums">
              Набрано {totalPoints.toLocaleString('ru-RU')} из 100 баллов · Документов: {docCount}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-[#5a6f76] hover:bg-[#f4f7f6] hover:text-[#13262f] cursor-pointer"
            aria-label="Закрыть"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-2.5 pb-safe">
          <button
            type="button"
            disabled={busy}
            onClick={onExportXlsx}
            className="w-full flex items-center justify-between gap-3 rounded-xl border border-[#0f6e6a] bg-[#0f6e6a] px-4 py-3 min-h-[52px] text-left text-white hover:bg-[#0b5855] disabled:opacity-60 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <FileSpreadsheet className="w-5 h-5 shrink-0" />
              <div>
                <p className="text-sm font-semibold">Сводная таблица Excel (.xlsx)</p>
                <p className="text-xs text-[#d7ebe8]">
                  Официальная форма с формулами итогов и реестром файлов
                </p>
              </div>
            </div>
            <Download className="w-4 h-4 shrink-0" />
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={onExportZip}
            className="w-full flex items-center justify-between gap-3 rounded-xl border border-[#d8e2df] bg-white px-4 py-3 min-h-[52px] text-left text-[#13262f] hover:border-[#0f6e6a] disabled:opacity-60 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <FolderArchive className="w-5 h-5 text-[#0f6e6a] shrink-0" />
              <div>
                <p className="text-sm font-semibold">Полный архив ZIP (для комиссии)</p>
                <p className="text-xs text-[#5a6f76]">
                  Таблица Excel + все файлы, разложенные по папкам разделов
                </p>
              </div>
            </div>
            <Download className="w-4 h-4 text-[#5a6f76] shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              setTimeout(onPrint, 150);
            }}
            className="w-full flex items-center justify-between gap-3 rounded-xl border border-[#d8e2df] bg-white px-4 py-3 min-h-[52px] text-left text-[#13262f] hover:border-[#0f6e6a] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <Printer className="w-5 h-5 text-[#0f6e6a] shrink-0" />
              <div>
                <p className="text-sm font-semibold">Печать / сохранить в PDF (A4 альбомный)</p>
                <p className="text-xs text-[#5a6f76]">
                  Готовый бланк со строками подписей учителя и комиссии
                </p>
              </div>
            </div>
          </button>

          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={async () => {
                const ok = await install();
                if (ok) onClose();
              }}
              className="w-full flex items-center justify-between gap-3 rounded-xl border border-[#b9d6cf] bg-[#e6f2ee] px-4 py-3 min-h-[52px] text-left text-[#0f6e6a] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <Smartphone className="w-5 h-5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold">
                    {isAndroid ? 'Установить приложение на Android' : 'Установить как приложение'}
                  </p>
                  <p className="text-xs text-[#3d6360]">
                    Ярлык на главном экране и работа без интернета
                  </p>
                </div>
              </div>
            </button>
          )}

          {!isLocalMode && (
            <button
              type="button"
              disabled={busy}
              onClick={onDownloadWindows}
              className="hidden sm:flex w-full items-center justify-between gap-3 rounded-xl border border-[#d8e2df] bg-[#f8fbfa] px-4 py-3 text-left text-[#13262f] hover:border-[#0f6e6a] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <MonitorDown className="w-5 h-5 text-[#0f6e6a] shrink-0" />
                <div>
                  <p className="text-sm font-semibold">Программа для локального ПК (Windows .zip)</p>
                  <p className="text-xs text-[#5a6f76]">
                    Распакуйте и запустите «Запуск_Стимул.bat» — без установки и интернета
                  </p>
                </div>
              </div>
              <Download className="w-4 h-4 text-[#5a6f76] shrink-0" />
            </button>
          )}

          <div className="pt-3 mt-2 border-t border-[#e7eeec] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            <span className="text-[#5a6f76]">Перенос баллов между Android и ПК:</span>
            <div className="grid grid-cols-2 sm:flex items-center gap-2">
              <button
                type="button"
                onClick={onExportBackup}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-[#d8e2df] px-3 min-h-[40px] sm:min-h-0 sm:py-1.5 text-[#13262f] hover:border-[#0f6e6a] cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Сохранить JSON</span>
              </button>
              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-[#d8e2df] px-3 min-h-[40px] sm:min-h-0 sm:py-1.5 text-[#13262f] hover:border-[#0f6e6a] cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Загрузить JSON</span>
              </button>
              <input
                ref={backupInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImportBackup(file);
                  e.target.value = '';
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
