---
type: asset
tags: [eccehomo, skills, eh-media]
---

# Cue lifetime across a Load (epoch bump)

Labels: FACT = matches `src/app/mediaEffects.ts` and `src/app/createSession.ts` on 2026-12-18; PROPOSAL = what a real adapter must add.

## 1. State of one dispatched cue

```mermaid
stateDiagram-v2
    [*] --> Candidate: enter(step) on NODE_ENTERED or RESTORED
    Candidate --> Settled: assetId null (skipped before routing, FACT)
    Candidate --> Reported: resolve() fails or wrong channel → 'unresolved' (FACT)
    Candidate --> Dropped: RESTORED and slot is one-shot (voice, video, sheet) (FACT)
    Candidate --> Queued: resolved Work, sorted by atMs then id
    Queued --> Queued: paused (reading clock) → wait for subscribePause
    Queued --> Dispatched: activeNow() ≥ start + atMs → port.show/play(cue, context)
    Queued --> Cancelled: retire() before due (timer disarmed, work cleared)
    Dispatched --> Settled: port promise resolves
    Dispatched --> Reported: port throws/rejects while isCurrent() → 'adapter-failed'
    Dispatched --> Cancelled: owner.live=false then controller.abort() (Load, Title, replacement)
    Cancelled --> Cancelled: late callback checks isCurrent()=false → no write (adapter duty, PROPOSAL for real ports)
    Settled --> [*]
    Reported --> [*]
    Dropped --> [*]
    Cancelled --> [*]
```

## 2. Sequence: Quick Load while an epoch-1 video and voice are still running

```mermaid
sequenceDiagram
    autonumber
    participant UI as UI (dispatch)
    participant S as createSession.send
    participant E as reduce (engine)
    participant M as mediaEffects
    participant V as VideoPort / AudioPort (epoch 1 owner)
    participant St as StagePort (epoch 2 owner)
    UI->>S: QUICK_LOAD → RESTORE command
    S->>E: reduce(run e1, RESTORE)
    E-->>S: next {epoch: 2, nodeId same}, effects [RESTORED]
    S->>M: retire(next) inside actor assign
    Note over M: transient owner.live=false, durable owners live=false (epoch changed); entry cleared
    S->>S: actor publishes snapshot (view for epoch 2)
    S->>M: release()
    M->>V: disarm timer, unsubscribe pause, controller.abort()
    V-->>V: abort listener: pause(), detach src, cancelVideoFrameCallback (PROPOSAL)
    S->>M: enter(step, enteredAt)
    M->>St: show([background], ctx{epoch 2}) durable rebuilt
    Note over M: voice, video, sheet SFX are NOT rebuilt (restored branch)
    V--)V: late rVFC / play() rejection (AbortError) arrives
    V->>V: if (!ctx.isCurrent()) return  ← must not touch DOM, gain, scene
    Note over UI: view object for epoch 2 unchanged (mediaSession.test.ts:18 asserts toBe(restored))
```

## 3. Durable vs one-shot on each command

| Command (engine) | Epoch | Durable background / actor / bgm | One-shot voice / video / SFX cues |
|---|---|---|---|
| START | +1 | released, rebuilt from entry node | started (enter) |
| ADVANCE / CHOOSE | same | kept if the assetId is the same, replaced (old owner aborted) if it changes, kept through null lines and choices (test `mediaEffects.test.ts:183`) | previous node's transient owner aborted; new node's started |
| RESTORE (Load, Quick Load) | +1 | all owners released, rebuilt from the loaded node | old ones aborted; **not** replayed for the loaded node |
| RETURN_TITLE | +1 | released | aborted |
| Failed LOAD (empty slot) | unchanged | untouched | untouched (state object unchanged, no retire) |
