import { GoogleGenAI } from '@google/genai';
import type { VercelRequest, VercelResponse } from '@vercel/node';

const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { text, voice = 'Fenrir', style = 'Slow, calm, clear, luxurious and majestic narration with deliberate pauses and rich vocal depth' } = req.body;

    if (!text || typeof text !== 'string' || text.trim() === '') {
      return res.status(400).json({ error: 'Please enter valid text for conversion.' });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: 'Gemini API key is not configured in environment variables.' });
    }

    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: text,
          annotations: [
            {
              type: 'speech_metadata',
              style: style || 'Slow, calm, clear, luxurious and majestic narration',
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: 'ar-XA',
            voice: voice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio || !audio.data) {
      throw new Error('No audio data returned from AI model.');
    }

    return res.status(200).json({
      success: true,
      audioData: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
    });
  } catch (error: any) {
    console.error('Vercel TTS Error:', error);
    return res.status(500).json({
      error: error.message || 'Failed to generate voice.',
    });
  }
}
