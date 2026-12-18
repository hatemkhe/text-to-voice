import { GoogleGenAI } from '@google/genai';
import type { VercelRequest, VercelResponse } from '@vercel/node';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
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
    const { text } = req.body;
    if (!text) {
      return res.status(400).json({ error: 'Text is required' });
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: `Enhance this text for TTS: ${text}`,
      system_instruction: 'You are a helpful assistant. Return the enhanced text only.',
      store: false,
    });

    return res.status(200).json({ success: true, enhancedText: interaction.output_text?.trim() || text });
  } catch (error: any) {
    console.error('Vercel Enhance Error:', error);
    return res.status(500).json({ error: error.message || 'Failed to enhance text' });
  }
}
