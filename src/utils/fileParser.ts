import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import type { CriterionRow, DocumentAnalysisResult, DocumentAnalysisSuggestion } from '../types';

export function getFileExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : '';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

export async function extractTextFromFile(file: Blob, fileName: string): Promise<string> {
  const ext = getFileExtension(fileName);
  try {
    if (ext === 'docx') {
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer });
      return result.value.trim().slice(0, 20000);
    }

    if (ext === 'xlsx' || ext === 'xls' || ext === 'csv') {
      const arrayBuffer = await file.arrayBuffer();
      const wb = XLSX.read(arrayBuffer, { type: 'array' });
      const parts: string[] = [];
      for (const sheetName of wb.SheetNames.slice(0, 5)) {
        const sheet = wb.Sheets[sheetName];
        const csv = XLSX.utils.sheet_to_csv(sheet);
        if (csv.trim()) {
          parts.push(`Лист «${sheetName}»:\n${csv.trim()}`);
        }
      }
      return parts.join('\n\n').slice(0, 20000);
    }

    if (ext === 'txt' || ext === 'md') {
      const text = await file.text();
      return text.trim().slice(0, 20000);
    }

    return '';
  } catch (err) {
    console.warn('Не удалось извлечь текст из файла:', fileName, err);
    return '';
  }
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export async function prepareImageForAnalysis(blob: Blob): Promise<{ base64: string; mimeType: string }> {
  try {
    const imgUrl = URL.createObjectURL(blob);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image load failed'));
      el.src = imgUrl;
    });
    URL.revokeObjectURL(imgUrl);

    const maxSide = 1600;
    let { width, height } = img;
    if (width > maxSide || height > maxSide) {
      const ratio = Math.min(maxSide / width, maxSide / height);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { base64: await blobToBase64(blob), mimeType: blob.type || 'image/jpeg' };
    }
    ctx.drawImage(img, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    const comma = dataUrl.indexOf(',');
    return { base64: dataUrl.slice(comma + 1), mimeType: 'image/jpeg' };
  } catch {
    return { base64: await blobToBase64(blob), mimeType: blob.type || 'image/jpeg' };
  }
}

export function localMatchCriteria(
  fileName: string,
  extractedText: string | undefined,
  criteria: CriterionRow[],
): DocumentAnalysisResult {
  const haystack = `${fileName} ${extractedText ?? ''}`.toLowerCase();
  const matches: Array<{ row: CriterionRow; hits: number; matchedWords: string[] }> = [];

  for (const row of criteria) {
    const matchedWords: string[] = [];
    for (const kw of row.keywords) {
      if (kw && haystack.includes(kw.toLowerCase())) {
        matchedWords.push(kw);
      }
    }
    if (matchedWords.length > 0) {
      matches.push({ row, hits: matchedWords.length, matchedWords });
    }
  }

  matches.sort((a, b) => b.hits - a.hits);

  const suggestions: DocumentAnalysisSuggestion[] = matches.slice(0, 3).map(({ row, hits, matchedWords }) => {
    const topOption = row.scoringOptions.find((o) => o.points > 0);
    const proposed = topOption ? Math.min(row.maxPoints, topOption.points) : 0;
    return {
      criterionId: row.id,
      proposedPoints: proposed,
      confidence: hits >= 2 ? 'medium' : 'low',
      reason: `Найдены совпадения в файле/тексте: ${matchedWords.slice(0, 4).join(', ')}. Проверьте точное значение по условию критерия.`,
    };
  });

  // Detect percentage in text if present
  const pctMatch = haystack.match(/(\d{1,3}(?:[.,]\d)?)\s*%/);
  const dateMatch = haystack.match(/(\d{2}\.\d{2}\.\d{4})/);

  return {
    documentType: inferDocTypeFromText(haystack),
    summary:
      suggestions.length > 0
        ? `Выполнен локальный подбор по названию и тексту файла: найдено ${suggestions.length} подходящих критериев.`
        : 'Локальный подбор не нашёл явных ключевых слов. Нажмите «Распознать документ» при подключении к сети или выберите критерий вручную.',
    extractedDetails: {
      percentage: pctMatch ? `${pctMatch[1]}%` : undefined,
      date: dateMatch ? dateMatch[1] : undefined,
    },
    verificationWarnings: [
      'Выполнен офлайн-подбор по ключевым словам — обязательно сверьте баллы и проверьте наличие подписи и печати.',
    ],
    suggestions,
    analyzedBy: 'local',
    analyzedAt: new Date().toISOString(),
  };
}

function inferDocTypeFromText(text: string): string {
  if (text.includes('диплом')) return 'Диплом';
  if (text.includes('грамот')) return 'Грамота';
  if (text.includes('приказ')) return 'Приказ';
  if (text.includes('протокол')) return 'Протокол';
  if (text.includes('справк')) return 'Справка';
  if (text.includes('сертификат')) return 'Сертификат';
  if (text.includes('служебная')) return 'Служебная записка';
  if (text.includes('удостоверение')) return 'Удостоверение';
  if (text.includes('карта развития')) return 'Индивидуальная карта';
  if (text.includes('публикац') || text.includes('ринц')) return 'Публикация';
  return 'Подтверждающий документ';
}
