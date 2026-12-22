import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import type { StoredDocument } from '../types';
import { getBlob } from '../utils/storage';
import { formatBytes } from '../utils/fileParser';

interface DocumentPreviewModalProps {
  doc: StoredDocument | null;
  onClose: () => void;
}

export const DocumentPreviewModal: React.FC<DocumentPreviewModalProps> = ({ doc, onClose }) => {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!doc) {
      setObjectUrl(null);
      return;
    }
    let active = true;
    let url: string | null = null;
    setLoading(true);
    getBlob(doc.blobKey)
      .then((blob) => {
        if (!active || !blob) return;
        url = URL.createObjectURL(blob);
        setObjectUrl(url);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [doc]);

  if (!doc) return null;

  const isImage = doc.mimeType.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(doc.ext);
  const isPdf = doc.mimeType === 'application/pdf' || doc.ext === 'pdf';

  const handleDownload = async () => {
    const blob = await getBlob(doc.blobKey);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = doc.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label={`Просмотр файла ${doc.name}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-sheet-up w-full sm:max-w-4xl max-h-[92vh] sm:max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-xl border border-[#d8e2df] bg-white overflow-hidden pb-safe">
        <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
          <span className="w-10 h-1.5 rounded-full bg-[#cbd5d2]" />
        </div>
        <div className="flex items-center justify-between gap-3 border-b border-[#e7eeec] px-4 sm:px-5 pt-2 sm:pt-3.5 pb-3 shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-[#13262f] truncate">{doc.name}</h3>
            <div className="flex items-center gap-2 text-xs text-[#5a6f76]">
              <span>{doc.ext.toUpperCase()}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{formatBytes(doc.size)}</span>
              {doc.analysis?.documentType && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{doc.analysis.documentType}</span>
                </>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownload}
              className="flex items-center gap-1.5 rounded-lg border border-[#d8e2df] px-3 py-1.5 text-xs font-medium text-[#13262f] hover:border-[#0f6e6a] hover:text-[#0f6e6a] cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Скачать</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-[#5a6f76] hover:bg-[#f4f7f6] hover:text-[#13262f] cursor-pointer"
              aria-label="Закрыть"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto bg-[#f4f7f6] p-4 min-h-[300px]">
          {loading ? (
            <div className="h-64 flex items-center justify-center text-sm text-[#5a6f76]">
              Загрузка файла…
            </div>
          ) : isImage && objectUrl ? (
            <div className="flex items-center justify-center">
              <img
                src={objectUrl}
                alt={doc.name}
                className="max-h-[68vh] max-w-full rounded-lg border border-[#d8e2df] bg-white object-contain"
              />
            </div>
          ) : isPdf && objectUrl ? (
            <iframe
              src={objectUrl}
              title={doc.name}
              className="h-[68vh] w-full rounded-lg border border-[#d8e2df] bg-white"
            />
          ) : (
            <div className="rounded-lg border border-[#d8e2df] bg-white p-5">
              <p className="text-xs font-semibold text-[#5a6f76] mb-3">
                Извлечённый текст документа ({doc.ext.toUpperCase()})
              </p>
              {doc.extractedText ? (
                <pre className="whitespace-pre-wrap font-sans text-xs text-[#13262f] leading-relaxed max-h-[60vh] overflow-y-auto">
                  {doc.extractedText}
                </pre>
              ) : (
                <p className="text-sm text-[#5a6f76]">
                  Предпросмотр текста недоступен для данного формата. Вы можете скачать файл, чтобы открыть его в Microsoft Word или Excel на Windows.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
