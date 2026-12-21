# Persistence contract · <change name>   (shared artifact #6, persistence half)

Owner: eh-persistence. API half: link the relevant file in [../../eh-backend/assets/](../../eh-backend/assets/) (do not copy). Consumers: eh-runtime, eh-verification, eh-vn-ui, eh-cache.
Proposal / ADR: <P-xxx@n or "none (class A/B)">  ·  Branch: <feat/...>  ·  Change class: <A read | B write | C schema | D SQLite>

## 1. Schema delta
| Store / field | Before | After | DB_VERSION | schemaVersion | Label |
|---|---|---|---|---|---|
| <store or body.path> | <shape> | <shape> | <n → n> | <n → n> | <FACT/PROPOSAL> |

## 2. Validation (read path, in order)
| Step | Rule | Error code | Message key |
|---|---|---|---|
| unsafe scan | <keys, depth> | corrupt | corrupt |
| envelope | <StoredSlot/PortableSave> | corrupt | corrupt |
| version | <future-schema rule / migration chain> | future-schema | future-schema |
| body | <strict schema> | corrupt | corrupt |
| checksum | <canonical JSON of stored version> | corrupt | corrupt |
| identity | <graphHash / contentVersion> | graph-mismatch | graph-mismatch |
| path | <verifyRun> | corrupt | corrupt |

## 3. Write path
- Transaction stores: <list> · mode readwrite · durability <strict|relaxed + why>
- Prepared before tx: <hash, body>
- Guards: lock <y/n> · lease <y/n> · expectedRevision <y/n per target>

## 4. Conflict and retry examples
| Case | Request | Stored before | Result | Retry rule |
|---|---|---|---|---|
| <same revision twice> | <target, expectedRevision> | <revision> | <conflict expected/actual> | <refresh list, never auto-retry a manual write> |

## 5. Backward / forward compatibility
| Reader build | Stored data | Expected | Test |
|---|---|---|---|
| <old> | <new> | <future-schema, kept> | <id> |
| <new> | <old> | <migrated in memory, row unchanged> | <id> |

## 6. Failure and recovery (rows touched in failure-recovery-matrix.md)
| Row # | Failure | Data effect (must be none) | UI | Test |
|---|---|---|---|---|

## 7. Recovery tests
| ID | Kind (vitest/e2e) | Steps | Expected | Status |
|---|---|---|---|---|

## 8. Rollback
<how to revert code; why no data downgrade is needed>

## 9. Open questions for Core
- <one targeted question per outcome-changing ambiguity>
