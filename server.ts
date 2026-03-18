import express from "express";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import path from "path";
import dotenv from "dotenv";
import { PDFDocument } from "pdf-lib";

dotenv.config();

const MAX_PAGES_SINGLE_REQUEST = 3; // PDFs with more pages will be auto-chunked
const PER_PAGE_TIMEOUT_MS = 120_000; // 120s timeout per page

// Split a PDF (base64) into individual pages, returning base64 strings for each single-page PDF
async function splitPdfToPages(base64Pdf: string): Promise<string[]> {
  const pdfBytes = Buffer.from(base64Pdf, 'base64');
  const srcDoc = await PDFDocument.load(pdfBytes);
  const pageCount = srcDoc.getPageCount();
  const pages: string[] = [];

  for (let i = 0; i < pageCount; i++) {
    const newDoc = await PDFDocument.create();
    const [copiedPage] = await newDoc.copyPages(srcDoc, [i]);
    newDoc.addPage(copiedPage);
    const newPdfBytes = await newDoc.save();
    pages.push(Buffer.from(newPdfBytes).toString('base64'));
  }

  return pages;
}

// Count pages of a PDF from base64 without full split
async function countPdfPages(base64Pdf: string): Promise<number> {
  try {
    const pdfBytes = Buffer.from(base64Pdf, 'base64');
    const srcDoc = await PDFDocument.load(pdfBytes);
    return srcDoc.getPageCount();
  } catch {
    return 1; // fallback: assume single page
  }
}

// Extract PDF base64 from messages array (look for data:application/pdf;base64,...)
function extractPdfBase64FromMessages(messages: any[]): { base64: string; promptText: string } | null {
  for (const msg of messages) {
    if (!msg.content || !Array.isArray(msg.content)) continue;
    let base64 = '';
    let promptText = '';
    for (const part of msg.content) {
      if (part.type === 'image_url' && part.image_url?.url?.startsWith('data:application/pdf;base64,')) {
        base64 = part.image_url.url.replace('data:application/pdf;base64,', '');
      }
      if (part.type === 'text' && part.text) {
        promptText = part.text;
      }
    }
    if (base64) return { base64, promptText };
  }
  return null;
}



// Returns { text, failReason } — failReason is set if failed (recitation, safety, timeout, error, empty)
async function callCustomApiForPage(
  apiUrl: string, apiKey: string, modelName: string,
  pageBase64: string, promptText: string, pageNum: number, totalPages: number
): Promise<{ text: string | null; failReason?: string }> {
  const authHeader = apiKey.startsWith('Bearer ') ? apiKey : `Bearer ${apiKey}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PER_PAGE_TIMEOUT_MS);

  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Authorization': authHeader,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://aistudio.google.com',
        'X-Title': 'AI Studio App'
      },
      body: JSON.stringify({
        model: modelName,
        temperature: 0,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: promptText },
              { type: 'image_url', image_url: { url: `data:application/pdf;base64,${pageBase64}` } }
            ]
          }
        ],
        max_tokens: 8192
      }),
      signal: controller.signal
    });

    clearTimeout(timeout);

    if (!response.ok) {
      console.error(`[Chunked] Page ${pageNum}/${totalPages} HTTP error: ${response.status}`);
      return { text: null, failReason: `http_${response.status}` };
    }

    const data = await response.json();
    const choice = data.choices?.[0];
    if (!choice) return { text: null, failReason: 'no_choice' };

    if (choice.finish_reason === 'recitation') {
      console.warn(`[Chunked] Page ${pageNum}/${totalPages} got recitation (model: ${modelName})`);
      return { text: null, failReason: 'recitation' };
    }
    if (choice.finish_reason === 'safety') {
      console.warn(`[Chunked] Page ${pageNum}/${totalPages} got safety`);
      return { text: null, failReason: 'safety' };
    }

    const content = choice.message?.content;
    if (content && typeof content === 'string' && content.trim()) {
      console.log(`[Chunked] Page ${pageNum}/${totalPages} OK with model ${modelName} (${content.length} chars)`);
      return { text: content };
    }

    console.warn(`[Chunked] Page ${pageNum}/${totalPages} empty content`);
    return { text: null, failReason: 'empty' };
  } catch (err: any) {
    clearTimeout(timeout);
    if (err.name === 'AbortError') {
      console.error(`[Chunked] Page ${pageNum}/${totalPages} timed out`);
      return { text: null, failReason: 'timeout' };
    }
    console.error(`[Chunked] Page ${pageNum}/${totalPages} error:`, err.message);
    return { text: null, failReason: 'error' };
  }
}

// Extract text from a custom API response (common formats)
function extractTextFromResponse(data: any, vertexModel: string): { text: string; error?: string; retryChunked?: boolean } {
  let extractedText = '';

  if (data.choices && data.choices.length > 0 && data.choices[0].message) {
    const message = data.choices[0].message;
    const finishReason = data.choices[0].finish_reason;

    // Check finish_reason before extracting text
    if (finishReason && finishReason !== 'stop') {
      const hasContent = message.content && typeof message.content === 'string' && message.content.trim();

      if (finishReason === 'recitation') {
        return { text: '', error: `Model "${vertexModel}" từ chối tái tạo nội dung (recitation).`, retryChunked: true };
      } else if (finishReason === 'safety') {
        return { text: '', error: `Model "${vertexModel}" từ chối xử lý vì lý do an toàn nội dung (finish_reason: "safety").` };
      } else if (finishReason === 'length') {
        if (hasContent) {
          extractedText = message.content;
        } else {
          return { text: '', error: `Nội dung PDF quá dài (finish_reason: "length"). Hãy dùng model hỗ trợ context lớn hơn.` };
        }
      } else {
        if (!hasContent) {
          return { text: '', error: `Model dừng với lý do: "${finishReason}". Không có nội dung.` };
        }
      }
    }

    if (!extractedText && message.content && typeof message.content === 'string') {
      extractedText = message.content;
    } else if (!extractedText && message.text) {
      extractedText = message.text;
    } else if (!extractedText && message.tool_calls && message.tool_calls.length > 0) {
      const toolCall = message.tool_calls[0];
      if (toolCall.function && toolCall.function.arguments) {
        try {
          const args = JSON.parse(toolCall.function.arguments);
          extractedText = Object.values(args).find(val => typeof val === 'string') as string || JSON.stringify(args);
        } catch (e) {
          extractedText = toolCall.function.arguments;
        }
      }
    }
  } else if (data.candidates && data.candidates.length > 0 && data.candidates[0].content?.parts?.[0]) {
    extractedText = data.candidates[0].content.parts[0].text || '';
  } else if (data.content && data.content.length > 0) {
    extractedText = data.content[0].text || '';
  } else if (data.response) {
    extractedText = typeof data.response === 'string' ? data.response : JSON.stringify(data.response);
  } else if (data.error) {
    return { text: '', error: `API Error: ${typeof data.error === 'string' ? data.error : JSON.stringify(data.error)}` };
  }

  return { text: extractedText };
}

async function startServer() {
  const app = express();
  const PORT = process.env.PORT || 3000;

  // Increase payload limit for large base64 files
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));

  // Test connection endpoint — test general connectivity or a specific model
  app.post("/api/test-connection", async (req, res) => {
    const { vertexApiUrl, vertexApiKey, modelName } = req.body;

    if (!vertexApiUrl || !vertexApiKey) {
      return res.status(400).json({ ok: false, error: 'Thiếu API URL hoặc API Key' });
    }

    const authHeader = vertexApiKey.startsWith('Bearer ') ? vertexApiKey : `Bearer ${vertexApiKey}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000); // 15s timeout

    try {
      if (modelName && modelName.trim()) {
        // Test a specific model by sending a minimal chat request
        console.log(`[Test Connection] Testing model: ${modelName}`);
        const response = await fetch(vertexApiUrl, {
          method: 'POST',
          headers: {
            'Authorization': authHeader,
            'Content-Type': 'application/json',
            'HTTP-Referer': 'https://aistudio.google.com',
            'X-Title': 'AI Studio App'
          },
          body: JSON.stringify({
            model: modelName.trim(),
            messages: [{ role: 'user', content: 'hi' }],
            max_tokens: 1
          }),
          signal: controller.signal
        });
        clearTimeout(timeout);

        if (!response.ok) {
          const errText = await response.text();
          console.error(`[Test Connection] Model ${modelName} HTTP ${response.status}`);
          return res.json({ ok: false, modelName, error: `HTTP ${response.status}: ${errText.substring(0, 200)}` });
        }

        const data = await response.json();
        const finishReason = data.choices?.[0]?.finish_reason;
        // Any valid response (even recitation/safety) means the model exists and works
        console.log(`[Test Connection] Model ${modelName} OK (finish_reason: ${finishReason})`);
        return res.json({ ok: true, modelName, message: `Model "${modelName}" hoạt động!` });
      } else {
        // General connectivity test: GET /v1/models
        const modelsUrl = vertexApiUrl.replace(/\/chat\/completions\/?$/, '/models');
        const response = await fetch(modelsUrl, {
          method: 'GET',
          headers: { 'Authorization': authHeader, 'Content-Type': 'application/json' },
          signal: controller.signal
        });
        clearTimeout(timeout);

        if (!response.ok) {
          const errText = await response.text();
          return res.json({ ok: false, error: `HTTP ${response.status}: ${errText.substring(0, 200)}` });
        }

        const data = await response.json();
        return res.json({ ok: true, message: 'Kết nối thành công!', serverInfo: data });
      }
    } catch (err: any) {
      clearTimeout(timeout);
      if (err.name === 'AbortError') {
        return res.json({ ok: false, modelName, error: 'Timeout: không phản hồi trong 15 giây' });
      }
      console.error('[Test Connection] Error:', err.message);
      return res.json({ ok: false, modelName, error: `Không thể kết nối: ${err.message}` });
    }
  });

  // SSE endpoint for chunked PDF processing with real-time progress
  app.post("/api/generate-chunked", async (req, res) => {
    const { vertexApiUrl, vertexApiKey, vertexModel, vertexModel2, vertexModel3, pdfBase64, promptText } = req.body;

    if (!vertexApiUrl || !vertexApiKey || !vertexModel || !pdfBase64 || !promptText) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Build ordered list of models to try (primary + fallbacks)
    const modelsToTry = [vertexModel];
    if (vertexModel2 && vertexModel2.trim()) modelsToTry.push(vertexModel2.trim());
    if (vertexModel3 && vertexModel3.trim()) modelsToTry.push(vertexModel3.trim());
    console.log(`[Chunked] Models to try: ${modelsToTry.join(' → ')}`);

    // Set up SSE headers
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    });

    const sendEvent = (event: string, data: any) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    // Check if client disconnected (stop button)
    const isClientGone = () => res.writableEnded || res.destroyed;

    try {
      // Split PDF into pages
      sendEvent('progress', { status: 'Đang tách PDF thành từng trang...' });
      const pages = await splitPdfToPages(pdfBase64);
      const totalPages = pages.length;
      console.log(`[Chunked] PDF has ${totalPages} pages, processing one-by-one...`);

      sendEvent('progress', { status: `PDF có ${totalPages} trang. Bắt đầu xử lý từng trang...`, totalPages });

      // pageResults[i] holds the extracted text for page i, or error marker if all models failed
      const pageResults: (string | null)[] = new Array(totalPages).fill(null);
      let successCount = 0;
      let failedCount = 0;

      for (let i = 0; i < totalPages; i++) {
        // Check if client pressed Stop
        if (isClientGone()) {
          console.log(`[Chunked] Client disconnected at page ${i + 1}/${totalPages}, stopping`);
          break;
        }

        sendEvent('progress', {
          status: `Đang xử lý trang ${i + 1}/${totalPages}...`,
          currentPage: i + 1,
          totalPages,
          completedPages: successCount,
          failedPages: failedCount
        });

        let pageText: string | null = null;

        // Try each model in order — stop as soon as one succeeds
        for (let m = 0; m < modelsToTry.length; m++) {
          if (isClientGone()) break;

          const currentModel = modelsToTry[m];
          if (m > 0) {
            console.log(`[Chunked] Page ${i + 1}/${totalPages} trying fallback model #${m + 1}: ${currentModel}`);
            sendEvent('progress', {
              status: `Trang ${i + 1}/${totalPages}: thử model ${m + 1} (${currentModel})...`,
              currentPage: i + 1,
              totalPages,
              completedPages: successCount,
              failedPages: failedCount
            });
          }

          const result = await callCustomApiForPage(
            vertexApiUrl, vertexApiKey, currentModel,
            pages[i], promptText, i + 1, totalPages
          );

          if (result.text) {
            pageText = result.text;
            break; // success
          }

          // Only try next model for recitation/empty failures
          if (result.failReason !== 'recitation' && result.failReason !== 'empty') {
            console.log(`[Chunked] Page ${i + 1}/${totalPages} failed with ${result.failReason}, skipping remaining models`);
            break;
          }
        }

        if (pageText) {
          pageResults[i] = pageText;
          successCount++;
        } else {
          // All models failed for this page — write error marker
          pageResults[i] = `\n[Trang số ${i + 1} bị lỗi - không thể xử lý bằng tất cả các model]\n`;
          failedCount++;
          console.warn(`[Chunked] Page ${i + 1}/${totalPages} FAILED with all ${modelsToTry.length} models`);
        }
      }

      // Combine ALL results in page order (including error markers)
      const combinedTexts = pageResults.filter((t): t is string => t !== null);

      if (isClientGone()) {
        // Client stopped — send partial results if any
        if (combinedTexts.length > 0) {
          const combinedText = combinedTexts.join('\n\n');
          console.log(`[Chunked] Stopped by user: ${successCount}/${totalPages} pages, ${combinedText.length} chars`);
          sendEvent('done', {
            text: combinedText,
            totalPages,
            successPages: successCount,
            failedPages: failedCount,
            stopped: true
          });
        }
      } else if (successCount === 0 && failedCount === totalPages) {
        // ALL pages failed
        const combinedText = combinedTexts.join('\n\n');
        sendEvent('done', {
          text: combinedText,
          totalPages,
          successPages: 0,
          failedPages: failedCount,
          allFailed: true
        });
      } else {
        const combinedText = combinedTexts.join('\n\n');
        console.log(`[Chunked] Done: ${successCount}/${totalPages} pages OK, ${failedCount} failed, total ${combinedText.length} chars`);
        sendEvent('done', {
          text: combinedText,
          totalPages,
          successPages: successCount,
          failedPages: failedCount
        });
      }
    } catch (err: any) {
      console.error('[Chunked] Error:', err);
      sendEvent('error', { error: err.message || 'Server error during chunked processing' });
    }

    res.end();
  });

  // Standard API route (for single-page PDFs or non-PDF requests)
  app.post("/api/generate", async (req, res) => {
    try {
      const { model, contents, useVertex, vertexApiUrl, vertexApiKey, vertexModel } = req.body;

      if (useVertex && vertexApiUrl && vertexApiKey && vertexModel) {
        // Check if request contains a multi-page PDF — auto-redirect to chunked
        const pdfInfo = extractPdfBase64FromMessages(contents.messages);
        if (pdfInfo) {
          const pageCount = await countPdfPages(pdfInfo.base64);
          console.log(`[Custom API] PDF detected with ${pageCount} pages`);

          if (pageCount > MAX_PAGES_SINGLE_REQUEST) {
            console.log(`[Custom API] PDF has ${pageCount} pages (> ${MAX_PAGES_SINGLE_REQUEST}), signaling frontend to use chunked mode`);
            return res.status(422).json({
              error: `PDF có ${pageCount} trang. Đang chuyển sang chế độ xử lý từng trang...`,
              retryChunked: true,
              pageCount
            });
          }
        }

        const authHeader = vertexApiKey.startsWith('Bearer ') ? vertexApiKey : `Bearer ${vertexApiKey}`;

        console.log(`[Custom API] Sending request to ${vertexApiUrl} (model: ${vertexModel})...`);

        // Add 120s timeout to prevent indefinite hanging
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), PER_PAGE_TIMEOUT_MS);

        let response: Response;
        try {
          response = await fetch(vertexApiUrl, {
            method: 'POST',
            headers: {
              'Authorization': authHeader,
              'Content-Type': 'application/json',
              'HTTP-Referer': 'https://aistudio.google.com',
              'X-Title': 'AI Studio App'
            },
            body: JSON.stringify({
              model: vertexModel,
              messages: contents.messages,
              max_tokens: 8192
            }),
            signal: controller.signal
          });
        } catch (fetchErr: any) {
          clearTimeout(timeout);
          if (fetchErr.name === 'AbortError') {
            console.error(`[Custom API] Request timed out after ${PER_PAGE_TIMEOUT_MS / 1000}s`);
            return res.status(504).json({
              error: `Request tới API timed out sau ${PER_PAGE_TIMEOUT_MS / 1000} giây. Proxy API có thể đang quá tải hoặc file PDF quá lớn.`
            });
          }
          throw fetchErr;
        }
        clearTimeout(timeout);

        if (!response.ok) {
          const errText = await response.text();
          return res.status(response.status).json({ error: `API Error ${response.status}: ${errText}` });
        }

        const responseText = await response.text();
        let data;
        try {
          data = JSON.parse(responseText);
        } catch (e) {
          console.error("Failed to parse JSON from API. Response preview:", responseText.substring(0, 200));

          let errorMessage = `API returned HTML instead of JSON. Please check your API URL.`;
          if (responseText.toLowerCase().includes('502 bad gateway')) {
            errorMessage = `API Error 502 Bad Gateway: The proxy server is down.`;
          } else if (responseText.toLowerCase().includes('504 gateway time-out') || responseText.toLowerCase().includes('timeout')) {
            errorMessage = `API Error 504 Timeout: The AI model took too long to respond.`;
          } else if (responseText.toLowerCase().includes('404 not found')) {
            errorMessage = `API Error 404 Not Found: The API URL is incorrect.`;
          } else if (responseText.toLowerCase().includes('cloudflare')) {
            errorMessage = `Cloudflare is blocking the request.`;
          }

          return res.status(500).json({
            error: `${errorMessage} Response: ${responseText.substring(0, 100).replace(/\n/g, ' ')}...`
          });
        }

        console.log('[Custom API] Response data preview:', JSON.stringify(data).substring(0, 500));

        const result = extractTextFromResponse(data, vertexModel);

        if (result.retryChunked) {
          return res.status(422).json({ error: result.error, retryChunked: true });
        }
        if (result.error && !result.text) {
          return res.status(500).json({ error: result.error });
        }

        if (!result.text || !result.text.trim()) {
          console.error("Empty text from API response:", JSON.stringify(data).substring(0, 1000));
          return res.status(500).json({
            error: `API trả về response rỗng. Hãy thử model khác hoặc kiểm tra cấu hình. Response: ${JSON.stringify(data).substring(0, 200)}...`
          });
        }

        return res.json({ text: result.text });
      } else {
        const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;
        if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
          throw new Error("Invalid or missing Gemini API key. Please configure a valid API key in Settings.");
        }
        const ai = new GoogleGenAI({ apiKey });
        const response = await ai.models.generateContent({
          model: model || 'gemini-3.1-pro-preview',
          contents: contents.geminiContents
        });

        if (model === 'gemini-2.5-flash-image') {
          return res.json({ parts: response.candidates?.[0]?.content?.parts || [] });
        }

        return res.json({ text: response.text || '' });
      }
    } catch (error: any) {
      console.error("API Error:", error);
      res.status(500).json({ error: error.message || "Internal server error" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
