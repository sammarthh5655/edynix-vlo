import React, { useState, useEffect } from 'react';
import { GoogleGenAI } from "@google/genai";
import { Loader2, Download, ArrowLeft, Send } from 'lucide-react';

type ToolType = 'text-to-image' | 'thumbnail-maker' | null;

export default function ExtraToolsApp() {
  const [activeTool, setActiveTool] = useState<ToolType>(null);
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hasApiKey, setHasApiKey] = useState(false);

  useEffect(() => {
    const checkKey = async () => {
      if ((window as any).aistudio?.hasSelectedApiKey) {
        const hasKey = await (window as any).aistudio.hasSelectedApiKey();
        setHasApiKey(hasKey);
      }
    };
    checkKey();
  }, []);

  useEffect(() => {
    const handleOpenTool = (e: any) => {
      setActiveTool(e.detail);
      resetTool();
    };
    window.addEventListener('open-extra-tool', handleOpenTool);
    return () => window.removeEventListener('open-extra-tool', handleOpenTool);
  }, []);

  const resetTool = () => {
    setPrompt('');
    setResultImage(null);
    setError(null);
    setLoading(false);
  };

  const handleSelectKey = async () => {
    if ((window as any).aistudio?.openSelectKey) {
      await (window as any).aistudio.openSelectKey();
      setHasApiKey(true);
    }
  };

  const getAI = () => {
    // For high-quality models and video, we must use the platform-provided API key
    const apiKey = process.env.API_KEY || import.meta.env.VITE_API_KEY;
    if (!apiKey) throw new Error('API key not found. Please select an API key.');
    return new GoogleGenAI({ apiKey });
  };

  const handleApiError = (err: any, type: string) => {
    console.error(`API Error (${type}):`, err);
    const errMsg = err.message || '';
    if (errMsg.includes('Requested entity was not found') || errMsg.includes('API key not valid')) {
      setHasApiKey(false);
      setError('Your API key is invalid or not found. Please select it again.');
    } else {
      setError(errMsg || `Failed to generate ${type}`);
    }
  };

  const handleTextToImage = async () => {
    if (!prompt) return;
    setLoading(true);
    setError(null);
    try {
      const ai = getAI();
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-image-preview',
        contents: { parts: [{ text: prompt }] },
        config: { imageConfig: { aspectRatio: "16:9", imageSize: "4K" } }
      });

      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          setResultImage(`data:image/png;base64,${part.inlineData.data}`);
          break;
        }
      }
    } catch (err: any) {
      handleApiError(err, 'image');
    } finally {
      setLoading(false);
    }
  };

  const handleThumbnailMaker = async () => {
    if (!prompt) return;
    setLoading(true);
    setError(null);
    try {
      const ai = getAI();
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-image-preview',
        contents: { parts: [{ text: `Create a highly engaging, professional YouTube thumbnail for: ${prompt}. Use vibrant colors, bold readable text, high contrast, and a cinematic composition.` }] },
        config: { imageConfig: { aspectRatio: "16:9", imageSize: "4K" } }
      });

      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          setResultImage(`data:image/png;base64,${part.inlineData.data}`);
          break;
        }
      }
    } catch (err: any) {
      handleApiError(err, 'thumbnail');
    } finally {
      setLoading(false);
    }
  };

  if (!activeTool) return null;

  return (
    <div className="min-h-screen bg-black text-white p-6 flex flex-col items-center">
      <header className="w-full max-w-4xl flex items-center justify-between mb-12">
        <button 
          onClick={() => {
            setActiveTool(null);
            (window as any).showMoreTools();
          }}
          className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors uppercase tracking-widest font-bold text-sm"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Tools
        </button>
        <h1 className="text-2xl font-extrabold uppercase tracking-tighter">
          {activeTool.replace(/-/g, ' ')}
        </h1>
        <div className="w-24"></div>
      </header>

      <main className="w-full max-w-2xl bg-white/5 border border-white/10 p-8 space-y-8">
        {!hasApiKey ? (
          <div className="text-center space-y-6 p-8 border border-white/20 bg-black/50">
            <h2 className="text-xl font-bold uppercase tracking-widest">API Key Required</h2>
            <p className="text-gray-400 text-sm">
              High-quality image and video generation requires a Google Cloud API key with billing enabled.
            </p>
            <button 
              onClick={handleSelectKey}
              className="px-6 py-3 bg-white text-black font-bold uppercase tracking-widest hover:bg-gray-200 transition-colors"
            >
              Select API Key
            </button>
          </div>
        ) : (
          <>
            <div className="space-y-4">
              <label className="block text-xs font-bold uppercase tracking-widest text-gray-400">
                Describe what you want to create
              </label>
              
              <textarea 
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="e.g. A futuristic cyberpunk city at night with neon lights..."
                className="w-full bg-black border border-white/20 p-4 outline-none focus:border-white transition-colors min-h-[100px] resize-none"
              />
            </div>

            <button 
              onClick={() => {
                if (activeTool === 'text-to-image') handleTextToImage();
                if (activeTool === 'thumbnail-maker') handleThumbnailMaker();
              }}
              disabled={loading}
              className="w-full py-4 bg-white text-black font-bold uppercase tracking-widest hover:bg-gray-200 transition-all hover:scale-[1.02] flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <><Loader2 className="w-5 h-5 animate-spin" /> Processing...</>
              ) : (
                <><Send className="w-5 h-5" /> Generate</>
              )}
            </button>

            {error && (
              <div className="p-4 bg-red-500/10 border border-red-500/50 text-red-500 text-sm font-bold uppercase tracking-widest">
                {error}
              </div>
            )}

            {resultImage && (
              <div className="space-y-4 pt-8 border-t border-white/10">
                <h3 className="text-sm font-bold uppercase tracking-widest">Generated Result</h3>
                <div className="relative group">
                  <img src={resultImage} alt="Result" className="w-full border border-white/20" />
                  <a 
                    href={resultImage} 
                    download="edynix-result.png"
                    className="absolute top-4 right-4 p-2 bg-black/80 border border-white/20 opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <Download className="w-5 h-5" />
                  </a>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
