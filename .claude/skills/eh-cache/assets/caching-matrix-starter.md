# Caching matrix · starter (eh-cache shared artifact #7)

Owner: eh-cache. Consumers: eh-backend (route headers), eh-persistence (durable layer rows), eh-performance (cold/warm timings), eh-verification (trace evidence). Fill every cell; write `UNKNOWN — <what would establish it>` rather than leaving one blank. Label each header value PROPOSAL until a host sends it, OBSERVATION once traced (host, date, tool).

Release: `buildId=` · `contentVersion=` · `graphHash=` · host: · date:

## 1. Matrix by resource and layer
| Resource (URL or key) | Layer | Owner | Cache key | Lifetime / Cache-Control | Validator | Update path | Eviction | Rollback | Private? |
|---|---|---|---|---|---|---|---|---|---|
| | browser HTTP | | | | | | | | |
| | CDN / shared | | | | | | | | |
| | Cache API | | | | | | | | |
| | memory | | | | | | | | |
| | durable | | | | | | | | |

Layer reminders: the Cache API ignores HTTP headers and never expires entries; durable storage is not a cache and is never evicted by policy; a shared layer must never hold a personal response.

## 2. Version identifiers
| Identifier | Produced by | Carried by (URL, save field, storage key) | Checked where | On mismatch the player sees |
|---|---|---|---|---|
| | | | | |

## 3. Invalidation plan
| Change type | URLs that change | What is revalidated | What is purged | What must be kept, and for how long | Player-visible effect |
|---|---|---|---|---|---|
| code only | | | | | |
| content (graph) | | | | | |
| headers / host | | | | | |
| rollback | | | | | |

## 4. Stale-version recovery checks
| # | Scenario | Setup | Expected | Evidence (command or trace) | Status |
|---|---|---|---|---|---|
| R1 | stale HTML after deploy | | | | |
| R2 | missing lazy chunk in an old tab | | | | |
| R3 | save from previous graph | | | | |
| R4 | private response in shared cache | | | | |
| R5 | worker present without proposal | | | | |

## 5. Cold and warm traces
See `references/trace-procedure.md`. One row per request per step (C1, W1, W2, D1, F1): URL, status, Cache-Control, validator, served from, transfer size, Age / CDN hit. Mark unmeasured steps UNKNOWN.

## 6. Decisions raised for Core
| DR id | Question | Options | Recommended | Reversible? |
|---|---|---|---|---|
| | | | | |
