import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  MonitorDown,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  isLocalMode?: boolean;
  busy?: boolean;
  onDownloadWindows?: () => void;
  variant?: 'default' | 'compact' | 'primary';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  isLocalMode,
  busy,
  onDownloadWindows,
  variant = 'default',
}) => {
  const { isInstallable, isInstalled, isAndroid, isIOS, isMobile, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (isInstalled && isLocalMode) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const showAndroidFirst = isAndroid || isMobile || (!isIOS && !isLocalMode);

  // If already installed as a standalone app on mobile, don't clutter with install CTA
  if (isInstalled && isMobile) {
    return null;
  }

  const label = isInstallable
    ? isAndroid || isMobile
      ? 'Установить на Android'
      : 'Установить приложение'
    : isIOS
      ? 'Добавить на iPhone'
      : isAndroid || isMobile
        ? 'Приложение на Android'
        : 'Установить (Android / Windows)';

  const buttonClass =
    variant === 'compact'
      ? 'inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#b9d6cf] bg-[#e6f2ee] px-3 min-h-[40px] text-xs font-semibold text-[#0f6e6a] active:scale-[0.98] transition-transform whitespace-nowrap shrink-0 cursor-pointer'
      : variant === 'primary'
        ? 'w-full flex items-center justify-center gap-2 rounded-xl bg-[#0f6e6a] px-4 min-h-[46px] text-sm font-semibold text-white hover:bg-[#0b5855] active:scale-[0.99] transition-all whitespace-nowrap shrink-0 cursor-pointer'
        : 'w-full flex items-center justify-center gap-2 rounded-lg border border-[#d8e2df] bg-white px-3 min-h-[40px] py-2 text-xs font-medium text-[#13262f] hover:border-[#0f6e6a] hover:text-[#0f6e6a] transition-colors whitespace-nowrap shrink-0 cursor-pointer';

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClass}>
        {isAndroid || isMobile || isIOS ? (
          <Smartphone className="w-4 h-4 shrink-0" />
        ) : (
          <MonitorDown className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>{label}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Установка приложения на Android и Windows"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div className="animate-sheet-up w-full sm:max-w-md max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[#d8e2df] bg-white overflow-hidden">
            {/* Mobile drag handle */}
            <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
              <span className="w-10 h-1.5 rounded-full bg-[#cbd5d2]" />
            </div>

            <div className="flex items-start justify-between gap-4 px-5 pt-3 sm:pt-5 pb-3 border-b border-[#eef2f1] shrink-0">
              <div>
                <h3 className="text-base font-semibold text-[#13262f]">
                  {isIOS
                    ? 'Установка на iPhone / iPad'
                    : showAndroidFirst
                      ? 'Приложение «Стимул» на Android'
                      : 'Установка на телефон и ПК'}
                </h3>
                <p className="mt-0.5 text-xs text-[#5a6f76]">
                  Открывается отдельным окном со значком на экране и работает без интернета
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-[#5a6f76] hover:bg-[#f4f7f6] hover:text-[#13262f] cursor-pointer shrink-0"
                aria-label="Закрыть"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto px-5 py-4 space-y-3.5 text-xs text-[#13262f]">
              {isInstallable && (
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await install();
                    if (ok) setShowGuide(false);
                  }}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#0f6e6a] px-4 min-h-[48px] text-sm font-semibold text-white hover:bg-[#0b5855] cursor-pointer"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>Установить сейчас в один тап</span>
                </button>
              )}

              {isIOS ? (
                <div className="rounded-xl border border-[#cfe0da] bg-[#f4faf8] p-4 space-y-2">
                  <p className="font-semibold text-[#13262f]">Как добавить на экран iPhone:</p>
                  <ol className="list-decimal list-inside space-y-1.5 text-[#374a52] leading-relaxed">
                    <li>Откройте сайт в браузере Safari.</li>
                    <li>Нажмите кнопку «Поделиться» внизу экрана.</li>
                    <li>Выберите пункт «На экран “Домой”».</li>
                  </ol>
                </div>
              ) : (
                <div className="rounded-xl border border-[#cfe0da] bg-[#f4faf8] p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-[#13262f]">Установка на Android (PWA)</p>
                  </div>
                  <ol className="list-decimal list-inside space-y-1.5 text-[#374a52] leading-relaxed">
                    <li>
                      Откройте эту страницу на смартфоне в <strong>Chrome</strong>,{' '}
                      <strong>Яндекс Браузере</strong>, <strong>Samsung Internet</strong> или{' '}
                      <strong>Edge</strong>.
                    </li>
                    <li>
                      Нажмите меню <strong>⋮</strong> (три точки) в правом верхнем углу браузера.
                    </li>
                    <li>
                      Выберите <strong>«Установить приложение»</strong> или{' '}
                      <strong>«Добавить на гл. экран»</strong>.
                    </li>
                  </ol>
                  <div className="pt-1 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyUrl}
                      className="flex-1 flex items-center justify-center gap-1.5 rounded-lg border border-[#b9d6cf] bg-white px-3 min-h-[40px] text-xs font-medium text-[#0f6e6a] hover:bg-[#e6f2ee] cursor-pointer"
                    >
                      {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedUrl ? 'Ссылка скопирована' : 'Скопировать ссылку'}</span>
                    </button>
                  </div>
                </div>
              )}

              {!isIOS && (
                <div className="rounded-xl border border-[#e3eae8] bg-white p-3.5 space-y-1.5">
                  <p className="font-semibold text-[#13262f]">Нужен отдельный файл .APK?</p>
                  <p className="text-[#5a6f76] leading-relaxed">
                    Приложение полностью готово к упаковке в Android APK (формат Trusted Web Activity):
                    укажите ссылку на сайт в <strong>PWABuilder</strong> или{' '}
                    <strong>Bubblewrap</strong>, и сервис соберёт установочный файл для рассылки педагогам.
                  </p>
                </div>
              )}

              {!isLocalMode && onDownloadWindows && (
                <div className="border-t border-[#e7eeec] pt-3 space-y-2">
                  <p className="font-semibold text-[#13262f]">Для компьютера Windows</p>
                  <p className="text-[#5a6f76] leading-relaxed">
                    Скачайте автономный архив, распакуйте и запустите{' '}
                    <strong>Запуск_Стимул.bat</strong> — работает без установки и интернета.
                  </p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      onDownloadWindows();
                      setShowGuide(false);
                    }}
                    className="w-full flex items-center justify-center gap-2 rounded-xl border border-[#d8e2df] bg-white px-3.5 min-h-[42px] text-xs font-semibold text-[#13262f] hover:border-[#0f6e6a] hover:text-[#0f6e6a] disabled:opacity-60 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Скачать Стимул для Windows (.zip)</span>
                  </button>
                </div>
              )}

              <p className="text-[11px] text-[#5a6f76] leading-relaxed pt-1">
                Все файлы и баллы хранятся локально на вашем устройстве. Для переноса между телефоном и компьютером используйте «Экспорт» → «Сохранить JSON».
              </p>
            </div>

            <div className="px-5 py-3.5 border-t border-[#eef2f1] bg-[#f9fbfa] pb-safe shrink-0">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full rounded-xl border border-[#d8e2df] bg-white px-4 min-h-[44px] text-sm font-medium text-[#13262f] hover:bg-[#f4f7f6] transition-colors cursor-pointer"
              >
                Понятно
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
