
import React, { useState, useRef, useCallback, FC, ReactNode, useEffect } from 'react';
import { ChatMessage, GroundingSource } from '../types';
import { 
    streamChatResponse,
    analyzeVideo,
    performComplexQuery,
    transcribeAudio,
    generateImage,
    searchWeb,
    connectLiveSession,
    decode,
    decodeAudioData,
    createBlob
} from '../services/geminiService';
import { GroundingChunk, LiveServerMessage } from '@google/genai';

// --- Reusable UI Components (defined internally) ---

const Loader: FC<{ text?: string }> = ({ text = "Thinking..." }) => (
    <div className="flex flex-col items-center justify-center space-y-3 p-4">
        <svg className="animate-spin h-8 w-8 text-cyan-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
        <span className="text-slate-400">{text}</span>
    </div>
);

const Section: FC<{ title: string; children: ReactNode }> = ({ title, children }) => (
    <div className="bg-slate-800/50 border border-slate-700/50 rounded-lg shadow-lg">
        <h2 className="text-lg font-semibold text-slate-300 p-4 border-b border-slate-700/50">{title}</h2>
        <div className="p-4">{children}</div>
    </div>
);

const SubmitButton: FC<{ onClick: () => void; disabled: boolean; children: ReactNode }> = ({ onClick, disabled, children }) => (
    <button
        onClick={onClick}
        disabled={disabled}
        className="w-full sm:w-auto px-6 py-2.5 bg-cyan-600 text-white font-semibold rounded-md shadow-md hover:bg-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-opacity-75 disabled:bg-slate-600 disabled:cursor-not-allowed transition duration-200 ease-in-out"
    >
        {children}
    </button>
);


// --- Feature Panels ---

export const ChatBotPanel: FC = () => {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(scrollToBottom, [messages]);

    const handleSend = async () => {
        if (!input.trim()) return;
        const newUserMessage: ChatMessage = { role: 'user', content: input };
        setMessages(prev => [...prev, newUserMessage]);
        setInput('');
        setIsLoading(true);

        try {
            const stream = await streamChatResponse([...messages, newUserMessage], input);
            let fullResponse = "";
            setMessages(prev => [...prev, { role: 'model', content: '' }]);

            for await (const chunk of stream) {
                fullResponse += chunk.text;
                setMessages(prev => {
                    const newMessages = [...prev];
                    newMessages[newMessages.length - 1].content = fullResponse;
                    return newMessages;
                });
            }
        } catch (error) {
            console.error("Chat error:", error);
            setMessages(prev => [...prev, { role: 'model', content: "Sorry, I've encountered an error. Please check the console." }]);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="flex flex-col h-full max-w-4xl mx-auto">
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-800/50 rounded-t-lg border border-b-0 border-slate-700/50">
                {messages.map((msg, index) => (
                    <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-lg px-4 py-2 rounded-lg whitespace-pre-wrap ${msg.role === 'user' ? 'bg-cyan-600 text-white' : 'bg-slate-700'}`}>
                            {msg.content}
                        </div>
                    </div>
                ))}
                {isLoading && messages[messages.length - 1]?.role === 'user' && (
                     <div className="flex justify-start">
                        <div className={`max-w-lg px-4 py-2 rounded-lg bg-slate-700`}>
                           <Loader text="Glitch is typing..." />
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>
            <div className="p-4 bg-slate-800/50 rounded-b-lg border border-t-0 border-slate-700/50">
                <div className="flex space-x-2">
                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && !isLoading && handleSend()}
                        placeholder="Ask Glitch anything..."
                        className="flex-1 p-2 bg-slate-900 border border-slate-600 rounded-md focus:outline-none focus:ring-2 focus:ring-cyan-500"
                        disabled={isLoading}
                    />
                    <SubmitButton onClick={handleSend} disabled={isLoading}>Send</SubmitButton>
                </div>
            </div>
        </div>
    );
};

export const VideoAnalyzerPanel: FC = () => {
    const [prompt, setPrompt] = useState('');
    const [videoFile, setVideoFile] = useState<File | null>(null);
    const [result, setResult] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const [fileName, setFileName] = useState('');

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.size > 50 * 1024 * 1024) { // 50MB limit
                setError('File size must be less than 50MB.');
                return;
            }
            setVideoFile(file);
            setFileName(file.name);
            setError('');
        }
    };

    const handleAnalyze = async () => {
        if (!prompt || !videoFile) {
            setError('Please provide both a video file and a prompt.');
            return;
        }
        setIsLoading(true);
        setResult('');
        setError('');
        try {
            const analysis = await analyzeVideo(prompt, videoFile);
            setResult(analysis);
        } catch (err) {
            setError('Failed to analyze video. See console for details.');
            console.error(err);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="space-y-6 max-w-4xl mx-auto">
            <Section title="Video Analysis with Gemini Pro">
                <div className="space-y-4">
                    <label className="block text-sm font-medium text-slate-400">Upload Video</label>
                    <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-slate-600 border-dashed rounded-md">
                        <div className="space-y-1 text-center">
                             <svg className="mx-auto h-12 w-12 text-slate-500" stroke="currentColor" fill="none" viewBox="0 0 48 48" aria-hidden="true"><path d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"></path></svg>
                            <div className="flex text-sm text-slate-400">
                                <label htmlFor="file-upload" className="relative cursor-pointer bg-slate-800 rounded-md font-medium text-cyan-400 hover:text-cyan-500 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-offset-slate-900 focus-within:ring-cyan-500">
                                    <span>Upload a file</span>
                                    <input id="file-upload" name="file-upload" type="file" className="sr-only" accept="video/*" onChange={handleFileChange} />
                                </label>
                                <p className="pl-1">or drag and drop</p>
                            </div>
                            <p className="text-xs text-slate-500">Video up to 50MB</p>
                            {fileName && <p className="text-sm text-cyan-400 pt-2">{fileName}</p>}
                        </div>
                    </div>

                    <textarea
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        placeholder="What should I look for in this video? (e.g., 'Summarize the key events in this clip')"
                        className="w-full p-2 bg-slate-900 border border-slate-600 rounded-md focus:outline-none focus:ring-2 focus:ring-cyan-500 min-h-[100px]"
                        disabled={isLoading}
                    />
                    <SubmitButton onClick={handleAnalyze} disabled={isLoading || !videoFile || !prompt}>
                        {isLoading ? 'Analyzing...' : 'Analyze Video'}
                    </SubmitButton>
                     {error && <p className="text-red-400">{error}</p>}
                </div>
            </Section>
            {isLoading && <Loader text="Processing video, this may take a moment..." />}
            {result && (
                 <Section title="Analysis Result">
                    <p className="whitespace-pre-wrap text-slate-300">{result}</p>
                </Section>
            )}
        </div>
    );
};

export const ThinkingModePanel: FC = () => {
    const [prompt, setPrompt] = useState('');
    const [result, setResult] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    const handleQuery = async () => {
        if (!prompt.trim()) {
            setError('Please enter a complex query.');
            return;
        }
        setIsLoading(true);
        setResult('');
        setError('');
        try {
            const response = await performComplexQuery(prompt);
            setResult(response);
        } catch (err) {
            setError('An error occurred. See console for details.');
            console.error(err);
        } finally {
            setIsLoading(false);
        }
    };
    
    return (
        <div className="space-y-6 max-w-4xl mx-auto">
            <Section title="Thinking Mode: Complex Queries with Gemini Pro">
                <p className="text-slate-400 mb-4">Leverage Gemini's extended thinking budget for your most demanding tasks, like complex code generation, deep analysis, or multi-step reasoning.</p>
                <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="Enter a complex query... (e.g., 'Draft a business plan for a carbon-neutral vertical farming startup, including market analysis, financial projections, and technology stack.')"
                    className="w-full p-2 bg-slate-900 border border-slate-600 rounded-md focus:outline-none focus:ring-2 focus:ring-cyan-500 min-h-[150px]"
                    disabled={isLoading}
                />
                <div className="mt-4">
                    <SubmitButton onClick={handleQuery} disabled={isLoading}>
                        {isLoading ? 'Processing...' : 'Execute Query'}
                    </SubmitButton>
                </div>
                {error && <p className="text-red-400 mt-4">{error}</p>}
            </Section>
            {isLoading && <Loader text="Executing complex reasoning..." />}
            {result && (
                <Section title="Query Result">
                    <pre className="whitespace-pre-wrap text-slate-300 font-sans">{result}</pre>
                </Section>
            )}
        </div>
    );
};

export const AudioTranscriberPanel: FC = () => {
    const [isRecording, setIsRecording] = useState(false);
    const [transcript, setTranscript] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);

    const startRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaRecorderRef.current = new MediaRecorder(stream);
            mediaRecorderRef.current.ondataavailable = (event) => {
                audioChunksRef.current.push(event.data);
            };
            mediaRecorderRef.current.onstop = handleTranscription;
            audioChunksRef.current = [];
            mediaRecorderRef.current.start();
            setIsRecording(true);
            setTranscript('');
            setError('');
        } catch (err) {
            setError('Microphone access was denied. Please enable it in your browser settings.');
            console.error("Mic access error:", err);
        }
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
        }
    };

    const handleTranscription = async () => {
        setIsLoading(true);
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        try {
            const result = await transcribeAudio(audioBlob);
            setTranscript(result);
        } catch (err) {
            setError('Failed to transcribe audio. See console for details.');
            console.error(err);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="space-y-6 max-w-4xl mx-auto">
            <Section title="Audio Transcription with Gemini Flash">
                <div className="flex flex-col items-center space-y-4">
                    <p className="text-slate-400">Record audio from your microphone and get a real-time transcription.</p>
                    <button
                        onClick={isRecording ? stopRecording : startRecording}
                        className={`relative flex items-center justify-center h-20 w-20 rounded-full transition-all duration-300 ${isRecording ? 'bg-red-600 hover:bg-red-700' : 'bg-cyan-600 hover:bg-cyan-700'} text-white shadow-lg`}
                    >
                         {isRecording && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>}
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" /></svg>
                    </button>
                    <p className="font-semibold">{isRecording ? 'Recording...' : 'Tap to Start Recording'}</p>
                    {error && <p className="text-red-400">{error}</p>}
                </div>
            </Section>
            {isLoading && <Loader text="Transcribing audio..." />}
            {transcript && (
                <Section title="Transcription">
                    <p className="whitespace-pre-wrap text-slate-300">{transcript}</p>
                </Section>
            )}
        </div>
    );
};

export const ImageGeneratorPanel: FC = () => {
    const [prompt, setPrompt] = useState('');
    const [imageUrl, setImageUrl] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const [aspectRatio, setAspectRatio] = useState('1:1');
    const aspectRatios = ["1:1", "16:9", "9:16", "4:3", "3:4"];

    const handleGenerate = async () => {
        if (!prompt.trim()) {
            setError('Please enter a prompt.');
            return;
        }
        setIsLoading(true);
        setImageUrl('');
        setError('');
        try {
            const url = await generateImage(prompt, aspectRatio);
            setImageUrl(url);
        } catch (err) {
            setError('Failed to generate image. See console for details.');
            console.error(err);
        } finally {
            setIsLoading(false);
        }
    };
    
    return (
        <div className="space-y-6 max-w-4xl mx-auto">
            <Section title="Image Generation with Imagen 4">
                <div className="space-y-4">
                    <textarea
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        placeholder="Describe the image you want to create... (e.g., 'A bioluminescent forest at night with a crystal clear river')"
                        className="w-full p-2 bg-slate-900 border border-slate-600 rounded-md focus:outline-none focus:ring-2 focus:ring-cyan-500 min-h-[100px]"
                        disabled={isLoading}
                    />
                    <div>
                        <label className="block text-sm font-medium text-slate-400 mb-2">Aspect Ratio</label>
                         <div className="flex flex-wrap gap-2">
                             {aspectRatios.map(ar => (
                                 <button key={ar} onClick={() => setAspectRatio(ar)} className={`px-4 py-2 text-sm font-medium rounded-md transition ${aspectRatio === ar ? 'bg-cyan-600 text-white' : 'bg-slate-700 hover:bg-slate-600 text-slate-300'}`}>
                                     {ar}
                                 </button>
                             ))}
                         </div>
                    </div>
                    <SubmitButton onClick={handleGenerate} disabled={isLoading}>
                        {isLoading ? 'Generating...' : 'Generate Image'}
                    </SubmitButton>
                    {error && <p className="text-red-400">{error}</p>}
                </div>
            </Section>
            {isLoading && <Loader text="Creating image..." />}
            {imageUrl && (
                <Section title="Generated Image">
                    <img src={imageUrl} alt={prompt} className="rounded-lg shadow-lg mx-auto max-w-full" />
                </Section>
            )}
        </div>
    );
};

export const WebSearchPanel: FC = () => {
    const [prompt, setPrompt] = useState('');
    const [result, setResult] = useState<{ text: string; sources: GroundingChunk[] } | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    const handleSearch = async () => {
        if (!prompt.trim()) {
            setError('Please enter a search query.');
            return;
        }
        setIsLoading(true);
        setResult(null);
        setError('');
        try {
            const response = await searchWeb(prompt);
            setResult(response);
        } catch (err) {
            setError('An error occurred during the search. See console for details.');
            console.error(err);
        } finally {
            setIsLoading(false);
        }
    };
    
    return (
        <div className="space-y-6 max-w-4xl mx-auto">
            <Section title="Web Search with Google Search Grounding">
                <p className="text-slate-400 mb-4">Get up-to-date, factual answers grounded in Google Search results for queries about recent events or information.</p>
                <div className="flex space-x-2">
                    <input
                        type="text"
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && !isLoading && handleSearch()}
                        placeholder="Ask a question... (e.g., 'Who won the latest Formula 1 race?')"
                        className="flex-1 p-2 bg-slate-900 border border-slate-600 rounded-md focus:outline-none focus:ring-2 focus:ring-cyan-500"
                        disabled={isLoading}
                    />
                    <SubmitButton onClick={handleSearch} disabled={isLoading}>
                        {isLoading ? 'Searching...' : 'Search'}
                    </SubmitButton>
                </div>
                 {error && <p className="text-red-400 mt-4">{error}</p>}
            </Section>
            {isLoading && <Loader text="Searching the web..." />}
            {result && (
                <>
                    <Section title="Answer">
                        <pre className="whitespace-pre-wrap text-slate-300 font-sans">{result.text}</pre>
                    </Section>
                    {result.sources.length > 0 && (
                        <Section title="Sources">
                            <ul className="space-y-2">
                                {result.sources.map((source, index) => source.web && (
                                    <li key={index} className="truncate">
                                        <a href={source.web.uri} target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:underline">
                                            {source.web.title || source.web.uri}
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        </Section>
                    )}
                </>
            )}
        </div>
    );
};

type TranscriptEntry = {
    role: 'user' | 'model';
    text: string;
};

export const LiveVoiceChatPanel: FC = () => {
    const [connectionState, setConnectionState] = useState<'disconnected' | 'connecting' | 'connected' | 'error'>('disconnected');
    const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
    const [interimTranscript, setInterimTranscript] = useState({ user: '', model: '' });
    const [errorMessage, setErrorMessage] = useState('');

    const sessionPromiseRef = useRef<ReturnType<typeof connectLiveSession> | null>(null);
    const mediaStreamRef = useRef<MediaStream | null>(null);
    const inputAudioContextRef = useRef<AudioContext | null>(null);
    const outputAudioContextRef = useRef<AudioContext | null>(null);
    const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
    const audioSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
    const nextAudioStartTimeRef = useRef(0);
    const currentInputTranscriptionRef = useRef('');
    const currentOutputTranscriptionRef = useRef('');

    const cleanup = useCallback(() => {
        mediaStreamRef.current?.getTracks().forEach(track => track.stop());
        mediaStreamRef.current = null;
        
        scriptProcessorRef.current?.disconnect();
        scriptProcessorRef.current = null;
        
        inputAudioContextRef.current?.close().catch(console.error);
        inputAudioContextRef.current = null;
        outputAudioContextRef.current?.close().catch(console.error);
        outputAudioContextRef.current = null;

        audioSourcesRef.current.forEach(source => source.stop());
        audioSourcesRef.current.clear();

        // Don't reset connection state here, let the caller decide
        sessionPromiseRef.current = null;
        nextAudioStartTimeRef.current = 0;
        currentInputTranscriptionRef.current = '';
        currentOutputTranscriptionRef.current = '';

    }, []);

    const handleConnect = async () => {
        // FIX: Allow retrying from an error state.
        if (connectionState === 'connecting' || connectionState === 'connected') return;
        
        setConnectionState('connecting');
        setTranscript([]);
        setInterimTranscript({ user: '', model: '' });
        setErrorMessage('');

        try {
            mediaStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
            
            const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
            inputAudioContextRef.current = new AudioContext({ sampleRate: 16000 });
            outputAudioContextRef.current = new AudioContext({ sampleRate: 24000 });

            sessionPromiseRef.current = connectLiveSession({
                onOpen: () => {
                    setConnectionState('connected');
                    const source = inputAudioContextRef.current!.createMediaStreamSource(mediaStreamRef.current!);
                    const scriptProcessor = inputAudioContextRef.current!.createScriptProcessor(4096, 1, 1);
                    scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
                        const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                        const pcmBlob = createBlob(inputData);
                        sessionPromiseRef.current?.then((session) => {
                          session.sendRealtimeInput({ media: pcmBlob });
                        });
                    };
                    source.connect(scriptProcessor);
                    scriptProcessor.connect(inputAudioContextRef.current!.destination);
                    scriptProcessorRef.current = scriptProcessor;
                },
                onMessage: async (message: LiveServerMessage) => {
                    if (message.serverContent?.inputTranscription) {
                        currentInputTranscriptionRef.current += message.serverContent.inputTranscription.text;
                        setInterimTranscript(prev => ({ ...prev, user: currentInputTranscriptionRef.current }));
                    }
                    if (message.serverContent?.outputTranscription) {
                        currentOutputTranscriptionRef.current += message.serverContent.outputTranscription.text;
                        setInterimTranscript(prev => ({ ...prev, model: currentOutputTranscriptionRef.current }));
                    }

                    if (message.serverContent?.turnComplete) {
                        const userInput = currentInputTranscriptionRef.current.trim();
                        const modelOutput = currentOutputTranscriptionRef.current.trim();
                        if (userInput || modelOutput) {
                            setTranscript(prev => [...prev, {role: 'user', text: userInput}, {role: 'model', text: modelOutput}]);
                        }
                        currentInputTranscriptionRef.current = '';
                        currentOutputTranscriptionRef.current = '';
                        setInterimTranscript({ user: '', model: '' });
                    }
                    
                    const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
                    if (base64Audio && outputAudioContextRef.current) {
                        const audioBuffer = await decodeAudioData(decode(base64Audio), outputAudioContextRef.current, 24000, 1);
                        const source = outputAudioContextRef.current.createBufferSource();
                        source.buffer = audioBuffer;
                        source.connect(outputAudioContextRef.current.destination);

                        const currentTime = outputAudioContextRef.current.currentTime;
                        const startTime = Math.max(currentTime, nextAudioStartTimeRef.current);
                        source.start(startTime);
                        
                        nextAudioStartTimeRef.current = startTime + audioBuffer.duration;
                        audioSourcesRef.current.add(source);
                        source.onended = () => audioSourcesRef.current.delete(source);
                    }
                },
                onError: (e: ErrorEvent) => {
                    console.error('Session error:', e);
                    setErrorMessage(`Connection failed: ${e.message || 'The service is unavailable.'}`);
                    setConnectionState('error');
                    cleanup();
                },
                onClose: () => {
                    cleanup();
                    setConnectionState('disconnected');
                },
            });
        } catch (error: any) {
            console.error('Failed to start session:', error);
            setErrorMessage(`Failed to start session: ${error.message || 'Please check microphone permissions.'}`);
            setConnectionState('error');
            cleanup();
        }
    };

    const handleDisconnect = () => {
        sessionPromiseRef.current?.then(session => session.close());
        cleanup();
        setConnectionState('disconnected');
    };

    useEffect(() => {
        return () => {
            sessionPromiseRef.current?.then(session => session.close());
            cleanup();
        }
    }, [cleanup]);

    const getButtonState = () => {
        switch (connectionState) {
            case 'disconnected': return { text: 'Connect', onClick: handleConnect, disabled: false, className: 'bg-cyan-600 hover:bg-cyan-700' };
            case 'connecting': return { text: 'Connecting...', onClick: () => {}, disabled: true, className: 'bg-slate-600' };
            case 'connected': return { text: 'Disconnect', onClick: handleDisconnect, disabled: false, className: 'bg-red-600 hover:bg-red-700' };
            case 'error': return { text: 'Retry', onClick: handleConnect, disabled: false, className: 'bg-amber-600 hover:bg-amber-700' };
        }
    };
    
    const buttonState = getButtonState();

    return (
        <div className="space-y-6 max-w-4xl mx-auto">
            <Section title="Live Voice Chat with Glitch">
                <div className="flex flex-col items-center space-y-4">
                    <p className="text-slate-400 text-center">
                        {connectionState === 'connected' ? 'Connected. Speak now.' : 'Engage in a real-time conversation.'}
                    </p>
                    <button
                        onClick={buttonState.onClick}
                        disabled={buttonState.disabled}
                        className={`relative flex items-center justify-center h-24 w-24 rounded-full transition-all duration-300 ${buttonState.className} text-white shadow-lg focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-900 focus:ring-white`}
                    >
                        {connectionState === 'connected' && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white/50 opacity-75"></span>}
                        <span className="text-lg font-semibold">{buttonState.text}</span>
                    </button>
                    {connectionState === 'error' && errorMessage && (
                        <p className="text-red-400 mt-2 text-center text-sm">{errorMessage}</p>
                    )}
                </div>
            </Section>

            {(transcript.length > 0 || interimTranscript.user || interimTranscript.model) && (
                <Section title="Live Transcript">
                    <div className="space-y-4 max-h-[50vh] overflow-y-auto p-2">
                        {transcript.map((entry, index) => (
                             <div key={index} className={`flex ${entry.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                <div className={`max-w-lg px-4 py-2 rounded-lg ${entry.role === 'user' ? 'bg-cyan-600 text-white' : 'bg-slate-700'}`}>
                                    <p className="font-bold capitalize">{entry.role === 'user' ? 'You' : 'Glitch'}</p>
                                    <p>{entry.text}</p>
                                </div>
                            </div>
                        ))}
                         {interimTranscript.user && (
                              <div className="flex justify-end">
                                <div className="max-w-lg px-4 py-2 rounded-lg bg-cyan-600/50 text-white/80">
                                    <p className="font-bold capitalize">You</p>
                                    <p>{interimTranscript.user}</p>
                                </div>
                            </div>
                         )}
                         {interimTranscript.model && (
                            <div className="flex justify-start">
                                <div className="max-w-lg px-4 py-2 rounded-lg bg-slate-700/50 text-slate-300/80">
                                    <p className="font-bold capitalize">Glitch</p>
                                    <p>{interimTranscript.model}</p>
                                </div>
                            </div>
                         )}
                    </div>
                </Section>
            )}
        </div>
    );
};