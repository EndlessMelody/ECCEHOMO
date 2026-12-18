import type { AudioPort, VideoPort } from '../ports/media'

export function createSilentAudio(): AudioPort {
  return {
    async play() {},
    dispose() {},
  }
}

export function createNullVideo(): VideoPort {
  return {
    async play() {},
    dispose() {},
  }
}
