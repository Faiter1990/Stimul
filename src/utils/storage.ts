import type {
  CriteriaSection,
  CriterionRow,
  CriterionScoreEntry,
  StoredDocument,
  TeacherProfile,
} from '../types';

const DB_NAME = 'stimul_portfolio_2026';
const DB_VERSION = 1;
const STORE_BLOBS = 'blobs';
const STORE_STATE = 'state';

const STATE_KEY_DOCS = 'documents';
const STATE_KEY_SCORES = 'scores';
const STATE_KEY_PROFILE = 'profile';
const STATE_KEY_CUSTOM_CRITERIA = 'customCriteria';
const STATE_KEY_CRITERIA_OVERRIDES = 'criteriaOverrides';
const STATE_KEY_HIDDEN_CRITERIA = 'hiddenCriterionIds';
const STATE_KEY_SECTION_OVERRIDES = 'sectionOverrides';

export const DEFAULT_PROFILE: TeacherProfile = {
  fullName: '',
  position: 'Учитель',
  schoolName: '',
  periodLabel: '2026 год',
  subjects: '',
  commissionDate: '',
};

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_BLOBS)) {
        db.createObjectStore(STORE_BLOBS);
      }
      if (!db.objectStoreNames.contains(STORE_STATE)) {
        db.createObjectStore(STORE_STATE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function getStateValue<T>(key: string, fallback: T): Promise<T> {
  try {
    const db = await openDB();
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE_STATE, 'readonly');
      const store = tx.objectStore(STORE_STATE);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result !== undefined ? (req.result as T) : fallback);
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(`stimul_${key}`);
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  }
}

async function setStateValue<T>(key: string, value: T): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_STATE, 'readwrite');
      const store = tx.objectStore(STORE_STATE);
      store.put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      localStorage.setItem(`stimul_${key}`, JSON.stringify(value));
    } catch {
      // ignore quota error
    }
  }
}

let persistenceRequested = false;

export function requestPersistentStorage(): void {
  if (persistenceRequested) return;
  persistenceRequested = true;
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      navigator.storage.persist().catch(() => {});
    }
  } catch {
    // ignore unsupported browsers
  }
}

export async function saveBlob(blobKey: string, blob: Blob): Promise<void> {
  requestPersistentStorage();
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_BLOBS, 'readwrite');
    tx.objectStore(STORE_BLOBS).put(blob, blobKey);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getBlob(blobKey: string): Promise<Blob | null> {
  const db = await openDB();
  return await new Promise<Blob | null>((resolve, reject) => {
    const tx = db.transaction(STORE_BLOBS, 'readonly');
    const req = tx.objectStore(STORE_BLOBS).get(blobKey);
    req.onsuccess = () => resolve((req.result as Blob) ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteBlob(blobKey: string): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_BLOBS, 'readwrite');
    tx.objectStore(STORE_BLOBS).delete(blobKey);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export interface PersistedPortfolioState {
  documents: StoredDocument[];
  scores: Record<string, CriterionScoreEntry>;
  profile: TeacherProfile;
  customCriteria: CriterionRow[];
  criteriaOverrides: Record<string, CriterionRow>;
  hiddenCriterionIds: string[];
  sectionOverrides: Record<number, Partial<CriteriaSection>>;
}

export async function loadPortfolioState(): Promise<PersistedPortfolioState> {
  const [
    rawDocuments,
    rawScores,
    profile,
    customCriteria,
    criteriaOverrides,
    hiddenCriterionIds,
    sectionOverrides,
  ] = await Promise.all([
    getStateValue<StoredDocument[]>(STATE_KEY_DOCS, []),
    getStateValue<Record<string, CriterionScoreEntry>>(STATE_KEY_SCORES, {}),
    getStateValue<TeacherProfile>(STATE_KEY_PROFILE, DEFAULT_PROFILE),
    getStateValue<CriterionRow[]>(STATE_KEY_CUSTOM_CRITERIA, []),
    getStateValue<Record<string, CriterionRow>>(STATE_KEY_CRITERIA_OVERRIDES, {}),
    getStateValue<string[]>(STATE_KEY_HIDDEN_CRITERIA, []),
    getStateValue<Record<number, Partial<CriteriaSection>>>(STATE_KEY_SECTION_OVERRIDES, {}),
  ]);

  let scores = rawScores;
  if (rawScores.r50 && !rawScores.r50_1) {
    scores = { ...rawScores, r50_1: rawScores.r50 };
    delete scores.r50;
  }

  const documents = rawDocuments.map((doc) => {
    if (!doc.criterionIds.includes('r50')) return doc;
    const mapped = Array.from(
      new Set(doc.criterionIds.map((id) => (id === 'r50' ? 'r50_1' : id))),
    );
    return { ...doc, criterionIds: mapped };
  });

  return {
    documents,
    scores,
    profile,
    customCriteria,
    criteriaOverrides,
    hiddenCriterionIds,
    sectionOverrides,
  };
}

export function saveDocumentsState(docs: StoredDocument[]): Promise<void> {
  return setStateValue(STATE_KEY_DOCS, docs);
}

export function saveScoresState(scores: Record<string, CriterionScoreEntry>): Promise<void> {
  return setStateValue(STATE_KEY_SCORES, scores);
}

export function saveProfileState(profile: TeacherProfile): Promise<void> {
  return setStateValue(STATE_KEY_PROFILE, profile);
}

export function saveCustomCriteriaState(criteria: CriterionRow[]): Promise<void> {
  return setStateValue(STATE_KEY_CUSTOM_CRITERIA, criteria);
}

export function saveCriteriaOverridesState(overrides: Record<string, CriterionRow>): Promise<void> {
  return setStateValue(STATE_KEY_CRITERIA_OVERRIDES, overrides);
}

export function saveHiddenCriterionIdsState(ids: string[]): Promise<void> {
  return setStateValue(STATE_KEY_HIDDEN_CRITERIA, ids);
}

export function saveSectionOverridesState(
  overrides: Record<number, Partial<CriteriaSection>>,
): Promise<void> {
  return setStateValue(STATE_KEY_SECTION_OVERRIDES, overrides);
}

export async function clearAllPortfolioData(): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_BLOBS, STORE_STATE], 'readwrite');
      tx.objectStore(STORE_BLOBS).clear();
      tx.objectStore(STORE_STATE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    try {
      [
        STATE_KEY_DOCS,
        STATE_KEY_SCORES,
        STATE_KEY_PROFILE,
        STATE_KEY_CUSTOM_CRITERIA,
        STATE_KEY_CRITERIA_OVERRIDES,
        STATE_KEY_HIDDEN_CRITERIA,
        STATE_KEY_SECTION_OVERRIDES,
      ].forEach((k) => localStorage.removeItem(`stimul_${k}`));
    } catch {
      // ignore storage errors
    }
  }
}
