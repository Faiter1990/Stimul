import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import type {
  CriteriaSection,
  CriterionRow,
  CriterionScoreEntry,
  StoredDocument,
  TeacherProfile,
} from '../types';
import { getBlob } from './storage';
import { formatBytes } from './fileParser';

function sanitizeFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, '_').trim() || 'Файл';
}

function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function buildSummaryXlsxBuffer(
  profile: TeacherProfile,
  sections: CriteriaSection[],
  criteria: CriterionRow[],
  scores: Record<string, CriterionScoreEntry>,
  docs: StoredDocument[],
): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Стимул';
  wb.created = new Date();

  const ws = wb.addWorksheet('Критерии 2026', {
    views: [{ state: 'frozen', ySplit: 5, showGridLines: true }],
    pageSetup: {
      paperSize: 9, // A4
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      printTitlesRow: '5:5',
      margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
    },
  });

  ws.columns = [
    { key: 'code', width: 10 },
    { key: 'group', width: 25 },
    { key: 'title', width: 28 },
    { key: 'condition', width: 32 },
    { key: 'indicators', width: 31 },
    { key: 'limit', width: 12 },
    { key: 'teacher', width: 12 },
    { key: 'commission', width: 12 },
  ];

  const thinBorder: Partial<ExcelJS.Borders> = {
    top: { style: 'thin', color: { argb: 'FF9BB4AE' } },
    left: { style: 'thin', color: { argb: 'FF9BB4AE' } },
    bottom: { style: 'thin', color: { argb: 'FF9BB4AE' } },
    right: { style: 'thin', color: { argb: 'FF9BB4AE' } },
  };

  const softCellBorder: Partial<ExcelJS.Borders> = {
    top: { style: 'thin', color: { argb: 'FFCFD9D6' } },
    left: { style: 'thin', color: { argb: 'FFCFD9D6' } },
    bottom: { style: 'thin', color: { argb: 'FFCFD9D6' } },
    right: { style: 'thin', color: { argb: 'FFCFD9D6' } },
  };

  const groupDividerBorder: Partial<ExcelJS.Borders> = {
    top: { style: 'thin', color: { argb: 'FFCFD9D6' } },
    left: { style: 'thin', color: { argb: 'FFCFD9D6' } },
    bottom: { style: 'thin', color: { argb: 'FF8FA9A3' } },
    right: { style: 'thin', color: { argb: 'FFCFD9D6' } },
  };

  // Eyebrow
  const eyeRow = ws.addRow(['ОЦЕНОЧНЫЙ ЛИСТ ПЕДАГОГИЧЕСКОГО РАБОТНИКА']);
  ws.mergeCells(eyeRow.number, 1, eyeRow.number, 8);
  eyeRow.font = { name: 'Arial', size: 8, bold: true, color: { argb: 'FF0F6E6A' } };
  eyeRow.alignment = { horizontal: 'center', vertical: 'bottom' };
  eyeRow.height = 14;

  // Title
  const titleRow = ws.addRow([
    `Показатели и критерии оценки эффективности и результативности профессиональной деятельности учителей за ${profile.periodLabel || '2026 год'}`,
  ]);
  ws.mergeCells(titleRow.number, 1, titleRow.number, 8);
  titleRow.font = { name: 'Arial', size: 11.5, bold: true, color: { argb: 'FF13262F' } };
  titleRow.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  titleRow.height = 28;

  // Profile metadata row (structured cells)
  const metaRow = ws.addRow([
    `ФИО: ${profile.fullName || '___________________________'}`,
    '',
    '',
    `ОО: ${profile.schoolName || '___________________________'}`,
    '',
    `Предмет: ${profile.subjects || '__________________'}`,
    '',
    '',
  ]);
  ws.mergeCells(metaRow.number, 1, metaRow.number, 3);
  ws.mergeCells(metaRow.number, 4, metaRow.number, 5);
  ws.mergeCells(metaRow.number, 6, metaRow.number, 8);
  metaRow.font = { name: 'Arial', size: 9, color: { argb: 'FF13262F' } };
  metaRow.height = 20;
  metaRow.eachCell((c) => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF7FAF9' } };
    c.border = {
      top: { style: 'thin', color: { argb: 'FFDCE6E3' } },
      bottom: { style: 'thin', color: { argb: 'FFDCE6E3' } },
      left: { style: 'thin', color: { argb: 'FFDCE6E3' } },
      right: { style: 'thin', color: { argb: 'FFDCE6E3' } },
    };
    c.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
  });

  const spacerRow = ws.addRow([]);
  spacerRow.height = 6;

  // Table header (row 5)
  const headerRow = ws.addRow([
    '№ пп',
    'Наименование показателя',
    'Наименование критерия',
    'Условия получения выплаты',
    'Индикаторы показателя',
    'Макс. балл',
    'Учитель',
    'Комиссия',
  ]);
  headerRow.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  headerRow.height = 30;
  headerRow.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F6E6A' } };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF0B5855' } },
      bottom: { style: 'medium', color: { argb: 'FF0B5855' } },
      left: { style: 'thin', color: { argb: 'FF2E8581' } },
      right: { style: 'thin', color: { argb: 'FF2E8581' } },
    };
  });

  const sectionTotalRefsTeacher: string[] = [];
  const sectionTotalRefsCommission: string[] = [];

  for (const section of sections) {
    const sectionItems = criteria.filter((c) => c.sectionId === section.id);
    if (sectionItems.length === 0) continue;

    const secRow = ws.addRow([section.title]);
    ws.mergeCells(secRow.number, 1, secRow.number, 8);
    secRow.font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FF0D3B3E' } };
    secRow.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true, indent: 1 };
    secRow.height = 23;
    secRow.eachCell((cell, colNumber) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE3EFEC' } };
      cell.border = {
        ...thinBorder,
        left: colNumber === 1 ? { style: 'thick', color: { argb: 'FF0F6E6A' } } : thinBorder.left,
      };
    });

    const firstDataRow = ws.rowCount + 1;
    let lastDataRow = firstDataRow;

    // Group consecutive identical indicatorGroup rows to merge Column B
    let i = 0;
    let groupIdx = 0;
    while (i < sectionItems.length) {
      const grpText = sectionItems[i].indicatorGroup.trim();
      let j = i + 1;
      while (j < sectionItems.length && sectionItems[j].indicatorGroup.trim() === grpText) {
        j += 1;
      }
      let mergeStartRow: number | null = null;
      let mergeEndRow = 0;
      const flushGroupMerge = () => {
        if (mergeStartRow !== null && mergeEndRow > mergeStartRow) {
          ws.mergeCells(mergeStartRow, 2, mergeEndRow, 2);
          const mergedCell = ws.getCell(mergeStartRow, 2);
          mergedCell.alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
          mergedCell.border = groupDividerBorder;
          mergedCell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: groupIdx % 2 === 1 ? 'FFF6FAF9' : 'FFFFFFFF' },
          };
        }
        mergeStartRow = null;
      };

      for (let k = i; k < j; k += 1) {
        const item = sectionItems[k];
        const isGroupEnd = k === j - 1;
        const sc = scores[item.id];
        const teacherVal = sc?.teacherScore ?? 0;
        const commissionVal = sc?.commissionScore;
        const hasScore = teacherVal > 0;
        const rowBgArgb = hasScore
          ? 'FFF1F9F6'
          : groupIdx % 2 === 1
            ? 'FFFAFCFB'
            : 'FFFFFFFF';

        const customItemSig = profile.criterionSignatories?.[item.id];
        const itemSigRole =
          customItemSig?.role !== undefined ? customItemSig.role : (item.responsibleRole ?? '');
        const itemSigName =
          customItemSig?.name !== undefined ? customItemSig.name : (item.responsibleName ?? '');
        const showItemSig =
          Boolean(profile.showAllItemSignatories) ||
          Boolean(customItemSig || item.responsibleRole || item.responsibleName);

        const row = ws.addRow([
          item.code,
          mergeStartRow === null ? item.indicatorGroup : '',
          item.criterionTitle,
          item.conditionText,
          item.indicatorsText,
          item.limitLabel,
          teacherVal,
          commissionVal !== null && commissionVal !== undefined ? commissionVal : '',
        ]);
        if (mergeStartRow === null) mergeStartRow = row.number;
        mergeEndRow = row.number;

        row.font = { name: 'Arial', size: 8.5, color: { argb: 'FF13262F' } };
        row.eachCell((cell, colNumber) => {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: {
              argb:
                colNumber === 2
                  ? groupIdx % 2 === 1
                    ? 'FFF6FAF9'
                    : 'FFFFFFFF'
                  : rowBgArgb,
            },
          };
          cell.border = isGroupEnd || showItemSig ? groupDividerBorder : softCellBorder;
          if (colNumber === 1) {
            cell.alignment = { horizontal: 'center', vertical: 'top', wrapText: false };
            cell.font = {
              name: 'Arial',
              size: 8.5,
              bold: true,
              color: { argb: hasScore ? 'FF0F6E6A' : 'FF3C535A' },
            };
          } else if (colNumber === 6) {
            cell.alignment = { horizontal: 'center', vertical: 'top', wrapText: true };
            cell.font = { name: 'Arial', size: 8, color: { argb: 'FF455C63' } };
          } else if (colNumber === 7 || colNumber === 8) {
            cell.alignment = { horizontal: 'center', vertical: 'middle' };
            cell.numFmt = 'General';
            if (colNumber === 7 && hasScore) {
              cell.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FF0F6E6A' } };
            }
          } else if (colNumber === 3) {
            cell.alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
            cell.font = { name: 'Arial', size: 8.5, bold: true, color: { argb: 'FF13262F' } };
          } else {
            cell.alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
          }
        });

        const maxLen = Math.max(
          item.criterionTitle.length / 26,
          item.conditionText.length / 30,
          item.indicatorsText.length / 29,
          item.indicatorsText.split('\n').length + 0.4,
          j - i === 1 ? item.indicatorGroup.length / 24 : 2,
        );
        row.height = Math.max(24, Math.min(132, maxLen * 11.8));
        lastDataRow = row.number;

        if (showItemSig) {
          flushGroupMerge();
          const roleText = itemSigRole.trim() || 'Подтверждающий сотрудник / учитель';
          const nameText = itemSigName.trim() || '______________________';
          const itemSigRow = ws.addRow([
            `↳ Подтверждение п. ${item.code} (${roleText}):   ФИО: ${nameText}      Подпись: ____________      Дата: «___» _______`,
          ]);
          ws.mergeCells(itemSigRow.number, 1, itemSigRow.number, 8);
          itemSigRow.font = { name: 'Arial', size: 7.5, color: { argb: 'FF3D5259' } };
          itemSigRow.height = 17;
          itemSigRow.eachCell((cell) => {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFCFDFD' } };
            cell.border = isGroupEnd ? groupDividerBorder : softCellBorder;
            cell.alignment = { horizontal: 'left', vertical: 'middle', indent: 2 };
          });
          lastDataRow = itemSigRow.number;
        }
      }

      flushGroupMerge();
      groupIdx += 1;
      i = j;
    }

    const totalRow = ws.addRow([
      `Итого по разделу ${section.id} (${section.shortTitle}):`,
      '',
      '',
      '',
      '',
      section.maxPoints,
      { formula: `MIN(${section.maxPoints},SUM(G${firstDataRow}:G${lastDataRow}))` },
      { formula: `MIN(${section.maxPoints},SUM(H${firstDataRow}:H${lastDataRow}))` },
    ]);
    ws.mergeCells(totalRow.number, 1, totalRow.number, 5);
    totalRow.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FF28414A' } };
    totalRow.height = 21;
    totalRow.eachCell((cell, colNumber) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF4F3' } };
      cell.border = thinBorder;
      cell.alignment = {
        horizontal: colNumber === 1 ? 'right' : 'center',
        vertical: 'middle',
      };
      if (colNumber === 7) {
        cell.font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FF0F6E6A' } };
      }
      if (colNumber >= 7) cell.numFmt = 'General';
    });
    sectionTotalRefsTeacher.push(`G${totalRow.number}`);
    sectionTotalRefsCommission.push(`H${totalRow.number}`);

    // Per-section confirming employee signature row
    const customSig = profile.sectionSignatories?.[section.id];
    const sigRole =
      customSig?.role !== undefined
        ? customSig.role || 'Ответственный сотрудник'
        : section.defaultResponsibleRole || 'Ответственный сотрудник';
    const sigName = customSig?.name?.trim() || '______________________';
    const signOffRow = ws.addRow([
      `Подтверждение раздела ${section.id} (${sigRole}):   ФИО: ${sigName}      Подпись: _______________      Дата: «___» _______ 2026 г.`,
    ]);
    ws.mergeCells(signOffRow.number, 1, signOffRow.number, 8);
    signOffRow.font = { name: 'Arial', size: 8, color: { argb: 'FF28414A' } };
    signOffRow.height = 20;
    signOffRow.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFAFCFB' } };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFB9C7C3' } },
        bottom: { style: 'thin', color: { argb: 'FF8FA9A3' } },
        left: { style: 'thin', color: { argb: 'FF9BB4AE' } },
        right: { style: 'thin', color: { argb: 'FF9BB4AE' } },
      };
      cell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
    });
  }

  // Grand total row
  const totalMax = sections.reduce((s, sec) => s + sec.maxPoints, 0) || 100;
  const grandRow = ws.addRow([
    `ИТОГО ПО ВСЕМ РАЗДЕЛАМ (макс. ${totalMax} баллов):`,
    '',
    '',
    '',
    '',
    totalMax,
    { formula: `MIN(${totalMax},SUM(${sectionTotalRefsTeacher.join(',')}))` },
    { formula: `MIN(${totalMax},SUM(${sectionTotalRefsCommission.join(',')}))` },
  ]);
  ws.mergeCells(grandRow.number, 1, grandRow.number, 5);
  grandRow.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF13262F' } };
  grandRow.height = 26;
  grandRow.eachCell((cell, colNumber) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE3EFDA' } };
    cell.border = {
      top: { style: 'medium', color: { argb: 'FF0F6E6A' } },
      bottom: { style: 'double', color: { argb: 'FF0F6E6A' } },
      left: { style: 'thin', color: { argb: 'FF7B9A84' } },
      right: { style: 'thin', color: { argb: 'FF7B9A84' } },
    };
    cell.alignment = {
      horizontal: colNumber === 1 ? 'right' : 'center',
      vertical: 'middle',
    };
    if (colNumber === 7) {
      cell.font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FF0F6E6A' } };
    }
    if (colNumber >= 7) cell.numFmt = 'General';
  });

  ws.addRow([]);
  const sig1 = ws.addRow([`Максимальное количество баллов по всем направлениям — ${totalMax} баллов.`]);
  ws.mergeCells(sig1.number, 1, sig1.number, 8);
  sig1.font = { name: 'Arial', size: 8.5, italic: true, color: { argb: 'FF5A6F76' } };

  const sig2 = ws.addRow([
    `Педагогический работник: ${profile.fullName || '___________________________'}   / подпись: _____________ /   Баллы: _______`,
  ]);
  ws.mergeCells(sig2.number, 1, sig2.number, 8);
  sig2.font = { name: 'Arial', size: 9.5, color: { argb: 'FF13262F' } };
  sig2.height = 22;

  const sig3 = ws.addRow([
    'Председатель / комиссия: ___________________________________   / подпись: _____________ /   Баллы: _______',
  ]);
  ws.mergeCells(sig3.number, 1, sig3.number, 8);
  sig3.font = { name: 'Arial', size: 9.5, color: { argb: 'FF13262F' } };
  sig3.height = 22;

  const sig4 = ws.addRow([
    `Ознакомлен: ___________________________ (подпись учителя)   Дата: ${profile.commissionDate || '«___» ________ 2026 г.'}`,
  ]);
  ws.mergeCells(sig4.number, 1, sig4.number, 8);
  sig4.font = { name: 'Arial', size: 9.5, color: { argb: 'FF13262F' } };
  sig4.height = 22;

  // Sheet 2: Registry of attached documents
  const wsDocs = wb.addWorksheet('Реестр документов', {
    views: [{ state: 'frozen', ySplit: 1 }],
    pageSetup: {
      paperSize: 9,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      printTitlesRow: '1:1',
    },
  });
  wsDocs.columns = [
    { header: '№', width: 6 },
    { header: 'Файл', width: 34 },
    { header: 'Тип документа', width: 22 },
    { header: 'Размер', width: 12 },
    { header: 'Критерии', width: 28 },
    { header: 'Предложено / Примечание', width: 42 },
  ];
  wsDocs.autoFilter = 'A1:F1';
  const dh = wsDocs.getRow(1);
  dh.font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } };
  dh.height = 26;
  dh.eachCell((c) => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F6E6A' } };
    c.border = {
      top: { style: 'thin', color: { argb: 'FF0B5855' } },
      bottom: { style: 'medium', color: { argb: 'FF0B5855' } },
      left: { style: 'thin', color: { argb: 'FF2E8581' } },
      right: { style: 'thin', color: { argb: 'FF2E8581' } },
    };
    c.alignment = { horizontal: 'center', vertical: 'middle' };
  });

  const critMap = new Map(criteria.map((c) => [c.id, c]));
  docs.forEach((doc, idx) => {
    const critCodes = doc.criterionIds
      .map((id) => critMap.get(id))
      .filter(Boolean)
      .map((c) => `${c!.code} ${c!.criterionTitle.slice(0, 28)}`)
      .join('; ');
    const r = wsDocs.addRow([
      idx + 1,
      doc.name,
      doc.analysis?.documentType || doc.ext.toUpperCase(),
      formatBytes(doc.size),
      critCodes || 'Не привязан',
      doc.analysis?.summary || '',
    ]);
    r.font = { name: 'Arial', size: 9, color: { argb: 'FF13262F' } };
    r.alignment = { vertical: 'top', wrapText: true };
    r.eachCell((c, colNumber) => {
      c.border = softCellBorder;
      c.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: idx % 2 === 1 ? 'FFFAFCFB' : 'FFFFFFFF' },
      };
      if (colNumber === 1 || colNumber === 4) {
        c.alignment = { horizontal: 'center', vertical: 'top' };
      }
    });
    r.height = Math.max(20, Math.min(72, Math.max(critCodes.length / 26, (doc.analysis?.summary?.length ?? 0) / 40) * 12.5));
  });

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

export async function exportSummaryXlsx(
  profile: TeacherProfile,
  sections: CriteriaSection[],
  criteria: CriterionRow[],
  scores: Record<string, CriterionScoreEntry>,
  docs: StoredDocument[],
): Promise<void> {
  const buf = await buildSummaryXlsxBuffer(profile, sections, criteria, scores, docs);
  const blob = new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const suffix = profile.fullName ? `_${sanitizeFileName(profile.fullName)}` : '';
  triggerDownload(blob, `Стимулирующие_2026${suffix}.xlsx`);
}

export async function exportFullZipArchive(
  profile: TeacherProfile,
  sections: CriteriaSection[],
  criteria: CriterionRow[],
  scores: Record<string, CriterionScoreEntry>,
  docs: StoredDocument[],
): Promise<void> {
  const zip = new JSZip();
  const xlsxBuf = await buildSummaryXlsxBuffer(profile, sections, criteria, scores, docs);
  zip.file('Сводная_таблица_2026.xlsx', xlsxBuf);

  const sectionMap = new Map(sections.map((s) => [s.id, s]));
  const critMap = new Map(criteria.map((c) => [c.id, c]));

  for (const doc of docs) {
    const blob = await getBlob(doc.blobKey);
    if (!blob) continue;
    const firstCrit = doc.criterionIds.map((id) => critMap.get(id)).find(Boolean);
    const sec = firstCrit ? sectionMap.get(firstCrit.sectionId) : null;
    const folderName = sec
      ? `${sec.id}. ${sanitizeFileName(sec.shortTitle)}`
      : 'Без категории';
    const subPrefix = firstCrit ? `${sanitizeFileName(firstCrit.code)}_` : '';
    zip.file(`Документы/${folderName}/${subPrefix}${sanitizeFileName(doc.name)}`, blob);
  }

  const out = await zip.generateAsync({ type: 'blob' });
  const suffix = profile.fullName ? `_${sanitizeFileName(profile.fullName)}` : '';
  triggerDownload(out, `Портфолио_2026${suffix}.zip`);
}

export function exportSampleDoc(criterion: CriterionRow, profile: TeacherProfile): void {
  const sample = criterion.sample;
  const fill = (text: string) =>
    text
      .replaceAll('[ФИО учителя]', profile.fullName || '[ФИО учителя]')
      .replaceAll('[Наименование образовательной организации]', profile.schoolName || '[Наименование образовательной организации]')
      .replaceAll('[предмет]', profile.subjects || '[предмет]');

  const bodyHtml = fill(sample.body)
    .split('\n')
    .map((line) => (line.trim() ? `<p style="margin:0 0 8pt 0;">${line}</p>` : '<br/>'))
    .join('');

  const html = `<!doctype html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="ru">
<head>
<meta charset="utf-8">
<title>${sample.title}</title>
<style>
  body { font-family: "Times New Roman", serif; font-size: 12pt; line-height: 1.45; margin: 20mm; color: #111; }
  .issuer { text-align: center; font-weight: bold; margin-bottom: 12pt; }
  .recipient { text-align: right; margin-bottom: 14pt; }
  .title { text-align: center; font-size: 13pt; font-weight: bold; margin: 14pt 0 8pt; }
  .numline { text-align: center; font-size: 11pt; margin-bottom: 16pt; color: #333; }
  .sig { margin-top: 28pt; font-size: 11.5pt; }
  .seal { margin-top: 10pt; font-size: 10.5pt; color: #444; }
  .note { margin-top: 28pt; border-top: 1px solid #bbb; padding-top: 8pt; font-size: 9.5pt; color: #555; }
</style>
</head>
<body>
  <div class="issuer">${fill(sample.issuer)}</div>
  ${sample.recipient ? `<div class="recipient">${fill(sample.recipient)}</div>` : ''}
  <div class="title">${sample.title}</div>
  ${sample.numberLine ? `<div class="numline">${fill(sample.numberLine)}</div>` : ''}
  <div>${bodyHtml}</div>
  <div class="sig">${fill(sample.signatoryRole)}</div>
  <div class="seal">${sample.sealNote}</div>
  <div class="note"><strong>Образец к критерию ${criterion.code}</strong>: ${criterion.criterionTitle}. Замените текст в квадратных скобках [ ] фактическими данными, распечатайте и подпишите.</div>
</body>
</html>`;

  const blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' });
  triggerDownload(blob, `Образец_${sanitizeFileName(criterion.code)}.doc`);
}

export function exportBackupJson(data: {
  profile: TeacherProfile;
  scores: Record<string, CriterionScoreEntry>;
  customCriteria: CriterionRow[];
  criteriaOverrides?: Record<string, CriterionRow>;
  hiddenCriterionIds?: string[];
  sectionOverrides?: Record<number, Partial<CriteriaSection>>;
}): void {
  const payload = JSON.stringify(
    { app: 'Стимул', version: 2, exportedAt: new Date().toISOString(), ...data },
    null,
    2,
  );
  const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
  const suffix = data.profile.fullName ? `_${sanitizeFileName(data.profile.fullName)}` : '';
  triggerDownload(blob, `Бэкап_Стимул_2026${suffix}.json`);
}

export function exportCriteriaConfigJson(data: {
  customCriteria: CriterionRow[];
  criteriaOverrides: Record<string, CriterionRow>;
  hiddenCriterionIds: string[];
  sectionOverrides: Record<number, Partial<CriteriaSection>>;
}): void {
  const payload = JSON.stringify(
    {
      app: 'Стимул',
      type: 'criteria_config',
      version: 1,
      exportedAt: new Date().toISOString(),
      ...data,
    },
    null,
    2,
  );
  const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
  triggerDownload(blob, 'Критерии_Стимул_2026.json');
}

export async function downloadWindowsLocalBundle(): Promise<void> {
  const response = await fetch('/api/download-windows-bundle');
  if (!response.ok) {
    let msg = 'Не удалось скачать архив для Windows.';
    try {
      const data = await response.json();
      if (data?.error) msg = String(data.error);
    } catch {
      // ignore json parse error
    }
    throw new Error(msg);
  }
  const blob = await response.blob();
  triggerDownload(blob, 'Стимул_для_Windows.zip');
}

