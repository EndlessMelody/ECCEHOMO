import type { StagePort } from '../ports/media'

export function createNullStage(): StagePort {
  return {
    async show() {},
    dispose() {},
  }
}
