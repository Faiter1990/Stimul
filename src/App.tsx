import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ClipboardList,
  Download,
  FileSpreadsheet,
  FileStack,
  FileText,
  FolderArchive,
  Printer,
  Table2,
  Trash2,
  Upload,
} from 'lucide-react';
import { CRITERIA_SECTIONS, INITIAL_CRITERIA } from './data/criteria';
import type {
  ActiveTab,
  CriteriaSection,
  CriterionRow,
  CriterionScoreEntry,
  DocumentAnalysisResult,
  StoredDocument,
  TeacherProfile,
} from './types';
import {
  clearAllPortfolioData,
  DEFAULT_PROFILE,
  deleteBlob,
  getBlob,
  loadPortfolioState,
  saveBlob,
  saveCriteriaOverridesState,
  saveCustomCriteriaState,
  saveDocumentsState,
  saveHiddenCriterionIdsState,
  saveProfileState,
  saveScoresState,
  saveSectionOverridesState,
} from './utils/storage';
import {
  blobToBase64,
  extractTextFromFile,
  getFileExtension,
  localMatchCriteria,
  prepareImageForAnalysis,
} from './utils/fileParser';
import {
  downloadWindowsLocalBundle,
  exportBackupJson,
  exportCriteriaConfigJson,
  exportFullZipArchive,
  exportSummaryXlsx,
} from './utils/exportUtils';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { PWAInstallButton } from './components/PWAInstallButton';
import { CameraScannerModal } from './components/CameraScannerModal';
import { SampleModal } from './components/SampleModal';
import { DocumentPreviewModal } from './components/DocumentPreviewModal';
import { AddCriterionModal } from './components/AddCriterionModal';
import { EditCriterionModal } from './components/EditCriterionModal';
import { EditSectionModal } from './components/EditSectionModal';
import { ExportModal } from './components/ExportModal';
import { CriteriaView } from './components/CriteriaView';
import { DocumentsView } from './components/DocumentsView';
import { SamplesView } from './components/SamplesView';
import { SummaryTableView } from './components/SummaryTableView';
import { MobileSummarySheet } from './components/MobileSummarySheet';

export default function App() {
  const isOnline = useOnlineStatus();

  const [hydrated, setHydrated] = useState(false);
  const [isLocalMode, setIsLocalMode] = useState(false);
  const [recognitionAvailable, setRecognitionAvailable] = useState(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>('criteria');
  const [profile, setProfile] = useState<TeacherProfile>(DEFAULT_PROFILE);
  const [customCriteria, setCustomCriteria] = useState<CriterionRow[]>([]);
  const [criteriaOverrides, setCriteriaOverrides] = useState<Record<string, CriterionRow>>({});
  const [hiddenCriterionIds, setHiddenCriterionIds] = useState<string[]>([]);
  const [sectionOverrides, setSectionOverrides] = useState<Record<number, Partial<CriteriaSection>>>({});
  const [adminMode, setAdminMode] = useState(false);
  const [scores, setScores] = useState<Record<string, CriterionScoreEntry>>({});
  const [documents, setDocuments] = useState<StoredDocument[]>([]);

  // Modals
  const [sampleCriterion, setSampleCriterion] = useState<CriterionRow | null>(null);
  const [previewDoc, setPreviewDoc] = useState<StoredDocument | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerTargetCriterion, setScannerTargetCriterion] = useState<string | null>(null);
  const [addCriterionOpen, setAddCriterionOpen] = useState(false);
  const [editingCriterion, setEditingCriterion] = useState<CriterionRow | null>(null);
  const [editingSection, setEditingSection] = useState<CriteriaSection | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);

  // Toast feedback
  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'error' } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, tone: 'info' | 'error' = 'info') => {
    setToast({ text, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4200);
  }, []);

  // Load persisted data from IndexedDB & probe server mode
  useEffect(() => {
    loadPortfolioState()
      .then((state) => {
        setDocuments(state.documents);
        setScores(state.scores);
        setProfile(state.profile);
        setCustomCriteria(state.customCriteria);
        setCriteriaOverrides(state.criteriaOverrides);
        setHiddenCriterionIds(state.hiddenCriterionIds);
        setSectionOverrides(state.sectionOverrides);
      })
      .finally(() => setHydrated(true));

    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data === 'object') {
          if (data.localMode) setIsLocalMode(true);
          if (typeof data.recognitionAvailable === 'boolean') {
            setRecognitionAvailable(data.recognitionAvailable);
          }
        }
      })
      .catch(() => {
        // Offline / static local mode
        setRecognitionAvailable(false);
      });

    // Handle Android launcher shortcut URL parameters
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    const actionParam = params.get('action');
    if (tabParam === 'criteria' || tabParam === 'documents' || tabParam === 'samples' || tabParam === 'table') {
      setActiveTab(tabParam);
    }
    if (actionParam === 'scan') {
      setScannerTargetCriterion(null);
      setScannerOpen(true);
    }
    if (tabParam || actionParam) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  // Persist changes
  useEffect(() => {
    if (!hydrated) return;
    saveDocumentsState(documents);
  }, [documents, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    saveScoresState(scores);
  }, [scores, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    saveProfileState(profile);
  }, [profile, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    saveCustomCriteriaState(customCriteria);
  }, [customCriteria, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    saveCriteriaOverridesState(criteriaOverrides);
  }, [criteriaOverrides, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    saveHiddenCriterionIdsState(hiddenCriterionIds);
  }, [hiddenCriterionIds, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    saveSectionOverridesState(sectionOverrides);
  }, [sectionOverrides, hydrated]);

  const builtInCriterionIds = useMemo(
    () => new Set(INITIAL_CRITERIA.map((c) => c.id)),
    [],
  );

  const modifiedCriterionIds = useMemo(
    () => new Set(Object.keys(criteriaOverrides)),
    [criteriaOverrides],
  );

  const modifiedSectionIds = useMemo(
    () => new Set(Object.keys(sectionOverrides).map(Number)),
    [sectionOverrides],
  );

  const effectiveSections = useMemo(
    () =>
      CRITERIA_SECTIONS.map((sec) => ({
        ...sec,
        ...(sectionOverrides[sec.id] ?? {}),
      })),
    [sectionOverrides],
  );

  const totalMaxPoints = useMemo(
    () => effectiveSections.reduce((sum, s) => sum + s.maxPoints, 0) || 100,
    [effectiveSections],
  );

  const hiddenCriteria = useMemo(
    () =>
      INITIAL_CRITERIA.filter((c) => hiddenCriterionIds.includes(c.id)).map(
        (c) => criteriaOverrides[c.id] ?? c,
      ),
    [hiddenCriterionIds, criteriaOverrides],
  );

  const allCriteria = useMemo(() => {
    const activeBuiltIn = INITIAL_CRITERIA.filter((c) => !hiddenCriterionIds.includes(c.id)).map(
      (c) => criteriaOverrides[c.id] ?? c,
    );
    return [...activeBuiltIn, ...customCriteria];
  }, [criteriaOverrides, hiddenCriterionIds, customCriteria]);

  // Live section & total calculations
  const sectionSummaries = useMemo(() => {
    return effectiveSections.map((sec) => {
      const items = allCriteria.filter((c) => c.sectionId === sec.id);
      const raw = items.reduce((sum, c) => sum + (scores[c.id]?.teacherScore ?? 0), 0);
      const capped = Math.min(sec.maxPoints, raw);
      const docsCount = documents.filter((d) =>
        d.criterionIds.some((cid) => items.some((it) => it.id === cid)),
      ).length;
      return {
        ...sec,
        raw,
        capped,
        docsCount,
        isOver: raw > sec.maxPoints,
      };
    });
  }, [effectiveSections, allCriteria, scores, documents]);

  const totalTeacherScore = useMemo(
    () =>
      Math.min(
        totalMaxPoints,
        sectionSummaries.reduce((sum, s) => sum + s.capped, 0),
      ),
    [totalMaxPoints, sectionSummaries],
  );

  const filledCriteriaCount = useMemo(
    () => allCriteria.filter((c) => (scores[c.id]?.teacherScore ?? 0) > 0).length,
    [allCriteria, scores],
  );

  const handleSetScore = useCallback(
    (
      criterionId: string,
      patch: Partial<CriterionScoreEntry> & {
        teacherScore?: number | null;
        commissionScore?: number | null;
      },
    ) => {
      setScores((prev) => {
        const current: CriterionScoreEntry = prev[criterionId] ?? {
          teacherScore: null,
          commissionScore: null,
          source: 'none',
          suggestedScore: null,
          updatedAt: new Date().toISOString(),
        };
        return {
          ...prev,
          [criterionId]: {
            ...current,
            ...patch,
            updatedAt: new Date().toISOString(),
          },
        };
      });
    },
    [],
  );

  const handleResetScore = useCallback((criterionId: string) => {
    setScores((prev) => {
      const next = { ...prev };
      delete next[criterionId];
      return next;
    });
  }, []);

  const handleUpdateProfile = useCallback((patch: Partial<TeacherProfile>) => {
    setProfile((prev) => ({ ...prev, ...patch }));
  }, []);

  const addFiles = useCallback(
    async (
      fileList: FileList | File[],
      opts?: { targetCriterionId?: string | null; source?: 'upload' | 'camera' },
    ) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;

      const addedDocs: StoredDocument[] = [];
      for (const file of files) {
        const ext = getFileExtension(file.name) || (file.type.startsWith('image/') ? 'jpg' : 'file');
        const id = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const blobKey = `blob_${id}`;

        await saveBlob(blobKey, file);
        const extractedText = await extractTextFromFile(file, file.name);

        addedDocs.push({
          id,
          name: file.name,
          size: file.size,
          mimeType: file.type || 'application/octet-stream',
          ext,
          addedAt: new Date().toISOString(),
          source: opts?.source ?? 'upload',
          criterionIds: opts?.targetCriterionId ? [opts.targetCriterionId] : [],
          extractedText,
          status: 'new',
          blobKey,
        });
      }

      setDocuments((prev) => [...addedDocs, ...prev]);
      showToast(
        addedDocs.length === 1
          ? `Файл «${addedDocs[0].name}» добавлен локально`
          : `Добавлено файлов: ${addedDocs.length}`,
      );
    },
    [showToast],
  );

  const handleLocalMatch = useCallback(
    (doc: StoredDocument) => {
      const res = localMatchCriteria(doc.name, doc.extractedText, allCriteria);
      setDocuments((prev) =>
        prev.map((d) =>
          d.id === doc.id
            ? {
                ...d,
                status: 'local_matched',
                analysis: res,
                errorMessage: undefined,
                criterionIds:
                  d.criterionIds.length > 0
                    ? d.criterionIds
                    : res.suggestions.length > 0
                      ? [res.suggestions[0].criterionId]
                      : [],
              }
            : d,
        ),
      );
      showToast(
        res.suggestions.length > 0
          ? `Локальный подбор: найдено совпадений — ${res.suggestions.length}`
          : 'Явных совпадений по словам не найдено',
      );
    },
    [allCriteria, showToast],
  );

  const handleAnalyzeDocument = useCallback(
    async (doc: StoredDocument) => {
      if (!navigator.onLine || !recognitionAvailable) {
        handleLocalMatch(doc);
        return;
      }

      setDocuments((prev) =>
        prev.map((d) =>
          d.id === doc.id ? { ...d, status: 'analyzing', errorMessage: undefined } : d,
        ),
      );

      try {
        const blob = await getBlob(doc.blobKey);
        if (!blob) {
          throw new Error('Локальный файл не найден в хранилище браузера.');
        }

        let base64Data: string | undefined;
        let mimeType = doc.mimeType || 'application/octet-stream';
        const isImg =
          mimeType.startsWith('image/') ||
          ['jpg', 'jpeg', 'png', 'webp'].includes(doc.ext);
        const isPdf = mimeType === 'application/pdf' || doc.ext === 'pdf';

        if (isImg) {
          const prep = await prepareImageForAnalysis(blob);
          base64Data = prep.base64;
          mimeType = prep.mimeType;
        } else if (isPdf) {
          if (blob.size > 10 * 1024 * 1024) {
            throw new Error('PDF больше 10 МБ — уменьшите размер файла для онлайн-распознавания.');
          }
          base64Data = await blobToBase64(blob);
          mimeType = 'application/pdf';
        }

        const response = await fetch('/api/analyze-document', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileName: doc.name,
            mimeType,
            base64Data,
            extractedText: doc.extractedText || '',
            criteriaCatalog: allCriteria.map((c) => ({
              id: c.id,
              code: c.code,
              sectionId: c.sectionId,
              title: c.criterionTitle,
              condition: c.conditionText,
              indicators: c.indicatorsText,
              maxPoints: c.maxPoints,
            })),
          }),
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data?.error || 'Не удалось распознать документ.');
        }

        const result = data as DocumentAnalysisResult;
        setDocuments((prev) =>
          prev.map((d) =>
            d.id === doc.id
              ? {
                  ...d,
                  status: 'analyzed',
                  analysis: result,
                  errorMessage: undefined,
                  criterionIds: Array.from(
                    new Set([
                      ...d.criterionIds,
                      ...result.suggestions
                        .filter((s) => s.confidence !== 'low')
                        .map((s) => s.criterionId),
                    ]),
                  ),
                }
              : d,
          ),
        );

        showToast(
          result.suggestions.length > 0
            ? `Распознано: «${result.documentType}» — предложено критериев: ${result.suggestions.length}`
            : `Распознано: «${result.documentType}»`,
        );
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Ошибка при распознавании документа.';
        setDocuments((prev) =>
          prev.map((d) =>
            d.id === doc.id ? { ...d, status: 'error', errorMessage: msg } : d,
          ),
        );
        showToast(msg, 'error');
      }
    },
    [allCriteria, handleLocalMatch, recognitionAvailable, showToast],
  );

  const handleAnalyzeAll = useCallback(async () => {
    const pending = documents.filter((d) => d.status === 'new' || d.status === 'error');
    for (const doc of pending) {
      await handleAnalyzeDocument(doc);
    }
  }, [documents, handleAnalyzeDocument]);

  const handleApplySuggestion = useCallback(
    (doc: StoredDocument, criterionId: string, points: number, reason: string) => {
      const crit = allCriteria.find((c) => c.id === criterionId);
      if (!crit) return;
      const clamped = Math.max(0, Math.min(crit.maxPoints, points));
      handleSetScore(criterionId, {
        teacherScore: clamped,
        suggestedScore: clamped,
        suggestedReason: reason,
        source: 'suggested',
      });
      setDocuments((prev) =>
        prev.map((d) =>
          d.id === doc.id && !d.criterionIds.includes(criterionId)
            ? { ...d, criterionIds: [...d.criterionIds, criterionId] }
            : d,
        ),
      );
      showToast(`Применено ${clamped} б. к критерию ${crit.code}`);
    },
    [allCriteria, handleSetScore, showToast],
  );

  const handleToggleCriterionLink = useCallback((docId: string, criterionId: string) => {
    setDocuments((prev) =>
      prev.map((d) => {
        if (d.id !== docId) return d;
        const exists = d.criterionIds.includes(criterionId);
        return {
          ...d,
          criterionIds: exists
            ? d.criterionIds.filter((id) => id !== criterionId)
            : [...d.criterionIds, criterionId],
        };
      }),
    );
  }, []);

  const handleDeleteDoc = useCallback(
    async (docId: string) => {
      const target = documents.find((d) => d.id === docId);
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
      if (target) {
        await deleteBlob(target.blobKey).catch(() => {});
        showToast(`Файл «${target.name}» удалён`);
      }
    },
    [documents, showToast],
  );

  const handleExportXlsx = useCallback(async () => {
    setExportBusy(true);
    try {
      await exportSummaryXlsx(profile, effectiveSections, allCriteria, scores, documents);
      showToast('Таблица Excel (.xlsx) сформирована и скачана');
    } catch {
      showToast('Не удалось сформировать файл Excel', 'error');
    } finally {
      setExportBusy(false);
    }
  }, [profile, effectiveSections, allCriteria, scores, documents, showToast]);

  const handleExportZip = useCallback(async () => {
    setExportBusy(true);
    try {
      await exportFullZipArchive(profile, effectiveSections, allCriteria, scores, documents);
      showToast('ZIP-архив с таблицей и папками документов скачан');
    } catch {
      showToast('Не удалось создать ZIP-архив', 'error');
    } finally {
      setExportBusy(false);
    }
  }, [profile, effectiveSections, allCriteria, scores, documents, showToast]);

  const handleDownloadWindows = useCallback(async () => {
    setExportBusy(true);
    try {
      await downloadWindowsLocalBundle();
      showToast('Архив «Стимул_для_Windows.zip» скачан. Распакуйте и запустите Запуск_Стимул.bat');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Не удалось скачать архив для Windows';
      showToast(msg, 'error');
    } finally {
      setExportBusy(false);
    }
  }, [showToast]);

  const handlePrint = useCallback(() => {
    setActiveTab('table');
    setTimeout(() => window.print(), 200);
  }, []);

  const handleSaveEditedCriterion = useCallback(
    (updated: CriterionRow) => {
      if (builtInCriterionIds.has(updated.id)) {
        setCriteriaOverrides((prev) => ({ ...prev, [updated.id]: updated }));
      } else {
        setCustomCriteria((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      }
      setEditingCriterion(null);
      showToast(`Критерий ${updated.code} обновлён`);
    },
    [builtInCriterionIds, showToast],
  );

  const handleRestoreCriterionDefault = useCallback(
    (criterionId: string) => {
      setCriteriaOverrides((prev) => {
        const next = { ...prev };
        delete next[criterionId];
        return next;
      });
      showToast('Критерий восстановлен к стандартному виду');
    },
    [showToast],
  );

  const handleHideBuiltIn = useCallback(
    (criterionId: string) => {
      setHiddenCriterionIds((prev) => (prev.includes(criterionId) ? prev : [...prev, criterionId]));
      showToast('Критерий скрыт. Его можно вернуть в режиме администрации.');
    },
    [showToast],
  );

  const handleRestoreHidden = useCallback(
    (criterionId: string) => {
      setHiddenCriterionIds((prev) => prev.filter((id) => id !== criterionId));
      showToast('Критерий возвращён в список');
    },
    [showToast],
  );

  const handleSaveSection = useCallback(
    (sectionId: number, patch: Partial<CriteriaSection>) => {
      setSectionOverrides((prev) => ({
        ...prev,
        [sectionId]: { ...(prev[sectionId] ?? {}), ...patch },
      }));
      showToast(`Раздел ${sectionId} обновлён`);
    },
    [showToast],
  );

  const handleRestoreSectionDefault = useCallback(
    (sectionId: number) => {
      setSectionOverrides((prev) => {
        const next = { ...prev };
        delete next[sectionId];
        return next;
      });
      showToast(`Раздел ${sectionId} восстановлен к стандартным настройкам`);
    },
    [showToast],
  );

  const handleRestoreAllCriteriaDefaults = useCallback(() => {
    setCriteriaOverrides({});
    setHiddenCriterionIds([]);
    setSectionOverrides({});
    showToast('Все стандартные критерии и разделы восстановлены');
  }, [showToast]);

  const handleExportCriteriaConfig = useCallback(() => {
    exportCriteriaConfigJson({
      customCriteria,
      criteriaOverrides,
      hiddenCriterionIds,
      sectionOverrides,
    });
    showToast('Шаблон «Критерии_Стимул_2026.json» скачан');
  }, [customCriteria, criteriaOverrides, hiddenCriterionIds, sectionOverrides, showToast]);

  const handleImportCriteriaConfig = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        if (data.criteriaOverrides && typeof data.criteriaOverrides === 'object') {
          setCriteriaOverrides(data.criteriaOverrides);
        }
        if (Array.isArray(data.hiddenCriterionIds)) {
          setHiddenCriterionIds(data.hiddenCriterionIds);
        }
        if (data.sectionOverrides && typeof data.sectionOverrides === 'object') {
          setSectionOverrides(data.sectionOverrides);
        }
        if (Array.isArray(data.customCriteria)) {
          setCustomCriteria(data.customCriteria);
        }
        showToast('Набор критериев успешно загружен');
      } catch {
        showToast('Файл критериев повреждён или имеет неверный формат', 'error');
      }
    },
    [showToast],
  );

  const handleImportBackup = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        if (data.profile) setProfile(data.profile);
        if (data.scores) setScores(data.scores);
        if (Array.isArray(data.customCriteria)) setCustomCriteria(data.customCriteria);
        if (data.criteriaOverrides && typeof data.criteriaOverrides === 'object') {
          setCriteriaOverrides(data.criteriaOverrides);
        }
        if (Array.isArray(data.hiddenCriterionIds)) {
          setHiddenCriterionIds(data.hiddenCriterionIds);
        }
        if (data.sectionOverrides && typeof data.sectionOverrides === 'object') {
          setSectionOverrides(data.sectionOverrides);
        }
        showToast('Резервная копия успешно восстановлена');
        setExportOpen(false);
      } catch {
        showToast('Файл резервной копии повреждён или имеет неверный формат', 'error');
      }
    },
    [showToast],
  );

  const handleConfirmClearAll = useCallback(async () => {
    await clearAllPortfolioData().catch(() => {});
    setDocuments([]);
    setScores({});
    setCustomCriteria([]);
    setCriteriaOverrides({});
    setHiddenCriterionIds([]);
    setSectionOverrides({});
    setProfile(DEFAULT_PROFILE);
    setConfirmClearOpen(false);
    showToast('Все локальные данные очищены');
  }, [showToast]);

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'criteria', label: 'Критерии и баллы', shortLabel: 'Критерии', icon: ClipboardList },
    { id: 'documents', label: 'Документы', shortLabel: 'Файлы', icon: FileStack },
    { id: 'samples', label: 'Образцы', shortLabel: 'Образцы', icon: FileText },
    { id: 'table', label: 'Итоговая таблица', shortLabel: 'Таблица', icon: Table2 },
  ];

  const hiddenFileQuickRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f7f6] text-[#13262f]">
      {/* Strict 3-Zone Top Bar (desktop) / Compact Android App Bar (mobile) */}
      <header className="no-print sticky top-0 z-30 h-14 md:h-16 pt-safe bg-white/95 backdrop-blur-md border-b border-[#d8e2df] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 md:gap-6">
        {/* Zone 1: Single text wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('criteria');
          }}
          className="text-lg font-bold tracking-tight text-[#13262f] whitespace-nowrap shrink-0"
        >
          Стимул
        </a>

        {/* Zone 2: 4 single-line nav links (desktop) */}
        <nav
          className="hidden md:flex items-center gap-6 text-sm font-medium"
          aria-label="Основная навигация"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                  active
                    ? 'border-[#0f6e6a] text-[#0f6e6a]'
                    : 'border-transparent text-[#5a6f76] hover:text-[#13262f]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Score summary button (mobile/tablet) + primary export action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobileSummaryOpen(true)}
            className="lg:hidden inline-flex items-center gap-1 rounded-xl border border-[#cfe0da] bg-[#f1f6ea] px-3 min-h-[38px] font-mono text-xs font-semibold text-[#13262f] tabular-nums active:scale-[0.98] transition-transform cursor-pointer whitespace-nowrap"
            aria-label="Открыть итоговый расчёт и профиль"
          >
            <span className="text-[#0f6e6a]">{totalTeacherScore.toLocaleString('ru-RU')}</span>
            <span className="text-[#5a6f76]">/{totalMaxPoints}</span>
          </button>

          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="flex items-center gap-1.5 rounded-xl md:rounded-lg bg-[#0f6e6a] px-3.5 md:px-4 min-h-[38px] md:min-h-0 md:py-2 text-xs font-semibold text-white hover:bg-[#0b5855] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Экспорт</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main id="top" className="flex-1 w-full max-w-[1340px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 md:py-6 pb-24 md:pb-6">
        {/* Compact Workspace Heading */}
        <div className="no-print mb-4 md:mb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs text-[#5a6f76]">
              Локальное портфолио педагога · Критерии 2026 года
            </p>
            <h1 className="mt-1 text-xl md:text-2xl font-bold tracking-tight text-[#13262f] text-balance">
              {activeTab === 'criteria' && 'Сбор документов и расчёт баллов'}
              {activeTab === 'documents' && 'Загрузка и распознавание документов'}
              {activeTab === 'samples' && 'Справочник и образцы справок'}
              {activeTab === 'table' && 'Сводная таблица для комиссии'}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={hiddenFileQuickRef}
              type="file"
              multiple
              accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,.csv"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  addFiles(e.target.files);
                  setActiveTab('documents');
                }
                e.target.value = '';
              }}
            />
            {activeTab !== 'documents' && (
              <div className="w-full sm:w-auto space-y-2">
                <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => hiddenFileQuickRef.current?.click()}
                    className="flex items-center justify-center gap-1.5 rounded-xl md:rounded-lg border border-[#d8e2df] bg-white px-3.5 min-h-[44px] md:min-h-0 md:py-2 text-xs font-medium text-[#13262f] hover:border-[#0f6e6a] hover:text-[#0f6e6a] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Upload className="w-4 h-4 md:w-3.5 md:h-3.5" />
                    <span>Добавить файл</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setScannerTargetCriterion(null);
                      setScannerOpen(true);
                    }}
                    className="flex items-center justify-center gap-1.5 rounded-xl md:rounded-lg border border-[#b9d6cf] md:border-[#d8e2df] bg-[#e6f2ee] md:bg-white px-3.5 min-h-[44px] md:min-h-0 md:py-2 text-xs font-semibold md:font-medium text-[#0f6e6a] md:text-[#13262f] hover:border-[#0f6e6a] hover:text-[#0f6e6a] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Camera className="w-4 h-4 md:w-3.5 md:h-3.5" />
                    <span>Скан камерой</span>
                  </button>
                </div>
                <div className="md:hidden">
                  <PWAInstallButton
                    variant="default"
                    isLocalMode={isLocalMode}
                    busy={exportBusy}
                    onDownloadWindows={handleDownloadWindows}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Full-width for summary table, 2-column with sticky rail for other views */}
        {activeTab === 'table' ? (
          <SummaryTableView
            profile={profile}
            sections={effectiveSections}
            criteria={allCriteria}
            scores={scores}
            onUpdateProfile={handleUpdateProfile}
            onSetScore={handleSetScore}
            onExportXlsx={handleExportXlsx}
            onExportZip={handleExportZip}
            onPrint={handlePrint}
          />
        ) : (
          <div className="grid lg:grid-cols-[minmax(0,1fr)_310px] gap-6 items-start">
            <div className="min-w-0">
              {activeTab === 'criteria' && (
                <CriteriaView
                  sections={effectiveSections}
                  criteria={allCriteria}
                  hiddenCriteria={hiddenCriteria}
                  modifiedCriterionIds={modifiedCriterionIds}
                  modifiedSectionIds={modifiedSectionIds}
                  builtInCriterionIds={builtInCriterionIds}
                  scores={scores}
                  documents={documents}
                  adminMode={adminMode}
                  onToggleAdminMode={() => setAdminMode((v) => !v)}
                  onSetScore={handleSetScore}
                  onResetScore={handleResetScore}
                  onOpenSample={(c) => setSampleCriterion(c)}
                  onUploadForCriterion={(criterionId, files) =>
                    addFiles(files, { targetCriterionId: criterionId })
                  }
                  onScanForCriterion={(criterionId) => {
                    setScannerTargetCriterion(criterionId);
                    setScannerOpen(true);
                  }}
                  onOpenDocPreview={(d) => setPreviewDoc(d)}
                  onOpenAddCustom={() => setAddCriterionOpen(true)}
                  onEditCriterion={(c) => setEditingCriterion(c)}
                  onEditSection={(s) => setEditingSection(s)}
                  onHideBuiltIn={handleHideBuiltIn}
                  onRestoreHidden={handleRestoreHidden}
                  onRestoreAllDefaults={handleRestoreAllCriteriaDefaults}
                  onExportCriteriaConfig={handleExportCriteriaConfig}
                  onImportCriteriaConfig={handleImportCriteriaConfig}
                  onDeleteCustom={(id) => {
                    setCustomCriteria((prev) => prev.filter((c) => c.id !== id));
                    handleResetScore(id);
                  }}
                />
              )}

              {activeTab === 'documents' && (
                <DocumentsView
                  documents={documents}
                  criteria={allCriteria}
                  isOnline={isOnline && recognitionAvailable}
                  onAddFiles={(files) => addFiles(files)}
                  onOpenScanner={() => {
                    setScannerTargetCriterion(null);
                    setScannerOpen(true);
                  }}
                  onAnalyzeDocument={handleAnalyzeDocument}
                  onAnalyzeAll={handleAnalyzeAll}
                  onLocalMatch={handleLocalMatch}
                  onApplySuggestion={handleApplySuggestion}
                  onToggleCriterionLink={handleToggleCriterionLink}
                  onPreviewDoc={(d) => setPreviewDoc(d)}
                  onDeleteDoc={handleDeleteDoc}
                />
              )}

              {activeTab === 'samples' && (
                <SamplesView
                  sections={effectiveSections}
                  criteria={allCriteria}
                  documents={documents}
                  profile={profile}
                  onOpenSample={(c) => setSampleCriterion(c)}
                />
              )}
            </div>

            {/* Right Sticky Summary Rail (desktop only; mobile/tablet uses MobileSummarySheet) */}
            <aside className="no-print hidden lg:block lg:sticky lg:top-[84px] space-y-4">
              <div className="rounded-xl border border-[#d8e2df] bg-white p-5">
                <div className="flex items-center justify-between text-xs text-[#5a6f76]">
                  <span className="font-semibold text-[#13262f]">Итоговый расчёт</span>
                  <span>Заполнено: {filledCriteriaCount}/{allCriteria.length}</span>
                </div>

                <div className="mt-3 rounded-lg bg-[#f1f6ea] p-4">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-mono text-3xl font-bold tabular-nums text-[#13262f]">
                      {totalTeacherScore.toLocaleString('ru-RU')}
                    </span>
                    <span className="text-sm text-[#5a6f76] font-mono">/ {totalMaxPoints} баллов</span>
                  </div>
                  <div className="mt-2.5 h-1.5 w-full rounded-full bg-[#dde6d2] overflow-hidden">
                    <div
                      className="h-full bg-[#0f6e6a] transition-all duration-200"
                      style={{ width: `${Math.min(100, totalTeacherScore)}%` }}
                    />
                  </div>
                </div>

                {/* Section breakdown */}
                <div className="mt-4 divide-y divide-[#eef2f1] text-xs">
                  {sectionSummaries.map((s) => (
                    <div key={s.id} className="py-2 flex items-center justify-between gap-2">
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

                <div className="mt-4 pt-3 border-t border-[#eef2f1] grid gap-2">
                  <button
                    type="button"
                    disabled={exportBusy}
                    onClick={handleExportXlsx}
                    className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#0f6e6a] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0b5855] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Скачать Excel (.xlsx)</span>
                  </button>
                  <button
                    type="button"
                    disabled={exportBusy}
                    onClick={handleExportZip}
                    className="w-full flex items-center justify-center gap-2 rounded-lg border border-[#d8e2df] bg-white px-3 py-2 text-xs font-medium text-[#13262f] hover:border-[#0f6e6a] hover:text-[#0f6e6a] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <FolderArchive className="w-3.5 h-3.5" />
                    <span>ZIP с документами</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePrint}
                    className="w-full flex items-center justify-center gap-2 rounded-lg border border-[#d8e2df] bg-white px-3 py-2 text-xs font-medium text-[#13262f] hover:border-[#0f6e6a] hover:text-[#0f6e6a] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Печать / PDF</span>
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-[#d8e2df] bg-white p-5 space-y-3">
                <h2 className="text-xs font-semibold text-[#13262f]">
                  Данные педагога
                </h2>
                <input
                  type="text"
                  value={profile.fullName}
                  onChange={(e) => handleUpdateProfile({ fullName: e.target.value })}
                  placeholder="ФИО учителя"
                  className="w-full rounded-lg border border-[#d8e2df] px-3 py-1.5 text-xs text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
                />
                <input
                  type="text"
                  value={profile.schoolName}
                  onChange={(e) => handleUpdateProfile({ schoolName: e.target.value })}
                  placeholder="Название школы / ОО"
                  className="w-full rounded-lg border border-[#d8e2df] px-3 py-1.5 text-xs text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
                />
                <input
                  type="text"
                  value={profile.subjects}
                  onChange={(e) => handleUpdateProfile({ subjects: e.target.value })}
                  placeholder="Предмет (напр. Математика)"
                  className="w-full rounded-lg border border-[#d8e2df] px-3 py-1.5 text-xs text-[#13262f] focus:border-[#0f6e6a] focus:outline-none"
                />

                <div className="pt-2 border-t border-[#eef2f1] space-y-2">
                  <PWAInstallButton
                    isLocalMode={isLocalMode}
                    busy={exportBusy}
                    onDownloadWindows={handleDownloadWindows}
                  />
                  {(documents.length > 0 || filledCriteriaCount > 0) && (
                    <button
                      type="button"
                      onClick={() => setConfirmClearOpen(true)}
                      className="w-full flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] text-[#5a6f76] hover:text-[#b91c1c] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Очистить локальные данные</span>
                    </button>
                  )}
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>

      <footer className="no-print hidden md:block border-t border-[#e2ebe8] bg-white px-4 py-4 text-center text-xs text-[#5a6f76]">
        Стимул · Сбор подтверждений и формирование сводной таблицы стимулирующих выплат
      </footer>

      {/* Android-style Fixed Bottom Navigation Bar */}
      <nav
        className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#d8e2df] pb-safe"
        aria-label="Нижняя навигация"
      >
        <div className="grid grid-cols-4 h-16 items-center px-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="flex flex-col items-center justify-center h-full min-h-[48px] gap-0.5 cursor-pointer active:scale-[0.95] transition-transform"
              >
                <span
                  className={`relative flex items-center justify-center w-14 h-7 rounded-full transition-colors ${
                    active ? 'bg-[#e6f2ee] text-[#0f6e6a]' : 'text-[#5a6f76]'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {item.id === 'documents' && documents.length > 0 && (
                    <span className="absolute -top-0.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#0f6e6a] text-white font-mono text-[10px] font-semibold flex items-center justify-center tabular-nums">
                      {documents.length > 99 ? '99+' : documents.length}
                    </span>
                  )}
                </span>
                <span
                  className={`text-[11px] leading-tight whitespace-nowrap ${
                    active ? 'font-semibold text-[#0f6e6a]' : 'font-medium text-[#5a6f76]'
                  }`}
                >
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Offline Banner */}
      {!isOnline && (
        <div className="no-print fixed bottom-20 md:bottom-4 left-3 right-3 md:right-auto z-40 rounded-xl md:rounded-lg border border-[#e6cf96] bg-[#fff8e6] px-3.5 py-2 text-xs font-medium text-[#854d0e] shadow-sm">
          Автономный режим — все файлы и расчёты сохраняются локально на устройстве.
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className={`no-print fixed bottom-20 md:bottom-4 left-3 right-3 md:left-auto md:right-4 z-50 md:max-w-sm rounded-xl md:rounded-lg border px-4 py-2.5 text-xs font-medium shadow-md ${
            toast.tone === 'error'
              ? 'border-[#f2d0d0] bg-[#fdf5f5] text-[#991b1b]'
              : 'border-[#cfe0da] bg-[#13262f] text-white'
          }`}
          role="status"
        >
          {toast.text}
        </div>
      )}

      {/* Modals */}
      <CameraScannerModal
        open={scannerOpen}
        onClose={() => {
          setScannerOpen(false);
          setScannerTargetCriterion(null);
        }}
        onCapture={(file) => {
          addFiles([file], { targetCriterionId: scannerTargetCriterion, source: 'camera' });
          setActiveTab('documents');
        }}
      />

      <SampleModal
        criterion={sampleCriterion}
        profile={profile}
        onClose={() => setSampleCriterion(null)}
      />

      <DocumentPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />

      <AddCriterionModal
        open={addCriterionOpen}
        sections={effectiveSections}
        onClose={() => setAddCriterionOpen(false)}
        onAdd={(row) => {
          setCustomCriteria((prev) => [...prev, row]);
          showToast(`Добавлен критерий «${row.criterionTitle}»`);
        }}
      />

      <EditCriterionModal
        criterion={editingCriterion}
        sections={effectiveSections}
        isBuiltIn={editingCriterion ? builtInCriterionIds.has(editingCriterion.id) : false}
        isModified={editingCriterion ? modifiedCriterionIds.has(editingCriterion.id) : false}
        onClose={() => setEditingCriterion(null)}
        onSave={handleSaveEditedCriterion}
        onRestoreDefault={handleRestoreCriterionDefault}
      />

      <EditSectionModal
        section={editingSection}
        isModified={editingSection ? modifiedSectionIds.has(editingSection.id) : false}
        onClose={() => setEditingSection(null)}
        onSave={handleSaveSection}
        onRestoreDefault={handleRestoreSectionDefault}
      />

      <ExportModal
        open={exportOpen}
        docCount={documents.length}
        totalPoints={totalTeacherScore}
        busy={exportBusy}
        isLocalMode={isLocalMode}
        onClose={() => setExportOpen(false)}
        onExportXlsx={handleExportXlsx}
        onExportZip={handleExportZip}
        onDownloadWindows={handleDownloadWindows}
        onPrint={handlePrint}
        onExportBackup={() => {
          exportBackupJson({
            profile,
            scores,
            customCriteria,
            criteriaOverrides,
            hiddenCriterionIds,
            sectionOverrides,
          });
          showToast('Резервная копия JSON скачана');
        }}
        onImportBackup={handleImportBackup}
      />

      <MobileSummarySheet
        open={mobileSummaryOpen}
        totalTeacherScore={totalTeacherScore}
        totalMaxPoints={totalMaxPoints}
        filledCriteriaCount={filledCriteriaCount}
        totalCriteriaCount={allCriteria.length}
        documentsCount={documents.length}
        sectionSummaries={sectionSummaries}
        profile={profile}
        exportBusy={exportBusy}
        isLocalMode={isLocalMode}
        onClose={() => setMobileSummaryOpen(false)}
        onUpdateProfile={handleUpdateProfile}
        onExportXlsx={handleExportXlsx}
        onExportZip={handleExportZip}
        onPrint={handlePrint}
        onDownloadWindows={handleDownloadWindows}
        onRequestClearAll={() => setConfirmClearOpen(true)}
      />

      {confirmClearOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4 no-print"
          role="dialog"
          aria-modal="true"
        >
          <div className="animate-sheet-up w-full sm:max-w-sm rounded-t-3xl sm:rounded-xl border border-[#d8e2df] bg-white p-5 pb-safe">
            <h3 className="text-base font-semibold text-[#13262f]">Очистить все данные?</h3>
            <p className="mt-2 text-xs text-[#5a6f76] leading-relaxed">
              Загруженные файлы, введённые баллы и данные педагога будут удалены из локального хранилища этого браузера.
            </p>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="rounded-lg border border-[#d8e2df] px-3.5 py-2 text-xs font-medium text-[#5a6f76] hover:text-[#13262f] cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={handleConfirmClearAll}
                className="rounded-lg bg-[#b91c1c] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#991b1b] cursor-pointer"
              >
                Удалить всё
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
