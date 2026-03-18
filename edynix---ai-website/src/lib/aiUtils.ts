import { GoogleGenAI, Type } from '@google/genai';

export type GameEvent = {
  type: 'kill' | 'death';
  timestamp: number;
  confidence: number;
  description: string;
};

export async function analyzeGameplay(
  frames: { time: number; data: string }[],
  apiKey: string,
  game: string = 'Valorant',
  onProgress?: (progress: number) => void
): Promise<GameEvent[]> {
  const ai = new GoogleGenAI({ apiKey });
  
  const CHUNK_SIZE = 100; // 100 frames per request for efficiency
  const chunks = [];
  for (let i = 0; i < frames.length; i += CHUNK_SIZE) {
    chunks.push(frames.slice(i, i + CHUNK_SIZE));
  }

  const prompts: Record<string, string> = {
    'Valorant': "Identify the exact seconds where the player gets a kill OR the player dies. For kills, look for the kill banner (skull/weapon icon) at the bottom center. For deaths, look for the 'Defeated' screen, combat report appearing, or the camera switching to a spectator view. Return a JSON array of objects with { type: 'kill' | 'death', timestamp: number, confidence: number (0-100), description: string }.",
    'Free Fire': "Identify the exact seconds where the player gets a kill OR the player dies. For kills, look for the kill icon (skull/kneeling figure). For deaths, look for the 'Eliminated' screen or spectator transition. Return a JSON array of objects with { type: 'kill' | 'death', timestamp: number, confidence: number (0-100), description: string }.",
    'Fortnite': "Identify the exact seconds where the player gets a kill OR the player dies. For kills, look for the 'Eliminated' notification or red 'X'. For deaths, look for the 'You Placed' screen or spectator transition. Return a JSON array of objects with { type: 'kill' | 'death', timestamp: number, confidence: number (0-100), description: string }.",
    'COD': "Identify the exact seconds where the player gets a kill OR the player dies. For kills, look for 'Kill' or 'Headshot' medals. For deaths, look for the 'Killed By' screen or blood overlay. Return a JSON array of objects with { type: 'kill' | 'death', timestamp: number, confidence: number (0-100), description: string }."
  };

  const systemPrompt = prompts[game] || prompts['Valorant'];
  const results: GameEvent[][] = new Array(chunks.length);
  let completedChunks = 0;

  // Process chunks in parallel with a concurrency limit
  const CONCURRENCY = 3;
  const chunkTasks = chunks.map((chunk, index) => ({ chunk, index }));

  const worker = async () => {
    while (chunkTasks.length > 0) {
      const task = chunkTasks.shift();
      if (!task) break;

      const { chunk, index } = task;
      const parts: any[] = [{ text: systemPrompt }];

      for (const frame of chunk) {
        parts.push({ text: `T:${frame.time}s` });
        parts.push({
          inlineData: {
            mimeType: 'image/jpeg',
            data: frame.data,
          },
        });
      }

      try {
        const response = await ai.models.generateContent({
          model: 'gemini-3-flash-preview',
          contents: { role: 'user', parts },
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  type: { type: Type.STRING, description: "'kill' or 'death'" },
                  timestamp: { type: Type.NUMBER, description: "The exact second the event occurred" },
                  confidence: { type: Type.NUMBER, description: "Confidence score from 0 to 100" },
                  description: { type: Type.STRING, description: "Brief description of the visual cue detected" }
                },
                required: ["type", "timestamp", "confidence", "description"]
              },
            },
            temperature: 0.1,
          },
        });

        if (response.text) {
          const events = JSON.parse(response.text) as GameEvent[];
          results[index] = events;
        } else {
          results[index] = [];
        }
      } catch (error) {
        console.error(`Error analyzing chunk ${index}:`, error);
        results[index] = [];
      } finally {
        completedChunks++;
        if (onProgress) {
          onProgress(completedChunks / chunks.length);
        }
      }
    }
  };

  // Start parallel workers
  await Promise.all(Array(CONCURRENCY).fill(null).map(worker));

  const allEvents = results.flat().filter(e => e && e.confidence >= 85);

  // Deduplicate and sort (group events within 5 seconds of each other)
  allEvents.sort((a, b) => a.timestamp - b.timestamp);
  
  const filteredEvents: GameEvent[] = [];
  for (const event of allEvents) {
    const lastEvent = filteredEvents.length > 0 ? filteredEvents[filteredEvents.length - 1] : null;
    if (!lastEvent || event.timestamp - lastEvent.timestamp > 5 || event.type !== lastEvent.type) {
      filteredEvents.push(event);
    } else if (event.confidence > lastEvent.confidence) {
      // Replace with higher confidence event if within 5 seconds
      filteredEvents[filteredEvents.length - 1] = event;
    }
  }

  return filteredEvents;
}
