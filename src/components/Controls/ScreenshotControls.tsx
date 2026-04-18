import { useState, useEffect, useRef } from 'react';
import { useGameStore } from '../../store/gameStore';
import { nextFrame, prevFrame, goToFrame, exitScreenshotMode } from '../../engine/screenshotOrchestrator';
import { SCREENSHOT_FRAMES } from '../../config/screenshotFrames';

export default function ScreenshotControls() {
  const frameIndex = useGameStore(s => s.screenshotFrameIndex);
  const frameCount = useGameStore(s => s.screenshotFrameCount);
  const frameLabel = useGameStore(s => s.screenshotFrameLabel);
  const category = SCREENSHOT_FRAMES[frameIndex]?.category ?? '';
  const [hidden, setHidden] = useState(false);
  const [captureStatus, setCaptureStatus] = useState<string | null>(null);
  const [folderName, setFolderName] = useState<string | null>(null);
  const dirHandleRef = useRef<FileSystemDirectoryHandle | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // H key toggles visibility, C key captures with delay (move cursor off-screen)
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'h') setHidden(prev => !prev);
      if (e.key === 'c') {
        // 0.5s delay so you can move cursor off-screen
        setCaptureStatus('Capturing in 0.5s...');
        setTimeout(() => captureAndSave(), 500);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  // Clean up stream on unmount
  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach(t => t.stop());
    };
  }, []);

  async function pickFolder() {
    try {
      const handle = await window.showDirectoryPicker();
      dirHandleRef.current = handle;
      setFolderName(handle.name);
    } catch {
      // User cancelled
    }
  }

  async function ensureStream() {
    if (streamRef.current && streamRef.current.active) return streamRef.current;
    // Request tab capture — user picks the tab once, then it stays open
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: {
        displaySurface: 'browser',
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      } as MediaTrackConstraints,
      preferCurrentTab: true,
    } as DisplayMediaStreamOptions);
    streamRef.current = stream;
    return stream;
  }

  async function captureAndSave() {
    const el = containerRef.current;
    setCaptureStatus('Capturing...');

    try {
      // Hide controls before capture
      if (el) el.style.display = 'none';
      await new Promise(r => setTimeout(r, 150));

      const stream = await ensureStream();
      const track = stream.getVideoTracks()[0];
      // @ts-expect-error ImageCapture is available in Chrome/Edge
      const imageCapture = new ImageCapture(track);
      const bitmap = await imageCapture.grabFrame();

      // Draw to canvas and export
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(bitmap, 0, 0);

      // Read current frame info from store (not stale closure)
      const state = useGameStore.getState();
      const currentIndex = state.screenshotFrameIndex;
      const currentLabel = state.screenshotFrameLabel;
      const paddedIndex = String(currentIndex + 1).padStart(2, '0');
      const slug = currentLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      const fileName = `${paddedIndex}-${slug}.png`;

      const blob = await new Promise<Blob>((resolve) =>
        canvas.toBlob(b => resolve(b!), 'image/png')
      );

      if (dirHandleRef.current) {
        const fileHandle = await dirHandleRef.current.getFileHandle(fileName, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(blob);
        await writable.close();
        setCaptureStatus(`Saved: ${fileName}`);
      } else {
        const link = document.createElement('a');
        link.download = fileName;
        link.href = URL.createObjectURL(blob);
        link.click();
        URL.revokeObjectURL(link.href);
        setCaptureStatus(`Downloaded: ${fileName}`);
      }
    } catch (err) {
      setCaptureStatus(`Error: ${err}`);
    } finally {
      if (el) el.style.display = '';
      setTimeout(() => setCaptureStatus(null), 2500);
    }
  }

  if (hidden) return null;

  return (
    <div ref={containerRef} className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[200] pointer-events-auto">
      <div className="bg-black/70 backdrop-blur-xl border border-white/20 rounded-2xl px-6 py-4 shadow-2xl flex flex-col items-center gap-3 min-w-[540px]">
        {/* Category + Frame label */}
        <div className="text-center">
          <span className="text-white/40 text-xs tracking-[0.3em] uppercase font-semibold">
            {category}
          </span>
          <h3 className="text-white text-lg font-bold tracking-wide mt-0.5">
            {frameLabel}
          </h3>
        </div>

        {/* Navigation controls */}
        <div className="flex items-center gap-4 w-full">
          <button
            onClick={prevFrame}
            disabled={frameIndex === 0}
            className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-30 disabled:cursor-not-allowed text-white font-bold text-sm tracking-wider transition-colors"
          >
            PREV
          </button>

          {/* Slider */}
          <input
            type="range"
            min={0}
            max={frameCount - 1}
            value={frameIndex}
            onChange={(e) => goToFrame(parseInt(e.target.value))}
            className="flex-1 h-1.5 accent-blue-500 cursor-pointer"
          />

          <button
            onClick={nextFrame}
            disabled={frameIndex === frameCount - 1}
            className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-30 disabled:cursor-not-allowed text-white font-bold text-sm tracking-wider transition-colors"
          >
            NEXT
          </button>
        </div>

        {/* Capture controls */}
        <div className="flex items-center gap-2 w-full">
          <button
            onClick={pickFolder}
            className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/40 text-amber-300 text-xs font-bold tracking-wider transition-colors"
          >
            {folderName ? `FOLDER: ${folderName}` : 'PICK FOLDER'}
          </button>
          <button
            onClick={captureAndSave}
            className="flex-1 px-4 py-1.5 rounded-lg bg-green-500/20 hover:bg-green-500/40 text-green-300 text-sm font-bold tracking-wider transition-colors"
          >
            CAPTURE
          </button>
          {captureStatus && (
            <span className="text-white/60 text-xs ml-1 truncate max-w-[160px]">
              {captureStatus}
            </span>
          )}
        </div>

        {/* Frame counter + hide + exit */}
        <div className="flex items-center justify-between w-full">
          <span className="text-white/50 text-sm font-mono">
            {frameIndex + 1} / {frameCount}
          </span>
          <span className="text-white/30 text-xs">
            Arrows nav, H hide, C capture
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setHidden(true)}
              className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white/60 text-xs font-bold tracking-wider transition-colors"
            >
              HIDE
            </button>
            <button
              onClick={exitScreenshotMode}
              className="px-3 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/40 text-red-300 text-xs font-bold tracking-wider transition-colors"
            >
              EXIT
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
