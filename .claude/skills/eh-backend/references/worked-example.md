# eh-backend · worked example

Jargon on first use:
- **Idempotent**: sending the same request twice has the same effect as sending it once (RFC 9110 §9.2.2).
- **Optimistic concurrency**: no lock is held. Each write says which version it was based on, and the server refuses the write if that version is no longer current.
- **Precondition**: a header such as `If-Match` that makes the server apply a request only if a condition holds.
- **Fingerprint**: a hash of the parts of a request that must match for a retry to count as "the same request".
- **inject**: Fastify's in-process fake HTTP request, run without opening a port.

Labels follow the [shared decision record](../../../../docs/skills/shared/decision-record.md). No Psyche PROTOTYPE content is used: the backend never sees story data.

## Case A (main): "Thêm endpoint đồng bộ save có kiểm tra revision"

Request as a developer might phrase it: add a server endpoint so a save made on the laptop can be continued on the phone, and check the revision.

**Step 0, classify.** §14 line 607 says the backend receives no saves (DESIGN). So everything below is a **PROPOSAL** design aid. In real work the skill writes the contract and the questions for Core, then STOPs before touching `server/`.

### Rejected version
```
POST /api/v1/saves
{ "slot": "manual-02", "revision": 3, "save": { ...SaveBody } }
→ server: UPDATE saves SET body=?, revision=? WHERE slot=?   (always 200)
```
Problems you can observe:
1. **Lost update.** Phone at revision 2 and laptop at revision 2 both save. The phone's request arrives second and silently replaces the laptop's progress. Nobody sees an error.
2. **Retry double-apply.** The laptop sends a save. The server commits it, then the Wi-Fi drops before the response comes back. The client retries. A version that does `revision = revision + 1` creates revision 4 from a request meant to make revision 3. A version that takes `revision` from the client trusts a field the local store never accepts from outside (`src/storage/codec.test.ts:42`, "slot/revision/savedAt smuggled in").
3. **No owner.** `slot` is global. Any caller overwrites any player's slot.
4. **Privacy.** The handler logs `request.body` while debugging. `run.decisions` (the choice sequence §14 forbids collecting) ends up in log files.

### Improved version (PROPOSAL)
Full contract: [../assets/api-contract-save-sync-PROPOSAL.md](../assets/api-contract-save-sync-PROPOSAL.md).
```
PUT /api/v1/saves/manual-02
If-Match: "r2"
Idempotency-Key: "5b0c...uuid"
Content-Type: application/json
{ ...SaveBody, "checksum": "<sha256>" }      // no slot / revision / savedAt keys
```
Fingerprint and checksum are computed first. Then the server runs one synchronous `BEGIN IMMEDIATE` transaction (nothing inside awaits):
1. Look up `(owner, key)`. Same fingerprint → return the stored response (200, `ETag: "r3"`). Other fingerprint → 422. (No "in progress" case: an uncommitted key is invisible, so the draft's 409 is not used.)
2. No precondition header → 428 (checked before the transaction).
3. Copy the current row to the backup table, then `UPDATE … SET revision = revision + 1 … WHERE revision = 2`. `changes === 0` → roll back, 412 `{ code: "revision-mismatch", currentRevision }`.
4. Store the response under the key, commit.
The client sends its last **server** revision, never its local `StoredSlot.revision`, and coalesces offline saves per slot (see the contract, "Client revision tracking").
4. Log reqId, route, status, revision numbers. No body, no key value.

### Observable difference
| Scenario | Rejected | Improved |
|---|---|---|
| Two devices from r2 | second write wins silently | second gets 412 with `currentRevision: 3`; the player chooses "load newer" or "save to another slot" |
| Lost response, retry | r4 created, or client-chosen revision trusted | retry replays the original 200 with r3; no r4 |
| Retry after another device moved to r4 | overwrites r4 | key K is already done → stored r3 response; any *new* save from this device carries `If-Match: "r3"` → 412 |
| Three offline saves, then online | three PUTs; second and third get false 412 against the player's own save (rejected design keeps a queue per save) | one coalesced PUT with `If-Match: "r2"` → 200 r3 |
| Logs | contain decisions | contain only numbers and status |

### The test
Sequence S1–S4 in [lifecycle-tests.md](lifecycle-tests.md): create r1, update to r2 with key K2, retry K2 with the same `If-Match: "r1"` → 200 and `ETag: "r2"` (not r3) with the slot row and backup byte-equal to before the retry, then device B with key K3 and `If-Match: "r1"` → 412 with `currentRevision: 2`, and the slot row is unchanged. S9 (expired key → 412, no write), S10 (two connections, never a second write) and S12 (offline coalescing) cover what one connection cannot show. A pass against the rejected design is impossible: the retry returns r3.

The same rule already holds locally: `src/storage/store.test.ts:48` shows that a wrong expected revision is a conflict and changes nothing.

## Case B (second failure scenario): completions retry storm behind a misconfigured proxy
DESIGN route, so this is a real risk once `server/` exists.
- Setup: the server runs behind a reverse proxy, but `trustProxy` is off. `request.ip` is then the proxy's address for every player (R11-S05: the default key uses the forwarded header only with `trustProxy`).
- Failure: all players share one bucket of the proposed 20/min budget. During a playtest, the 21st completion in a minute gets 429. Clients retry on 429, as §14 tells them to. Because every client backs off on the same 2/5/15 s schedule, they come back in waves and keep the shared bucket full.
- Fix: set `trustProxy` to the exact proxy address Core configures (never `true` on a public host); keep jitter on the client; honour `Retry-After`.
- Test: inject with `remoteAddress` fixed and two different `x-forwarded-for` values. With `trustProxy` set they get separate buckets (third request from A → 429, B → 201). With it unset both share one bucket.

## Case C (when to avoid the technique)
Do not add `Idempotency-Key`, preconditions or a key table to `POST /api/v1/completions`. The event is write-once and already carries a client UUID (`eventId`). `ON CONFLICT DO NOTHING` plus a read-back compare gives the same guarantee with one table and no TTL (DR-eh-backend-02). Likewise, do not add a precondition to `GET /api/v1/health`. It is safe and changes nothing.

More generally, avoid the save-sync design whenever export/import (`PortableSave`, `src/contracts/save.ts:84`) can move a save between devices. It needs no server, no identity and no new privacy text.

## Contradictory evidence: 409 or 422 for a reused identifier?
- §14 line 651 (DESIGN): same `eventId` with a different payload → 409.
- IETF draft-09 §2.7 (external, Internet-Draft): key reused with a different payload → 422.
Handling, per the shared ranking: design intent outranks an external draft. The two are also about different things. In §14 the ID names the stored resource, so a different body conflicts with the resource state (RFC 9110 409). In the draft the key is request metadata. Keep both visible (DR-eh-backend-03), give them different `code` values, and ask Core one question only if the draft becomes an RFC that changes its code. Never "fix" §14 yourself: edits to `docs/system-design.md` need Core.
