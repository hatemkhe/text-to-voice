import express from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
app.use(express.json({ limit: '10mb' }));

// Audio AI client for TTS (requires apiVersion: "v1beta")
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Standard AI client for text enhancement / script formatting
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

app.post('/api/tts', async (req, res) => {
  try {
    const { text, voice = 'Kore', style = 'Natural, clear and friendly narration' } = req.body;

    if (!text || typeof text !== 'string' || text.trim() === '') {
      return res.status(400).json({ error: 'الرجاء إدخال نص صحيح للتحويل.' });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: 'مفتاح API الخاص بـ Gemini غير متوفر. يرجى التحقق من إعدادات Secrets.' });
    }

    // Call Gemini 3.8 Flash Lite TTS
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: text,
          annotations: [
            {
              type: 'speech_metadata',
              style: style || 'Professional, fluent and natural speech supporting both Arabic and English seamlessly',
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: 'ar-XA',
            voice: voice, // 'Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio || !audio.data) {
      throw new Error('لم يتم إرجاع ملف صوتي من نموذج الذكاء الاصطناعي.');
    }

    res.json({
      success: true,
      audioData: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
    });
  } catch (error: any) {
    console.error('TTS Error:', error);
    res.status(500).json({
      error: error.message || 'حدث خطأ أثناء توليد الصوت. يرجى المحاولة مرة أخرى.',
    });
  }
});

app.post('/api/enhance', async (req, res) => {
  try {
    const { text, mode } = req.body;
    if (!text) {
      return res.status(400).json({ error: 'النص مطلوب' });
    }

    let prompt = `قم بتحسين النص التالي ليصبح أكثر طلاقة وتأثيراً عند تحويله إلى صوت (TTS)، مع الحفاظ على المعنى ودعم دمج العربية والإنجليزية بسلاسة:\n\n${text}`;
    if (mode === 'dramatic') prompt = `اجعل النص يبدو درامياً وتعبيرياً ومؤثراً جداً:\n\n${text}`;
    if (mode === 'podcast') prompt = `صغ النص على شكل حوار بودكاست احترافي وممتع:\n\n${text}`;
    if (mode === 'news') prompt = `صغ النص بنبرة مذيع أخبار رسمي ورصين:\n\n${text}`;

    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: prompt,
      system_instruction: 'أنت مساعد ذكي متخصص في كتابة وهندسة النصوص الموجهة للتعليق الصوتي وتوليد الكلام. أجب بالنص المحسّن فقط دون مقدمات.',
      store: false,
    });

    res.json({ success: true, enhancedText: interaction.output_text?.trim() || text });
  } catch (error: any) {
    console.error('Enhance Error:', error);
    res.status(500).json({ error: error.message || 'فشل تحسين النص' });
  }
});

async function startServer() {
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });

  app.use(vite.middlewares);

  const port = parseInt(process.env.PORT || '3000', 10);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${port}`);
  });
}

startServer();
