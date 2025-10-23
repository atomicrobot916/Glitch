

// FIX: Rename imported `Blob` to `GenaiBlob` to resolve name collision with the native DOM `Blob` type.
import { GoogleGenAI, Chat, GenerateContentResponse, GroundingChunk, LiveServerMessage, Modality, Blob as GenaiBlob } from "@google/genai";
import { ChatMessage } from "../types";

const API_KEY = process.env.API_KEY;
if (!API_KEY) {
  throw new Error("API_KEY environment variable is not set");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

// --- Chat Bot Service ---
let chatInstance: Chat | null = null;

const getChatInstance = (): Chat => {
    if (!chatInstance) {
        chatInstance = ai.chats.create({
            model: 'gemini-2.5-flash',
            config: {
                systemInstruction: 'You are Glitch, a witty and brilliant AI assistant. Respond with a mix of high-tech jargon, a bit of sarcasm, and ultimate helpfulness.',
            },
        });
    }
    return chatInstance;
};

export const streamChatResponse = async (history: ChatMessage[], newMessage: string) => {
    // Note: A more robust implementation might re-initialize chat if history mismatches.
    // For this app, we assume a single continuous chat session.
    const chat = getChatInstance();
    const message = history.map(msg => ({
        role: msg.role,
        parts: [{ text: msg.content }]
    }));
    
    // In a real app, you would send the whole history.
    // The `chat.sendMessageStream` in the SDK manages history internally.
    return chat.sendMessageStream({ message: newMessage });
};

// --- Video Analysis Service ---
export const analyzeVideo = async (prompt: string, videoFile: File): Promise<string> => {
    const videoBase64 = await fileToBase64(videoFile);
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-pro',
        contents: {
            parts: [
                { text: prompt },
                {
                    inlineData: {
                        mimeType: videoFile.type,
                        data: videoBase64,
                    },
                },
            ],
        },
    });
    return response.text;
};

// --- Thinking Mode Service ---
export const performComplexQuery = async (prompt: string): Promise<string> => {
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-pro',
        contents: prompt,
        config: {
            thinkingConfig: { thinkingBudget: 32768 },
        },
    });
    return response.text;
};

// --- Audio Transcription Service ---
export const transcribeAudio = async (audioFile: Blob): Promise<string> => {
    const audioBase64 = await blobToBase64(audioFile);
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: {
            parts: [
                { text: "Transcribe the following audio recording precisely." },
                {
                    inlineData: {
                        // FIX: The `audioFile` parameter is now correctly typed as the native DOM Blob, so `audioFile.type` is valid.
                        mimeType: audioFile.type,
                        data: audioBase64,
                    },
                },
            ],
        },
    });
    return response.text;
};

// --- Image Generation Service ---
export const generateImage = async (prompt: string, aspectRatio: string): Promise<string> => {
    const response = await ai.models.generateImages({
        model: 'imagen-4.0-generate-001',
        prompt: `A cinematic, highly detailed photograph of: ${prompt}`,
        config: {
            numberOfImages: 1,
            outputMimeType: 'image/png',
            aspectRatio: aspectRatio as "1:1" | "3:4" | "4:3" | "9:16" | "16:9",
        },
    });
    const base64ImageBytes = response.generatedImages[0].image.imageBytes;
    return `data:image/png;base64,${base64ImageBytes}`;
};

// --- Web Search Service ---
export const searchWeb = async (prompt: string): Promise<{ text: string, sources: GroundingChunk[] }> => {
    const response: GenerateContentResponse = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
            tools: [{ googleSearch: {} }],
        },
    });

    const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    return { text: response.text, sources };
};

// --- Live Voice Chat Service ---

export const decode = (base64: string): Uint8Array => {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

export const encode = (bytes: Uint8Array): string => {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

// FIX: Update function to return the aliased `GenaiBlob` type to match the object shape required by the API.
export function createBlob(data: Float32Array): GenaiBlob {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    int16[i] = data[i] * 32768;
  }
  return {
    data: encode(new Uint8Array(int16.buffer)),
    mimeType: 'audio/pcm;rate=16000',
  };
}

export const connectLiveSession = (callbacks: {
    onMessage: (message: LiveServerMessage) => void;
    onError: (error: ErrorEvent) => void;
    onClose: (event: CloseEvent) => void;
    onOpen: () => void;
}) => {
    // FIX: Create a new client instance for each connection attempt to enhance resilience.
    const freshAi = new GoogleGenAI({ apiKey: API_KEY });
    return freshAi.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        callbacks: {
            onopen: callbacks.onOpen,
            onmessage: callbacks.onMessage,
            onerror: callbacks.onError,
            onclose: callbacks.onClose,
        },
        config: {
            responseModalities: [Modality.AUDIO],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            systemInstruction: 'You are Glitch, a witty and brilliant AI assistant. Keep your responses concise for a real-time conversation. Use a mix of high-tech jargon, a bit of sarcasm, and ultimate helpfulness.',
            speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
            },
        },
    });
};

// --- Utility Functions ---
const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      // remove 'data:*/*;base64,' prefix
      resolve(result.split(',')[1]);
    };
    reader.onerror = (error) => reject(error);
  });
};

const blobToBase64 = (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(blob);
        reader.onload = () => {
            const result = reader.result as string;
            resolve(result.split(',')[1]);
        };
        reader.onerror = (error) => reject(error);
    });
};