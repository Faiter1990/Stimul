import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import JSZip from 'jszip';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '20mb' }));

interface CriteriaSummaryItem {
  id: string;
  code: string;
  sectionId: number;
  title: string;
  condition: string;
  indicators: string;
  maxPoints: number;
}

interface AnalyzeRequestBody {
  fileName: string;
  mimeType: string;
  base64Data?: string;
  extractedText?: string;
  criteriaCatalog: CriteriaSummaryItem[];
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    recognitionAvailable: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
});

app.post('/api/analyze-document', async (req, res) => {
  try {
    const body = req.body as AnalyzeRequestBody;
    if (!body || !body.fileName || !Array.isArray(body.criteriaCatalog)) {
      res.status(400).json({ error: 'Некорректные данные запроса для распознавания документа.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Сервис распознавания не настроен на сервере. Вы можете воспользоваться локальным подбором или внести баллы вручную.',
      });
      return;
    }

    const catalogText = body.criteriaCatalog
      .map(
        (c) =>
          `[${c.id}] Раздел ${c.sectionId} | Код ${c.code} | ${c.title}\nУсловие: ${c.condition}\nИндикаторы: ${c.indicators.replace(/\n/g, '; ')}\nМакс. балл: ${c.maxPoints}`,
      )
      .join('\n\n');

    const systemInstruction = `Ты — методический эксперт школьной комиссии по распределению стимулирующих выплат педагогам РФ (2026 год).
Твоя задача: внимательно изучить загруженный документ (фото/скан, PDF или извлечённый текст DOCX/XLSX), определить тип документа, извлечь ключевые реквизиты и предложить подходящие критерии и предварительные баллы строго по предоставленному перечню критериев.

Правила:
1. Отвечай ТОЛЬКО на русском языке.
2. Используй ТОЛЬКО идентификаторы критериев (criterionId) из предоставленного списка (например, "r8", "r24", "r44").
3. Предлагаемые баллы (proposedPoints) должны строго соответствовать индикаторам критерия и НЕ превышать его maxPoints.
4. Если документ подходит к нескольким критериям (например, общая справка администрации закрывает и 1.2, и 1.5), верни все подходящие позиции.
5. Обязательно укажи в verificationWarnings всё, что стоит перепроверить учителю (например: отсутствие печати/подписи, неразборчивая дата, не указан процент или уровень мероприятия, год старше отчётного, или если это лишь шаблон).
6. Если документ не относится ни к одному критерию, верни пустой массив suggestions и честно объясни это в summary.`;

    const promptText = `Имя файла: ${body.fileName}
MIME-тип: ${body.mimeType}
${body.extractedText ? `\nИзвлечённый текст из файла:\n${body.extractedText.slice(0, 14000)}\n` : ''}
Список официальных критериев оценки (2026 год):
${catalogText}

Проанализируй документ и верни структурированный JSON.`;

    const inputBlocks: Array<
      | { type: 'text'; text: string }
      | { type: 'image'; mime_type: string; data: string }
      | { type: 'document'; mime_type: string; data: string }
    > = [];

    if (body.base64Data && body.mimeType.startsWith('image/')) {
      const supportedImg = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'].includes(
        body.mimeType,
      )
        ? body.mimeType
        : 'image/jpeg';
      inputBlocks.push({
        type: 'image',
        mime_type: supportedImg,
        data: body.base64Data,
      });
    } else if (body.base64Data && body.mimeType === 'application/pdf') {
      inputBlocks.push({
        type: 'document',
        mime_type: 'application/pdf',
        data: body.base64Data,
      });
    }

    inputBlocks.push({ type: 'text', text: promptText });

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input: inputBlocks,
      store: false,
      generation_config: {
        thinking_level: 'low',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            documentType: {
              type: 'string',
              description: 'Тип документа по-русски (например: Справка завуча, Приказ, Диплом, Протокол, Удостоверение ГТО, Скриншот статистики)',
            },
            summary: {
              type: 'string',
              description: 'Краткое описание содержания документа (1–3 предложения).',
            },
            extractedDetails: {
              type: 'object',
              properties: {
                teacherName: { type: 'string' },
                date: { type: 'string' },
                subjectOrClass: { type: 'string' },
                level: { type: 'string' },
                percentage: { type: 'string' },
                number: { type: 'string' },
              },
            },
            verificationWarnings: {
              type: 'array',
              items: { type: 'string' },
              description: 'Что необходимо проверить педагогу (печать, подпись, дата, % и т.д.).',
            },
            suggestions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  criterionId: { type: 'string' },
                  proposedPoints: { type: 'number' },
                  confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
                  reason: { type: 'string' },
                },
                required: ['criterionId', 'proposedPoints', 'confidence', 'reason'],
              },
            },
          },
          required: ['documentType', 'summary', 'extractedDetails', 'verificationWarnings', 'suggestions'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Не удалось получить ответ от модуля распознавания. Попробуйте ещё раз.' });
      return;
    }

    const parsed = JSON.parse(rawText);
    const maxMap = new Map(body.criteriaCatalog.map((c) => [c.id, c.maxPoints]));
    const sanitizedSuggestions = Array.isArray(parsed.suggestions)
      ? parsed.suggestions
          .filter((s: { criterionId?: string }) => s && typeof s.criterionId === 'string' && maxMap.has(s.criterionId))
          .map((s: { criterionId: string; proposedPoints: number; confidence: string; reason: string }) => {
            const cap = maxMap.get(s.criterionId) ?? 10;
            const pts = Math.max(0, Math.min(cap, Number(s.proposedPoints) || 0));
            return {
              criterionId: s.criterionId,
              proposedPoints: Math.round(pts * 10) / 10,
              confidence: s.confidence === 'high' || s.confidence === 'low' ? s.confidence : 'medium',
              reason: String(s.reason || ''),
            };
          })
      : [];

    res.json({
      documentType: String(parsed.documentType || 'Документ'),
      summary: String(parsed.summary || ''),
      extractedDetails: parsed.extractedDetails || {},
      verificationWarnings: Array.isArray(parsed.verificationWarnings)
        ? parsed.verificationWarnings.map((w: unknown) => String(w))
        : [],
      suggestions: sanitizedSuggestions,
      analyzedBy: 'server',
      analyzedAt: new Date().toISOString(),
    });
  } catch (err: unknown) {
    console.error('Document analysis error:', err);
    const message = err instanceof Error ? err.message : 'Неизвестная ошибка';
    if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
      res.status(429).json({ error: 'Превышен лимит запросов. Повторите попытку через минуту.' });
      return;
    }
    if (message.includes('API_KEY') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
      res.status(403).json({ error: 'Сервис распознавания временно недоступен. Проверьте настройки ключа API.' });
      return;
    }
    res.status(500).json({ error: `Ошибка при обработке документа: ${message}` });
  }
});

function addDirectoryToZip(zip: JSZip, dirPath: string, zipPrefix: string) {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    const relPath = zipPrefix ? `${zipPrefix}/${entry.name}` : entry.name;
    // Skip raw media attachment folder not needed by the built app
    if (relPath === 'app/assets/aistudio' || entry.name === 'aistudio') continue;
    if (entry.isDirectory()) {
      addDirectoryToZip(zip, fullPath, relPath);
    } else if (entry.isFile()) {
      zip.file(relPath, fs.readFileSync(fullPath));
    }
  }
}

function toCRLF(text: string): string {
  return text.replace(/\r?\n/g, '\r\n');
}

app.get('/api/download-windows-bundle', async (_req, res) => {
  try {
    const distPath = path.resolve(__dirname, 'dist');
    const indexPath = path.join(distPath, 'index.html');
    if (!fs.existsSync(indexPath)) {
      res.status(503).json({
        error: 'Локальная сборка ещё не подготовлена. Повторите попытку через минуту или выполните сборку.',
      });
      return;
    }

    const ps1SourcePath = path.resolve(__dirname, 'windows', 'server.ps1');
    if (!fs.existsSync(ps1SourcePath)) {
      res.status(500).json({ error: 'Не найден шаблон запуска для Windows.' });
      return;
    }

    const zip = new JSZip();
    addDirectoryToZip(zip, distPath, 'app');

    // UTF-8 BOM + CRLF so Windows PowerShell 5.1 parses Cyrillic cleanly
    const ps1Raw = fs.readFileSync(ps1SourcePath, 'utf-8').replace(/^\uFEFF/, '');
    zip.file('server.ps1', `\uFEFF${toCRLF(ps1Raw)}`);

    // No BOM for .bat files (cmd.exe rejects BOM before @echo off)
    const startBat = toCRLF(
      [
        '@echo off',
        'chcp 65001 >nul',
        'title Stimul - Local Windows App',
        'powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1" -RootDir "%~dp0app"',
        'if errorlevel 1 pause',
      ].join('\n'),
    );
    zip.file('Запуск_Стимул.bat', startBat);

    const shortcutBat = toCRLF(
      [
        '@echo off',
        'chcp 65001 >nul',
        'powershell -NoProfile -ExecutionPolicy Bypass -Command "$ws = New-Object -ComObject WScript.Shell; $d = [Environment]::GetFolderPath(\'Desktop\'); $s = $ws.CreateShortcut((Join-Path $d \'Стимул.lnk\')); $s.TargetPath = (Join-Path \'%~dp0\' \'Запуск_Стимул.bat\'); $s.WorkingDirectory = \'%~dp0\'; $s.Description = \'Стимул — учёт стимулирующих выплат\'; $s.Save(); Write-Host \'Ярлык создан на рабочем столе!\' -ForegroundColor Green"',
        'pause',
      ].join('\n'),
    );
    zip.file('Создать_ярлык.bat', shortcutBat);

    const readmeTxt = `\uFEFF${toCRLF(
      [
        'СТИМУЛ — ЛОКАЛЬНАЯ ВЕРСИЯ ДЛЯ WINDOWS (БЕЗ УСТАНОВКИ)',
        '====================================================',
        '',
        'Как запустить:',
        '1. Полностью распакуйте этот архив в удобную папку (например, C:\\Стимул).',
        '   Не запускайте файлы прямо из окна архиватора!',
        '2. Дважды щёлкните файл «Запуск_Стимул.bat».',
        '3. Программа откроется в отдельном окне (через Microsoft Edge или Chrome).',
        '   Устанавливать Node.js, Python или другие программы не нужно.',
        '4. По желанию запустите «Создать_ярлык.bat», чтобы добавить значок «Стимул»',
        '   на рабочий стол.',
        '',
        'Как остановить программу:',
        '• Закройте окно программы и окно терминала (или нажмите Ctrl+C в нём).',
        '',
        'Где хранятся ваши файлы и баллы:',
        '• Все загруженные документы, сканы, данные учителя и баллы сохраняются',
        '  строго локально на этом компьютере (в хранилище браузера).',
        '• Для переноса данных на другой компьютер используйте меню',
        '  «Экспорт» -> «Сохранить JSON» / «Загрузить JSON», либо выгружайте',
        '  готовый «Архив ZIP (для комиссии)».',
        '',
        'Примечание:',
        '• В полностью автономном локальном режиме работают: все критерии и образцы,',
        '  загрузка фото/PDF/DOCX/XLSX, сканирование камерой, локальный подбор',
        '  критериев по ключевым словам, ручной ввод баллов, экспорт Excel (.xlsx),',
        '  ZIP-архив документов и печать в PDF.',
      ].join('\n'),
    )}`;
    zip.file('ИНСТРУКЦИЯ.txt', readmeTxt);

    const buf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    const encodedName = encodeURIComponent('Стимул_для_Windows.zip');
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="Stimul_Windows.zip"; filename*=UTF-8''${encodedName}`,
    );
    res.setHeader('Content-Length', String(buf.length));
    res.send(buf);
  } catch (err: unknown) {
    console.error('Windows bundle generation error:', err);
    const msg = err instanceof Error ? err.message : 'Неизвестная ошибка';
    res.status(500).json({ error: `Не удалось собрать архив для Windows: ${msg}` });
  }
});

const isProd = process.env.NODE_ENV === 'production';
const httpServer = http.createServer(app);

if (isProd) {
  const distPath = path.resolve(__dirname, 'dist');
  app.use(
    express.static(distPath, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.webmanifest')) {
          res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache');
        } else if (filePath.endsWith('sw.js')) {
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        }
      },
    }),
  );
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api/')) {
      res.status(404).json({ error: 'API endpoint not found' });
      return;
    }
    res.sendFile(path.join(distPath, 'index.html'));
  });
} else {
  const disableHmr =
    process.env.DISABLE_HMR === 'true' ||
    Boolean(process.env.K_SERVICE) ||
    Boolean(process.env.APP_URL);
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    server: {
      middlewareMode: true,
      hmr: disableHmr ? false : { server: httpServer },
      ws: disableHmr ? false : undefined,
      watch: disableHmr ? null : {},
    },
    appType: 'spa',
  });

  if (disableHmr) {
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) {
          next();
          return;
        }
        const patched = result.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled in preview */',
          )
          .replace(
            'else throw new SendBeforeConnectError("send was called before connect");',
            'else return;',
          );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });
  }

  app.use(vite.middlewares);
}

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`Стимул запущен на http://localhost:${PORT}`);
});
