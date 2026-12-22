import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  Eye,
  FileSearch,
  Loader2,
  ScanText,
  Trash2,
  Upload,
} from 'lucide-react';
import type { CriterionRow, StoredDocument } from '../types';
import { formatBytes } from '../utils/fileParser';

interface DocumentsViewProps {
  documents: StoredDocument[];
  criteria: CriterionRow[];
  isOnline: boolean;
  onAddFiles: (files: FileList | File[]) => void;
  onOpenScanner: () => void;
  onAnalyzeDocument: (doc: StoredDocument) => void;
  onAnalyzeAll: () => void;
  onLocalMatch: (doc: StoredDocument) => void;
  onApplySuggestion: (doc: StoredDocument, criterionId: string, points: number, reason: string) => void;
  onToggleCriterionLink: (docId: string, criterionId: string) => void;
  onPreviewDoc: (doc: StoredDocument) => void;
  onDeleteDoc: (docId: string) => void;
}

export const DocumentsView: React.FC<DocumentsViewProps> = ({
  documents,
  criteria,
  isOnline,
  onAddFiles,
  onOpenScanner,
  onAnalyzeDocument,
  onAnalyzeAll,
  onLocalMatch,
  onApplySuggestion,
  onToggleCriterionLink,
  onPreviewDoc,
  onDeleteDoc,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [linkingDocId, setLinkingDocId] = useState<string | null>(null);

  const critMap = new Map(criteria.map((c) => [c.id, c]));
  const hasPending = documents.some((d) => d.status === 'new' || d.status === 'error');
  const isBusy = documents.some((d) => d.status === 'analyzing');

  return (
    <div className="space-y-5">
      {/* Upload Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files.length > 0) {
            onAddFiles(e.dataTransfer.files);
          }
        }}
        className={`rounded-2xl md:rounded-xl border border-dashed p-5 sm:p-8 text-center transition-colors ${
          dragging
            ? 'border-[#0f6e6a] bg-[#e6f2ee]'
            : 'border-[#a7beb8] bg-white'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,.csv"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onAddFiles(e.target.files);
            }
            e.target.value = '';
          }}
        />

        <div className="mx-auto w-11 h-11 rounded-lg bg-[#e6f2ee] text-[#0f6e6a] flex items-center justify-center">
          <Upload className="w-5 h-5" />
        </div>
        <h2 className="mt-3 text-base font-semibold text-[#13262f]">
          Перетащите документы сюда или выберите на компьютере
        </h2>
        <p className="mt-1 text-xs text-[#5a6f76]">
          Поддерживаются фото и сканы (JPG, PNG, WEBP), PDF, Word (DOCX, DOC) и Excel (XLSX, XLS)
        </p>

        <div className="mt-5 grid grid-cols-1 sm:flex sm:flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex items-center justify-center gap-2 rounded-xl md:rounded-lg bg-[#0f6e6a] px-4 min-h-[46px] md:min-h-0 md:py-2 text-sm font-semibold md:font-medium text-white hover:bg-[#0b5855] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            <span>Выбрать файлы</span>
          </button>
          <button
            type="button"
            onClick={onOpenScanner}
            className="flex items-center justify-center gap-2 rounded-xl md:rounded-lg border border-[#d8e2df] bg-white px-4 min-h-[46px] md:min-h-0 md:py-2 text-sm font-medium text-[#13262f] hover:border-[#0f6e6a] hover:text-[#0f6e6a] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Camera className="w-4 h-4" />
            <span>Сканировать камерой</span>
          </button>
        </div>

        <p className="mt-4 text-[11px] text-[#5a6f76]">
          Файлы хранятся локально на вашем устройстве. При нажатии «Распознать документ» выполняется разовая обработка для подбора критериев без сохранения на сервере.
        </p>
      </div>

      {/* Document Registry */}
      <section className="rounded-xl border border-[#d8e2df] bg-white overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#e7eeec] px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-[#13262f]">
              Загруженные документы ({documents.length})
            </h2>
            <p className="text-xs text-[#5a6f76] mt-0.5">
              {isOnline
                ? 'Программа может прочитать фото, PDF, DOCX и XLSX и предложить подходящие баллы.'
                : 'Сейчас нет подключения к сети — доступен локальный подбор по названию и тексту файлов.'}
            </p>
          </div>
          {documents.length > 0 && hasPending && (
            <button
              type="button"
              disabled={isBusy}
              onClick={onAnalyzeAll}
              className="flex items-center gap-1.5 rounded-lg bg-[#0f6e6a] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#0b5855] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {isBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ScanText className="w-3.5 h-3.5" />
              )}
              <span>{isOnline ? 'Распознать все новые' : 'Подобрать по ключевым словам'}</span>
            </button>
          )}
        </div>

        {documents.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-[#13262f]">
              Документов пока нет
            </p>
            <p className="mt-1 text-xs text-[#5a6f76] max-w-md mx-auto">
              Загрузите справку завуча, приказ, диплом ученика или скан удостоверения ГТО. Мы поможем привязать их к нужным пунктам таблицы 2026 года.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#e7eeec]">
            {documents.map((doc) => {
              const linkedCriteria = doc.criterionIds
                .map((id) => critMap.get(id))
                .filter(Boolean) as CriterionRow[];
              const details = doc.analysis?.extractedDetails;
              const detailPairs = [
                details?.teacherName ? `Педагог: ${details.teacherName}` : '',
                details?.date ? `Дата: ${details.date}` : '',
                details?.subjectOrClass ? `Предмет/класс: ${details.subjectOrClass}` : '',
                details?.level ? `Уровень: ${details.level}` : '',
                details?.percentage ? `Показатель: ${details.percentage}` : '',
                details?.number ? `№ ${details.number}` : '',
              ].filter(Boolean);

              return (
                <div key={doc.id} className="p-5 space-y-3">
                  <div className="flex flex-col lg:flex-row lg:items-start gap-4">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <div className="w-11 h-11 rounded-lg bg-[#f0f4f3] text-[#0f6e6a] flex items-center justify-center font-mono text-[11px] font-semibold shrink-0">
                        {doc.ext.slice(0, 4).toUpperCase() || 'FILE'}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5a6f76]">
                          <span className="tabular-nums">{formatBytes(doc.size)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{doc.source === 'camera' ? 'Скан с камеры' : 'Загружен файл'}</span>
                          {doc.analysis?.documentType && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#13262f] font-medium">
                                {doc.analysis.documentType}
                              </span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              doc.status === 'analyzed'
                                ? 'text-[#0f6e6a] font-medium'
                                : doc.status === 'error'
                                  ? 'text-[#b91c1c] font-medium'
                                  : 'text-[#5a6f76]'
                            }
                          >
                            {doc.status === 'analyzing' && 'Распознавание…'}
                            {doc.status === 'analyzed' && 'Распознан'}
                            {doc.status === 'local_matched' && 'Локальный подбор'}
                            {doc.status === 'error' && 'Ошибка обработки'}
                            {doc.status === 'new' && 'Не проверен'}
                          </span>
                        </div>
                        <h3 className="mt-0.5 text-sm font-semibold text-[#13262f] truncate" title={doc.name}>
                          {doc.name}
                        </h3>
                        {linkedCriteria.length > 0 && (
                          <p className="mt-1 text-xs text-[#0f6e6a]">
                            Привязан к критериям:{' '}
                            {linkedCriteria.map((c) => c.code).join(', ')}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onPreviewDoc(doc)}
                        className="flex items-center gap-1.5 rounded-lg border border-[#d8e2df] bg-white px-3 min-h-[38px] md:min-h-0 md:px-2.5 md:py-1.5 text-xs font-medium text-[#13262f] hover:border-[#0f6e6a] hover:text-[#0f6e6a] cursor-pointer whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Открыть</span>
                      </button>

                      {isOnline ? (
                        <button
                          type="button"
                          disabled={doc.status === 'analyzing'}
                          onClick={() => onAnalyzeDocument(doc)}
                          className="flex items-center gap-1.5 rounded-lg bg-[#0f6e6a] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#0b5855] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                        >
                          {doc.status === 'analyzing' ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <ScanText className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {doc.status === 'analyzed' ? 'Проверить снова' : 'Распознать документ'}
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onLocalMatch(doc)}
                          className="flex items-center gap-1.5 rounded-lg border border-[#0f6e6a] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0f6e6a] hover:bg-[#e6f2ee] cursor-pointer whitespace-nowrap"
                        >
                          <FileSearch className="w-3.5 h-3.5" />
                          <span>Подбор по тексту</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          setLinkingDocId(linkingDocId === doc.id ? null : doc.id)
                        }
                        className="rounded-lg border border-[#d8e2df] bg-white px-2.5 py-1.5 text-xs font-medium text-[#5a6f76] hover:text-[#13262f] cursor-pointer whitespace-nowrap"
                      >
                        Привязать вручную
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteDoc(doc.id)}
                        className="p-1.5 rounded-lg text-[#5a6f76] hover:text-[#b91c1c] hover:bg-[#fdf5f5] cursor-pointer"
                        aria-label={`Удалить ${doc.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Error Message */}
                  {doc.status === 'error' && doc.errorMessage && (
                    <div className="rounded-lg border border-[#f2d0d0] bg-[#fdf5f5] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#991b1b]">
                      <span>{doc.errorMessage}</span>
                      <button
                        type="button"
                        onClick={() => onLocalMatch(doc)}
                        className="font-medium underline cursor-pointer shrink-0 text-left"
                      >
                        Выполнить локальный подбор
                      </button>
                    </div>
                  )}

                  {/* Analysis Result */}
                  {doc.analysis && (
                    <div className="rounded-lg bg-[#f6faf8] border border-[#dce7e3] p-4 space-y-3 text-xs">
                      <p className="text-[#13262f] leading-relaxed">{doc.analysis.summary}</p>

                      {detailPairs.length > 0 && (
                        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[#5a6f76]">
                          {detailPairs.map((pair, idx) => (
                            <span key={idx}>{pair}</span>
                          ))}
                        </div>
                      )}

                      {doc.analysis.verificationWarnings.length > 0 && (
                        <div className="flex items-start gap-2 rounded-md bg-[#fff8ea] border border-[#f0dfb8] px-3 py-2 text-[#854d0e]">
                          <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                          <ul className="space-y-0.5">
                            {doc.analysis.verificationWarnings.map((w, i) => (
                              <li key={i}>{w}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {doc.analysis.suggestions.length > 0 && (
                        <div className="space-y-2 pt-1">
                          <p className="font-semibold text-[#13262f]">
                            Предложения по баллам:
                          </p>
                          <div className="divide-y divide-[#e2ebe8] border border-[#dce7e3] rounded-lg bg-white overflow-hidden">
                            {doc.analysis.suggestions.map((sug, idx) => {
                              const crit = critMap.get(sug.criterionId);
                              if (!crit) return null;
                              const isLinked = doc.criterionIds.includes(sug.criterionId);
                              return (
                                <div
                                  key={idx}
                                  className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                                >
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                      <span className="font-mono font-semibold text-[#0f6e6a]">
                                        {crit.code}
                                      </span>
                                      <span className="font-semibold text-[#13262f] truncate">
                                        {crit.criterionTitle}
                                      </span>
                                    </div>
                                    <p className="mt-0.5 text-[#5a6f76]">{sug.reason}</p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onApplySuggestion(
                                        doc,
                                        sug.criterionId,
                                        sug.proposedPoints,
                                        sug.reason,
                                      )
                                    }
                                    className="flex items-center gap-1.5 rounded-lg bg-[#0f6e6a] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#0b5855] cursor-pointer whitespace-nowrap shrink-0"
                                  >
                                    {isLinked ? (
                                      <Check className="w-3.5 h-3.5" />
                                    ) : null}
                                    <span>Применить {sug.proposedPoints} б.</span>
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Manual criterion picker */}
                  {linkingDocId === doc.id && (
                    <div className="rounded-lg border border-[#d8e2df] bg-[#f9fbfa] p-3.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold text-[#13262f]">
                          Отметьте критерии, которые подтверждает этот файл:
                        </p>
                        <button
                          type="button"
                          onClick={() => setLinkingDocId(null)}
                          className="text-xs text-[#0f6e6a] hover:underline cursor-pointer"
                        >
                          Готово
                        </button>
                      </div>
                      <div className="grid sm:grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-1">
                        {criteria.map((c) => {
                          const checked = doc.criterionIds.includes(c.id);
                          return (
                            <label
                              key={c.id}
                              className="flex items-start gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-white cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => onToggleCriterionLink(doc.id, c.id)}
                                className="mt-0.5 accent-[#0f6e6a]"
                              />
                              <span className="text-[#13262f] leading-snug">
                                <span className="font-mono font-semibold text-[#0f6e6a] mr-1">
                                  {c.code}
                                </span>
                                {c.criterionTitle}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
