import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Modality } from '@google/genai';
import type { LiveServerMessage } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || !b.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

function getApiErrorMessage(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return {
      status: 403,
      message: 'API key missing or lacking permission. Please check Settings > Secrets in AI Studio.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'Quota exceeded or this feature requires a billing-enabled API key in Settings > Secrets.',
    };
  }
  return { status: 500, message: msg || 'Server error while calling Gemini API.' };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '35mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'cshop-api' });
  });

  // Analyze Docs & Files (.pdf, .docx, .xlsx, .pptx, images) using gemini-4-hydrogen
  app.post('/api/gemini/analyze-doc', async (req: Request, res: Response) => {
    try {
      const { fileBase64, mimeType, fileName, prompt, mode } = req.body as {
        fileBase64?: string;
        mimeType?: string;
        fileName?: string;
        prompt?: string;
        mode?: 'summary' | 'extract' | 'qa';
      };

      if (!fileBase64 || !mimeType) {
        return res.status(400).json({ error: 'Uploaded file data and MIME type are required.' });
      }

      const instructionMap: Record<string, string> = {
        summary:
          'Analyze this document thoroughly. Provide a concise executive summary, key bullet points, important dates/amounts/names, and any action items for a print & photo studio counter.',
        extract:
          'Extract all structured fields from this document (such as names, mobile numbers, NID/passport/ID numbers, addresses, dates, amounts, table rows, and key-value pairs) in clean markdown sections and structured JSON summary.',
        qa: prompt?.trim() || 'Answer the user question accurately grounded strictly in the uploaded file.',
      };

      const userInstruction =
        mode === 'qa' && prompt?.trim()
          ? `Answer this question grounded strictly in the attached document (${fileName || 'file'}): ${prompt.trim()}`
          : `${instructionMap[mode || 'summary']}${prompt?.trim() ? `\n\nAdditional user note: ${prompt.trim()}` : ''}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: fileBase64,
              },
            },
            { text: userInstruction },
          ],
        },
        config: {
          systemInstruction:
            'You are C.shop Document Analyst. Extract and summarize information accurately in English or Bangla as appropriate, using clear structured Markdown.',
        },
      });

      return res.json({
        text: response.text ?? '',
        fileName: fileName || 'document',
        mimeType,
      });
    } catch (error) {
      const parsed = getApiErrorMessage(error);
      return res.status(parsed.status).json({ error: parsed.message });
    }
  });

  // Smart Search & Match using gemini-embedding-2
  app.post('/api/gemini/smart-search', async (req: Request, res: Response) => {
    try {
      const { queryText, queryMediaBase64, queryMediaMimeType, items } = req.body as {
        queryText?: string;
        queryMediaBase64?: string;
        queryMediaMimeType?: string;
        items?: Array<{
          id: string;
          type: string;
          title: string;
          subtitle?: string;
          text: string;
        }>;
      };

      if (!items || !Array.isArray(items) || items.length === 0) {
        return res.json({ matches: [] });
      }

      const queryParts: Array<string | { inlineData: { data: string; mimeType: string } }> = [];
      if (queryText?.trim()) queryParts.push(queryText.trim());
      if (queryMediaBase64 && queryMediaMimeType) {
        queryParts.push({
          inlineData: {
            data: queryMediaBase64,
            mimeType: queryMediaMimeType,
          },
        });
      }

      if (queryParts.length === 0) {
        return res.status(400).json({ error: 'Provide a search query text, image, or audio clip.' });
      }

      const queryEmbedRes = await ai.models.embedContent({
        model: 'gemini-embedding-2',
        contents: queryParts.length === 1 ? queryParts[0] : queryParts,
      });

      const queryVector = queryEmbedRes.embeddings?.[0]?.values;
      if (!queryVector || queryVector.length === 0) {
        return res.status(500).json({ error: 'Failed to compute query embedding.' });
      }

      const candidateItems = items.slice(0, 40);
      const itemEmbedRes = await ai.models.embedContent({
        model: 'gemini-embedding-2',
        contents: candidateItems.map((it) => `${it.title}. ${it.subtitle || ''} ${it.text}`),
      });

      const scored = candidateItems.map((item, idx) => {
        const vec = itemEmbedRes.embeddings?.[idx]?.values ?? [];
        const score = cosineSimilarity(queryVector, vec);
        return {
          ...item,
          score: Number(score.toFixed(4)),
        };
      });

      scored.sort((a, b) => b.score - a.score);
      return res.json({ matches: scored });
    } catch (error) {
      const parsed = getApiErrorMessage(error);
      return res.status(parsed.status).json({ error: parsed.message });
    }
  });

  // Studio Image Generation with Aspect Ratio Control (gemini-nano-banana-2.1)
  app.post('/api/gemini/generate-image', async (req: Request, res: Response) => {
    try {
      const { prompt, aspectRatio, referenceImageBase64, referenceMimeType } = req.body as {
        prompt?: string;
        aspectRatio?: string;
        referenceImageBase64?: string;
        referenceMimeType?: string;
      };

      if (!prompt?.trim()) {
        return res.status(400).json({ error: 'Prompt is required for studio image generation.' });
      }

      const allowedRatios = ['1:1', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9', '21:9'];
      const chosenRatio = allowedRatios.includes(aspectRatio || '') ? aspectRatio! : '1:1';

      const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [];
      if (referenceImageBase64 && referenceMimeType) {
        parts.push({
          inlineData: {
            data: referenceImageBase64,
            mimeType: referenceMimeType,
          },
        });
      }
      parts.push({ text: prompt.trim() });

      const response = await ai.models.generateContent({
        model: 'gemini-nano-banana-2.1',
        contents: { parts },
        config: {
          imageConfig: {
            aspectRatio: chosenRatio,
            imageSize: '1K',
          },
        },
      });

      let imageDataUrl: string | null = null;
      let caption = '';

      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType ?? 'image/png';
          imageDataUrl = `data:${mime};base64,${part.inlineData.data}`;
        } else if (part.text) {
          caption += part.text;
        }
      }

      if (!imageDataUrl) {
        return res.status(502).json({ error: 'No image was returned by the model.' });
      }

      return res.json({ imageDataUrl, aspectRatio: chosenRatio, caption });
    } catch (error) {
      const parsed = getApiErrorMessage(error);
      return res.status(parsed.status).json({ error: parsed.message });
    }
  });

  // Admin Email Dispatch (no Gmail OAuth scopes required)
  app.post('/api/admin/send-email', async (req: Request, res: Response) => {
    const { to, subject, body, actorEmail } = req.body as {
      to?: string;
      subject?: string;
      body?: string;
      actorEmail?: string;
    };

    if (actorEmail !== 'nbappi773@gmail.com') {
      return res.status(403).json({ error: 'Only Super Admin can dispatch platform emails.' });
    }
    if (!to?.trim() || !subject?.trim() || !body?.trim()) {
      return res.status(400).json({ error: 'Recipient, subject, and message body are required.' });
    }

    const resendKey = process.env.RESEND_API_KEY;
    const fromEmail = process.env.ADMIN_FROM_EMAIL || 'C.shop Admin <onboarding@resend.dev>';

    if (!resendKey) {
      return res.status(422).json({
        fallbackMailto: true,
        error:
          'Server mail key (RESEND_API_KEY) is not set in Secrets. Use "Open Mail Client" to send directly from your email app.',
      });
    }

    try {
      const sendRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [to.trim()],
          subject: subject.trim(),
          text: body,
        }),
      });
      const data = (await sendRes.json()) as { id?: string; message?: string };
      if (!sendRes.ok) {
        return res.status(sendRes.status).json({ error: data.message || 'Email provider failed.' });
      }
      return res.json({ ok: true, id: data.id });
    } catch (error) {
      return res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to send admin email.',
      });
    }
  });

  const server = http.createServer(app);

  // WebSocket bridge for Live Speech-to-Speech Translation (gemini-4-live-translate)
  const wss = new WebSocketServer({ server, path: '/ws/live-translate' });

  wss.on('connection', async (clientWs: WebSocket, req) => {
    const reqUrl = new URL(req.url || '/ws/live-translate', 'http://localhost');
    const targetLanguageCode = reqUrl.searchParams.get('targetLang') || 'bn';
    const voiceName = reqUrl.searchParams.get('voice') || '';

    let session: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    try {
      const config: Record<string, unknown> = {
        responseModalities: [Modality.AUDIO],
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        translationConfig: {
          targetLanguageCode,
          echoTargetLanguage: false,
        },
      };

      if (voiceName) {
        config.speechConfig = {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName,
            },
          },
        };
      }

      session = await liveAi.live.connect({
        model: 'gemini-4-live-translate',
        config: config as never,
        callbacks: {
          onopen: () => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ ready: true, targetLanguageCode }));
            }
          },
          onmessage: (message: LiveServerMessage) => {
            if (clientWs.readyState !== WebSocket.OPEN) return;
            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              clientWs.send(JSON.stringify({ inputTranscript: content.inputTranscription.text }));
            }
            if (content?.outputTranscription?.text) {
              clientWs.send(JSON.stringify({ outputTranscript: content.outputTranscription.text }));
            }
            if (content?.interrupted) {
              clientWs.send(JSON.stringify({ interrupted: true }));
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
              }
            }
          },
          onerror: (err) => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ error: String(err) }));
            }
          },
          onclose: () => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.close();
            }
          },
        },
      });
    } catch (error) {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(
          JSON.stringify({
            error: error instanceof Error ? error.message : 'Unable to connect to live translation session.',
          })
        );
        clientWs.close();
      }
      return;
    }

    clientWs.on('message', (data) => {
      if (!session) return;
      try {
        const parsed = JSON.parse(data.toString()) as { audio?: string };
        if (parsed.audio) {
          session.sendRealtimeInput({
            audio: { data: parsed.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        }
      } catch {
        // Ignore malformed audio frames
      }
    });

    clientWs.on('close', () => {
      try {
        session?.close();
      } catch {
        // Ignore close errors
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`C.shop server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
