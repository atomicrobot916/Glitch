
import React, { useState, FC, ReactNode } from 'react';
import { Feature } from './types';
import { FEATURE_ICONS } from './constants';
import { 
    ChatBotPanel, 
    VideoAnalyzerPanel, 
    ThinkingModePanel, 
    AudioTranscriberPanel, 
    ImageGeneratorPanel, 
    WebSearchPanel,
    LiveVoiceChatPanel
} from './components/FeaturePanels';

const App: FC = () => {
    const [activeFeature, setActiveFeature] = useState<Feature>(Feature.CHAT);

    const renderFeaturePanel = () => {
        switch (activeFeature) {
            case Feature.CHAT:
                return <ChatBotPanel />;
            case Feature.VIDEO_ANALYSIS:
                return <VideoAnalyzerPanel />;
            case Feature.THINKING_MODE:
                return <ThinkingModePanel />;
            case Feature.AUDIO_TRANSCRIPTION:
                return <AudioTranscriberPanel />;
            case Feature.IMAGE_GENERATION:
                return <ImageGeneratorPanel />;
            case Feature.WEB_SEARCH:
                return <WebSearchPanel />;
            case Feature.LIVE_VOICE_CHAT:
                return <LiveVoiceChatPanel />;
            default:
                return <div className="text-center p-8">Select a feature to begin.</div>;
        }
    };

    return (
        <div className="flex h-screen bg-slate-900 font-sans">
            <Sidebar activeFeature={activeFeature} setActiveFeature={setActiveFeature} />
            <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
                {renderFeaturePanel()}
            </main>
        </div>
    );
};

// Sidebar Component defined in the same file to reduce file count
interface SidebarProps {
    activeFeature: Feature;
    setActiveFeature: (feature: Feature) => void;
}

const Sidebar: FC<SidebarProps> = ({ activeFeature, setActiveFeature }) => {
    return (
        <nav className="flex flex-col w-64 bg-slate-950 border-r border-slate-800 p-4 space-y-2">
            <div className="text-center py-4 mb-4">
                <h1 className="text-2xl font-bold text-cyan-400">Glitch</h1>
                <p className="text-xs text-slate-500">AI Assistant</p>
            </div>
            {Object.values(Feature).map((feature) => (
                <SidebarButton
                    key={feature}
                    icon={FEATURE_ICONS[feature]}
                    isActive={activeFeature === feature}
                    onClick={() => setActiveFeature(feature)}
                >
                    {feature}
                </SidebarButton>
            ))}
        </nav>
    );
};

interface SidebarButtonProps {
    icon: ReactNode;
    isActive: boolean;
    onClick: () => void;
    children: ReactNode;
}

const SidebarButton: FC<SidebarButtonProps> = ({ icon, isActive, onClick, children }) => {
    const baseClasses = "flex items-center space-x-3 p-3 rounded-lg text-left w-full transition-all duration-200 ease-in-out transform hover:scale-105";
    const activeClasses = "bg-cyan-500/10 text-cyan-400 shadow-md";
    const inactiveClasses = "text-slate-400 hover:bg-slate-800/50 hover:text-slate-200";

    return (
        <button
            onClick={onClick}
            className={`${baseClasses} ${isActive ? activeClasses : inactiveClasses}`}
        >
            {icon}
            <span className="font-medium">{children}</span>
        </button>
    );
};

export default App;