export enum Feature {
  CHAT = 'Chat',
  VIDEO_ANALYSIS = 'Video Analysis',
  THINKING_MODE = 'Thinking Mode',
  AUDIO_TRANSCRIPTION = 'Audio Transcription',
  IMAGE_GENERATION = 'Image Generation',
  WEB_SEARCH = 'Web Search',
  LIVE_VOICE_CHAT = 'Live Voice Chat',
}

export interface ChatMessage {
  role: 'user' | 'model';
  content: string;
}

export interface GroundingSource {
  web?: {
    uri: string;
    title:string;
  };
}