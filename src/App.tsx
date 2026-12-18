import React, { useState, useRef, useEffect } from 'react';

interface VoiceOption {
  id: string;
  name: string;
  genderEn: string;
  genderAr: string;
  toneEn: string;
  toneAr: string;
}

interface GeneratedAudio {
  id: string;
  text: string;
  voiceName: string;
  style: string;
  audioUrl: string;
  timestamp: string;
}

const VOICES: VoiceOption[] = [
  { id: 'Fenrir', name: 'Fenrir', genderEn: 'Male', genderAr: 'ذكر', toneEn: 'Rough, Deep and Powerful', toneAr: 'خشن، عميق وقوي' },
  { id: 'Charon', name: 'Charon', genderEn: 'Male', genderAr: 'ذكر', toneEn: 'Deep and Authoritative', toneAr: 'عميق ورسمي' },
  { id: 'Kore', name: 'Kore', genderEn: 'Female', genderAr: 'أنثى', toneEn: 'Warm and Friendly', toneAr: 'دافئ وودود' },
  { id: 'Zephyr', name: 'Zephyr', genderEn: 'Female', genderAr: 'أنثى', toneEn: 'Calm and Soothing', toneAr: 'هادئ ومريح' },
  { id: 'Puck', name: 'Puck', genderEn: 'Male', genderAr: 'ذكر', toneEn: 'Upbeat and Energetic', toneAr: 'حماسي ونشط' }
];

const STYLES = [
  { 
    labelEn: 'Luxurious, Calm & Slow (Majestic)', 
    labelAr: 'فخم، هادئ وبطيء (ملحمي)', 
    value: 'Slow, calm, clear, luxurious and majestic narration with deliberate pauses and rich vocal depth' 
  },
  { 
    labelEn: 'Natural & Conversational', 
    labelAr: 'طبيعي ومحادثة', 
    value: 'Natural, clear and friendly narration' 
  },
  { 
    labelEn: 'Professional News', 
    labelAr: 'إخباري رسمي', 
    value: 'Professional, formal and authoritative news anchor' 
  },
  { 
    labelEn: 'Enthusiastic & Promotional', 
    labelAr: 'حماسي وإعلاني', 
    value: 'Enthusiastic, bright and engaging commercial style' 
  }
];

export default function App() {
  const [lang, setLang] = useState<'en' | 'ar'>('en');
  const [text, setText] = useState('');
  const [selectedVoice, setSelectedVoice] = useState('Fenrir');
  const [selectedStyle, setSelectedStyle] = useState(STYLES[0].value);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [currentAudio, setCurrentAudio] = useState<GeneratedAudio | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (currentAudio?.audioUrl) {
        URL.revokeObjectURL(currentAudio.audioUrl);
      }
    };
  }, [currentAudio]);

  const handleConvert = async () => {
    if (!text.trim()) {
      setError(lang === 'ar' ? 'الرجاء إدخال نص للتحويل.' : 'Please enter text to convert.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          voice: selectedVoice,
          style: selectedStyle
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Conversion failed');
      }

      const binaryString = atob(data.audioData);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
      const url = URL.createObjectURL(blob);

      if (currentAudio?.audioUrl) {
        URL.revokeObjectURL(currentAudio.audioUrl);
      }

      const voiceObj = VOICES.find(v => v.id === selectedVoice);
      const newAudio: GeneratedAudio = {
        id: Date.now().toString(),
        text,
        voiceName: voiceObj ? voiceObj.name : selectedVoice,
        style: selectedStyle,
        audioUrl: url,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      };

      setCurrentAudio(newAudio);
      setIsPlaying(false);
      setCurrentTime(0);
      setText('');
    } catch (err: any) {
      console.error(err);
      setError(err.message || (lang === 'ar' ? 'حدث خطأ أثناء توليد الصوت.' : 'An error occurred during voice generation.'));
    } finally {
      setIsLoading(false);
    }
  };

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().then(() => {
        setIsPlaying(true);
      }).catch(e => console.error(e));
    }
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
      setDuration(audioRef.current.duration || 0);
    }
  };

  const handleEnded = () => {
    setIsPlaying(false);
    setCurrentTime(0);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setCurrentTime(val);
    if (audioRef.current) {
      audioRef.current.currentTime = val;
    }
  };

  const downloadAudio = () => {
    if (!currentAudio) return;
    const a = document.createElement('a');
    a.href = currentAudio.audioUrl;
    a.download = `voice-${Date.now()}.mp3`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  return (
    <div className="min-h-screen bg-[#0f1115] text-[#e1e4e8] flex flex-col font-sans" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      {currentAudio && (
        <audio
          ref={audioRef}
          src={currentAudio.audioUrl}
          onTimeUpdate={handleTimeUpdate}
          onEnded={handleEnded}
          onLoadedMetadata={handleTimeUpdate}
        />
      )}

      {/* Header */}
      <header className="border-b border-[#21262d] bg-[#161b22] px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-[#30363d] flex items-center justify-center font-bold text-[#58a6ff] text-sm border border-[#30363d]">
            VW
          </div>
          <div>
            <h1 className="text-base font-semibold text-[#f0f6fc]">
              {lang === 'ar' ? 'استوديو موجة الصوت' : 'VoiceWave Studio'}
            </h1>
            <p className="text-xs text-[#8b949e]">
              {lang === 'ar' ? 'محول النص إلى كلام المتقدم' : 'Advanced Text-to-Speech Converter'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
            className="text-xs font-medium text-[#f0f6fc] border border-[#30363d] px-3 py-1.5 rounded-lg bg-[#0d1117] hover:bg-[#21262d] transition"
          >
            {lang === 'en' ? 'العربية' : 'English'}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-8 flex flex-col gap-8">
        
        {error && (
          <div className="bg-[#3d1414] border border-[#f85149]/40 text-[#ff7b72] px-4 py-3 rounded-lg text-sm flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="text-[#ff7b72] hover:text-white">✕</button>
          </div>
        )}

        {/* Input Panel */}
        <section className="bg-[#161b22] border border-[#30363d] rounded-xl p-6 shadow-xl flex flex-col gap-5">
          <h2 className="text-sm font-semibold text-[#f0f6fc] uppercase tracking-wider">
            {lang === 'ar' ? 'استوديو توليد الصوت' : 'Voice Generation Studio'}
          </h2>
          
          <div className="flex flex-col gap-2">
            <label className="text-xs font-medium text-[#8b949e]">
              {lang === 'ar' ? 'أدخل النص (يدعم العربية والإنجليزية)' : 'Enter Text (Supports English and Arabic)'}
            </label>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={lang === 'ar' ? 'اكتب أو الصق النص هنا...' : 'Type or paste your text here...'}
              rows={4}
              className="w-full bg-[#0d1117] border border-[#30363d] rounded-lg p-3 text-sm text-[#f0f6fc] placeholder-[#484f58] focus:outline-none focus:border-[#58a6ff] transition resize-y"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <label className="text-xs font-medium text-[#8b949e]">
                {lang === 'ar' ? 'اختر الصوت' : 'Select Voice'}
              </label>
              <select
                value={selectedVoice}
                onChange={(e) => setSelectedVoice(e.target.value)}
                className="w-full bg-[#0d1117] border border-[#30363d] rounded-lg p-2.5 text-sm text-[#f0f6fc] focus:outline-none focus:border-[#58a6ff] transition"
              >
                {VOICES.map(v => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({lang === 'ar' ? `${v.genderAr} - ${v.toneAr}` : `${v.genderEn} - ${v.toneEn}`})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-xs font-medium text-[#8b949e]">
                {lang === 'ar' ? 'أسلوب القراءة' : 'Reading Style'}
              </label>
              <select
                value={selectedStyle}
                onChange={(e) => setSelectedStyle(e.target.value)}
                className="w-full bg-[#0d1117] border border-[#30363d] rounded-lg p-2.5 text-sm text-[#f0f6fc] focus:outline-none focus:border-[#58a6ff] transition"
              >
                {STYLES.map((s, i) => (
                  <option key={i} value={s.value}>
                    {lang === 'ar' ? s.labelAr : s.labelEn}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            disabled={isLoading || !text.trim()}
            onClick={handleConvert}
            className="w-full py-3 rounded-lg bg-[#238636] hover:bg-[#2ea043] text-white font-medium text-sm transition disabled:opacity-50 disabled:cursor-not-allowed shadow-md flex items-center justify-center gap-2 mt-2"
          >
            {isLoading ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                <span>{lang === 'ar' ? 'جاري توليد الصوت...' : 'Generating Voice...'}</span>
              </>
            ) : (
              <span>{lang === 'ar' ? 'تحويل إلى صوت' : 'Convert to Speech'}</span>
            )}
          </button>
        </section>

        {/* Single Active Generated Output Box */}
        {currentAudio && (
          <section className="flex flex-col gap-4 animate-fade-in">
            <h3 className="text-xs font-semibold text-[#8b949e] uppercase tracking-wider">
              {lang === 'ar' ? 'نتيجة الصوت المولّد' : 'Generated Audio Result'}
            </h3>
            <div className="bg-[#161b22] border border-[#30363d] rounded-xl p-6 shadow-xl flex flex-col gap-5">
              <div className="flex items-center justify-between text-xs text-[#8b949e] border-b border-[#21262d] pb-3">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[#58a6ff] px-2.5 py-1 rounded bg-[#0d1117] border border-[#30363d]">
                    {currentAudio.voiceName}
                  </span>
                  <span>•</span>
                  <span>{currentAudio.timestamp}</span>
                </div>
                <button
                  onClick={downloadAudio}
                  className="px-3 py-1.5 rounded bg-[#238636] hover:bg-[#2ea043] text-white text-xs font-medium transition flex items-center gap-1 shadow"
                >
                  {lang === 'ar' ? 'تحميل MP3' : 'Download MP3'}
                </button>
              </div>

              <p className="text-sm text-[#f0f6fc] leading-relaxed font-normal bg-[#0d1117] p-4 rounded-lg border border-[#21262d]">
                {currentAudio.text}
              </p>

              <div className="flex flex-col gap-3 bg-[#0d1117] p-4 rounded-lg border border-[#21262d]">
                <div className="flex items-center gap-4">
                  <button
                    onClick={togglePlay}
                    className="w-10 h-10 rounded-lg bg-[#21262d] hover:bg-[#30363d] text-[#f0f6fc] flex items-center justify-center border border-[#30363d] transition shrink-0 font-medium"
                  >
                    {isPlaying ? (lang === 'ar' ? 'إيقاف مؤقت' : 'Pause') : (lang === 'ar' ? 'تشغيل' : 'Play')}
                  </button>

                  <div className="flex-1 flex flex-col gap-1">
                    <div className="flex justify-between text-xs text-[#8b949e] font-mono">
                      <span>{formatTime(currentTime)}</span>
                      <span>{formatTime(duration)}</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max={duration || 100}
                      value={currentTime}
                      onChange={handleSeek}
                      className="w-full h-1.5 bg-[#21262d] rounded-lg appearance-none cursor-pointer accent-[#58a6ff]"
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
