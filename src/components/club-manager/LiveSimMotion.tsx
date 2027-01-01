/* Round 1101: the pitch moved to src/components/pitch-motion, so more than one game can draw on it.
   This file is Club Manager's side of the seam: the names it always exported, the viewer's own
   styles, and one compile time proof that the engine's feed line fits the shared part. */
import { memo } from 'react';
import type { LiveFeedEvent } from '@/lib/clubManager';
import { LivePitchPlayer as PitchPlayer } from '@/components/pitch-motion/motion';
import type { PitchEvent } from '@/components/pitch-motion/contract';
import './LiveSimMotion.css';

// The parent moves the player's position and hit area on every frame.
// Only redraw the SVG when its kit, appearance, selection or pose changes.
export const LivePitchPlayer = memo(PitchPlayer);
export { actionFrame, useLiveSimMotion } from '@/components/pitch-motion/motion';
export type { MotionPlayer, MotionScene, MotionEvent, MotionFrame } from '@/components/pitch-motion/motion';

const feedFits = (e: LiveFeedEvent): PitchEvent => e; void feedFits;
