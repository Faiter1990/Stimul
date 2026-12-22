export type ActiveTab = 'criteria' | 'documents' | 'samples' | 'table';

export interface ScoringOption {
  label: string;
  points: number;
  hint?: string;
}

export interface DocumentSample {
  title: string;
  issuer: string;
  recipient?: string;
  numberLine?: string;
  body: string;
  signatoryRole: string;
  sealNote: string;
  checklist: string[];
}

export interface CriterionRow {
  id: string;
  sourceRow: number;
  sectionId: number;
  code: string;
  indicatorGroup: string;
  criterionTitle: string;
  conditionText: string;
  indicatorsText: string;
  limitLabel: string;
  maxPoints: number;
  allowMultiple?: boolean;
  step?: number;
  acceptedDocs: string[];
  explanation: string;
  tips: string;
  keywords: string[];
  scoringOptions: ScoringOption[];
  sample: DocumentSample;
  responsibleRole?: string;
  responsibleName?: string;
  isCustom?: boolean;
}

export interface CriteriaSection {
  id: number;
  title: string;
  shortTitle: string;
  maxPoints: number;
  summary: string;
  defaultResponsibleRole?: string;
}

export type ScoreSource = 'none' | 'suggested' | 'manual';

export interface CriterionScoreEntry {
  teacherScore: number | null;
  commissionScore: number | null;
  source: ScoreSource;
  suggestedScore: number | null;
  suggestedReason?: string;
  note?: string;
  updatedAt: string;
}

export interface StoredDocument {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  ext: string;
  addedAt: string;
  source: 'upload' | 'camera';
  criterionIds: string[];
  extractedText?: string;
  analysis?: DocumentAnalysisResult;
  status: 'new' | 'analyzing' | 'analyzed' | 'local_matched' | 'error';
  errorMessage?: string;
  blobKey: string;
}

export interface DocumentAnalysisSuggestion {
  criterionId: string;
  proposedPoints: number;
  confidence: 'high' | 'medium' | 'low';
  reason: string;
}

export interface DocumentAnalysisResult {
  documentType: string;
  summary: string;
  extractedDetails: {
    teacherName?: string;
    date?: string;
    subjectOrClass?: string;
    level?: string;
    percentage?: string;
    number?: string;
  };
  verificationWarnings: string[];
  suggestions: DocumentAnalysisSuggestion[];
  analyzedBy: 'server' | 'local';
  analyzedAt: string;
}

export interface SectionSignatory {
  role?: string;
  name?: string;
}

export interface TeacherProfile {
  fullName: string;
  position: string;
  schoolName: string;
  periodLabel: string;
  subjects: string;
  commissionDate: string;
  sectionSignatories?: Record<number, SectionSignatory>;
  criterionSignatories?: Record<string, SectionSignatory>;
  showAllItemSignatories?: boolean;
}
