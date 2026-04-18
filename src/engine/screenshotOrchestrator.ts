import { useGameStore } from '../store/gameStore';
import { SCREENSHOT_FRAMES } from '../config/screenshotFrames';

export function enterScreenshotMode() {
  const store = useGameStore.getState();
  store.setScreenshotMode(true);
  store.setScreenshotFrameCount(SCREENSHOT_FRAMES.length);

  // Enable video mode if not already
  if (!store.isVideoMode) {
    store.toggleVideoMode();
  }

  goToFrame(0);
}

export function exitScreenshotMode() {
  const store = useGameStore.getState();
  store.setScreenshotMode(false);
  store.newGame();
}

export function goToFrame(index: number) {
  const clamped = Math.max(0, Math.min(index, SCREENSHOT_FRAMES.length - 1));
  const frame = SCREENSHOT_FRAMES[clamped];

  frame.apply();

  const store = useGameStore.getState();
  store.setScreenshotFrameIndex(clamped);
  store.setScreenshotFrameLabel(frame.label);
}

export function nextFrame() {
  const current = useGameStore.getState().screenshotFrameIndex;
  if (current < SCREENSHOT_FRAMES.length - 1) {
    goToFrame(current + 1);
  }
}

export function prevFrame() {
  const current = useGameStore.getState().screenshotFrameIndex;
  if (current > 0) {
    goToFrame(current - 1);
  }
}

export function getFrameCount() {
  return SCREENSHOT_FRAMES.length;
}

export function getFrameLabel(index: number) {
  return SCREENSHOT_FRAMES[index]?.label ?? '';
}

export function getFrameCategory(index: number) {
  return SCREENSHOT_FRAMES[index]?.category ?? '';
}
