import type { LineNode } from '../contracts/graph'
import type { Stamp } from '../contracts/runtime'
import type { z } from 'zod'

export type MediaCue = Readonly<z.infer<typeof LineNode>['cues'][number]>
export type AudioChannel = 'bgm' | 'voice' | 'sfx'
export type MediaChannel = 'stage' | AudioChannel | 'video'
export type MediaSource = 'background' | 'actor' | 'bgm' | 'voice' | 'video' | 'sheet'

/** Adapters receive work when due. Guard writes with isCurrent and release only owned handles on abort. */
export type MediaContext = Readonly<Stamp> & {
  source: MediaSource
  signal: AbortSignal
  isCurrent(): boolean
}

export interface StagePort {
  show(cues: readonly MediaCue[], context: MediaContext): Promise<void>
  dispose(): void
}

export interface AudioPort {
  play(channel: AudioChannel, cue: MediaCue, context: MediaContext): Promise<void>
  dispose(): void
}

export interface VideoPort {
  play(cue: MediaCue, context: MediaContext): Promise<void>
  dispose(): void
}

export type MediaPorts = { stage: StagePort; audio: AudioPort; video: VideoPort }
