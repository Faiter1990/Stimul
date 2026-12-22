import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, RotateCcw, X } from 'lucide-react';

interface CameraScannerModalProps {
  open: boolean;
  onClose: () => void;
  onCapture: (file: File) => void;
}

export const CameraScannerModal: React.FC<CameraScannerModalProps> = ({
  open,
  onClose,
  onCapture,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nativeCameraRef = useRef<HTMLInputElement | null>(null);

  const [error, setError] = useState<string>('');
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);
  const [enhanceDoc, setEnhanceDoc] = useState(true);
  const [docTitle, setDocTitle] = useState('');

  useEffect(() => {
    if (!open) {
      stopStream();
      setCapturedUrl(null);
      setError('');
      setDocTitle('');
      return;
    }

    let cancelled = false;
    async function startCamera() {
      setError('');
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Встроенная камера недоступна. Нажмите «Камера телефона», чтобы сделать снимок через системное приложение камеры.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
      } catch {
        setError(
          'Нет доступа к встроенной камере. Разрешите доступ в настройках браузера или нажмите «Камера телефона» ниже.',
        );
      }
    }

    startCamera();
    return () => {
      cancelled = true;
      stopStream();
    };
  }, [open]);

  function stopStream() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }

  const takeShot = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    const w = video.videoWidth || 1280;
    const h = video.videoHeight || 720;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, w, h);

    if (enhanceDoc) {
      const imgData = ctx.getImageData(0, 0, w, h);
      const d = imgData.data;
      // Mild document contrast boost keeping color readable for stamps/signatures
      for (let i = 0; i < d.length; i += 4) {
        d[i] = Math.min(255, Math.max(0, (d[i] - 128) * 1.18 + 136));
        d[i + 1] = Math.min(255, Math.max(0, (d[i + 1] - 128) * 1.18 + 136));
        d[i + 2] = Math.min(255, Math.max(0, (d[i + 2] - 128) * 1.18 + 136));
      }
      ctx.putImageData(imgData, 0, 0);
    }

    setCapturedUrl(canvas.toDataURL('image/jpeg', 0.9));
  };

  const confirmShot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const ts = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-');
        const safeName = docTitle.trim().replace(/[\\/:*?"<>|]/g, '_');
        const fileName = safeName ? `${safeName}.jpg` : `Скан_${ts}.jpg`;
        const file = new File([blob], fileName, { type: 'image/jpeg' });
        onCapture(file);
        onClose();
      },
      'image/jpeg',
      0.9,
    );
  };

  const handleNativeCameraFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const safeName = docTitle.trim().replace(/[\\/:*?"<>|]/g, '_');
      if (safeName) {
        const ext = file.name.split('.').pop() || 'jpg';
        onCapture(new File([file], `${safeName}.${ext}`, { type: file.type || 'image/jpeg' }));
      } else {
        onCapture(file);
      }
      onClose();
    }
    e.target.value = '';
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Сканирование документа камерой"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <input
        ref={nativeCameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleNativeCameraFile}
      />
      <div className="animate-sheet-up w-full sm:max-w-2xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-xl border border-[#d8e2df] bg-white overflow-hidden">
        <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
          <span className="w-10 h-1.5 rounded-full bg-[#cbd5d2]" />
        </div>
        <div className="flex items-center justify-between border-b border-[#e7eeec] px-5 pt-2 sm:pt-4 pb-3.5 shrink-0">
          <div>
            <h3 className="text-base font-semibold text-[#13262f]">Сканирование документа</h3>
            <p className="text-xs text-[#5a6f76]">
              Поднесите справку, грамоту или приказ к камере, чтобы сохранить скан
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-[#5a6f76] hover:bg-[#f4f7f6] hover:text-[#13262f] cursor-pointer shrink-0"
            aria-label="Закрыть"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto pb-safe">
          {error ? (
            <div className="rounded-xl border border-[#f2d0d0] bg-[#fdf5f5] p-4 space-y-3 text-sm text-[#991b1b]">
              <p className="text-xs sm:text-sm leading-relaxed">{error}</p>
              <button
                type="button"
                onClick={() => nativeCameraRef.current?.click()}
                className="w-full sm:w-auto flex items-center justify-center gap-2 rounded-xl bg-[#0f6e6a] px-4 min-h-[46px] text-sm font-semibold text-white hover:bg-[#0b5855] cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                <span>Открыть камеру телефона</span>
              </button>
            </div>
          ) : (
            <div className="relative overflow-hidden rounded-xl bg-[#0d191e] aspect-[4/3] flex items-center justify-center">
              <video
                ref={videoRef}
                playsInline
                muted
                className={`h-full w-full object-contain ${capturedUrl ? 'hidden' : 'block'}`}
              />
              {capturedUrl && (
                <img
                  src={capturedUrl}
                  alt="Снимок документа"
                  className="h-full w-full object-contain"
                />
              )}
              <canvas ref={canvasRef} className="hidden" />
            </div>
          )}

          <div className="mt-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
            <label className="flex items-center gap-2.5 text-xs text-[#5a6f76] cursor-pointer select-none min-h-[36px]">
              <input
                type="checkbox"
                checked={enhanceDoc}
                onChange={(e) => setEnhanceDoc(e.target.checked)}
                className="w-4 h-4 rounded border-[#d8e2df] accent-[#0f6e6a]"
              />
              <span>Улучшить контрастность текста и печатей</span>
            </label>

            {capturedUrl && (
              <input
                type="text"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="Название (напр. Справка_ВПР)"
                className="rounded-xl border border-[#d8e2df] px-3.5 min-h-[44px] sm:min-h-0 sm:py-1.5 text-sm sm:text-xs text-[#13262f] focus:border-[#0f6e6a] focus:outline-none sm:w-56"
              />
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => nativeCameraRef.current?.click()}
              className="sm:hidden mr-auto flex items-center gap-1.5 rounded-xl border border-[#b9d6cf] bg-[#e6f2ee] px-3.5 min-h-[44px] text-xs font-semibold text-[#0f6e6a] cursor-pointer whitespace-nowrap"
            >
              <Camera className="w-4 h-4" />
              <span>Камера телефона</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="hidden sm:inline-flex items-center rounded-lg border border-[#d8e2df] px-4 py-2 text-sm font-medium text-[#5a6f76] hover:text-[#13262f] cursor-pointer whitespace-nowrap"
            >
              Отмена
            </button>

            {!capturedUrl ? (
              <button
                type="button"
                onClick={takeShot}
                disabled={Boolean(error)}
                className="flex items-center justify-center gap-2 rounded-xl sm:rounded-lg bg-[#0f6e6a] px-5 min-h-[46px] sm:min-h-0 sm:py-2 text-sm font-semibold text-white hover:bg-[#0b5855] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Camera className="w-4 h-4" />
                <span>Сделать скан</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setCapturedUrl(null)}
                  className="flex items-center gap-2 rounded-xl sm:rounded-lg border border-[#d8e2df] px-4 min-h-[44px] sm:min-h-0 sm:py-2 text-sm font-medium text-[#13262f] hover:bg-[#f4f7f6] cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Переснять</span>
                </button>
                <button
                  type="button"
                  onClick={confirmShot}
                  className="flex items-center gap-2 rounded-xl sm:rounded-lg bg-[#0f6e6a] px-4 min-h-[44px] sm:min-h-0 sm:py-2 text-sm font-semibold text-white hover:bg-[#0b5855] cursor-pointer whitespace-nowrap"
                >
                  <Check className="w-4 h-4" />
                  <span>Сохранить скан</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
