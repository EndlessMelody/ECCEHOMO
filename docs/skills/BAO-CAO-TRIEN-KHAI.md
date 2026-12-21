---
type: report
lang: vi
tags: [eccehomo, skills, report]
date: 2026-12-19
---

# Báo cáo triển khai thư viện skill `eh-*` cho ECCEHOMO

Gửi Core (Melody). Báo cáo mô tả những gì đã làm, số liệu đo thật, và những gì còn mở. Tài liệu kỹ thuật và hướng dẫn nghiên cứu viết bằng tiếng Anh theo yêu cầu. Chỉ báo cáo này viết bằng tiếng Việt.

## 1. Tóm tắt
- Đã tạo **15 skill** trong `.claude/skills/eh-*`. Mỗi skill có `SKILL.md`, `references/`, `assets/` (một bản mẫu trống và một ví dụ điền sẵn). 13/15 skill có script kiểm tra kèm test.
- Đã tạo **5 agent vai trò chỉ đọc** trong `.claude/agents/`: A1–A4 và một researcher tham số hóa. Claude Code đã tự phát hiện cả 5 agent (QUAN SÁT: chúng xuất hiện trong danh sách agent type của phiên này ngay sau khi tạo file).
- Phần tích hợp gồm catalog `docs/skills/README.md`, luật định tuyến `docs/skills/routing.json`, router tất định `tools/skills/route.mjs`, bộ kiểm tra cấu trúc `tools/skills/check.mjs`, chỉ mục nguồn `docs/skills/sources.json` (154 nguồn đã mở và kiểm, 5 đang chờ, 14 không truy cập được), sổ 9 artifact dùng chung `docs/skills/artifacts.json` và manifest tiếp tục công việc `docs/skills/manifest.json`.
- Không đổi gameplay, canon, art direction, save, dependency, `.claude/settings.json`, hook hay CI. Không commit, không push. Toàn bộ thay đổi nằm trong các đường dẫn ở mục 9.

## 2. Cách thực hiện, nói thật về quy trình
- **Đa agent có thật.** 1 điều phối (phiên này), 4 trợ lý (A1 taxonomy, A3 integration, A4 evaluation, cùng một A4b độc lập viết bộ test thứ ba) và 15 researcher độc lập R01–R15, mỗi người một chủ đề. Thêm một agent đọc tài liệu chính thức Claude Code.
- **A2 (thủ thư nguồn) chưa chạy thành một agent riêng.** Phần kiểm nguồn do từng researcher tự mở và ghi lại, rồi `build-sources.mjs` gom và kiểm trùng ID. Đây là khoảng trống so với yêu cầu, xem mục 8.
- **Bị gián đoạn 3 lần** vì hết hạn mức sử dụng (HTTP 429). Mỗi lần, agent được tiếp tục với transcript còn nguyên. Manifest ghi trạng thái để phiên sau có thể tiếp tục.
- **Lệch so với kit (D-S06).** Kit muốn chỉ điều phối viên ghi file. Ở đây mỗi researcher viết bản nháp trong đúng thư mục skill của mình, còn điều phối viên tích hợp: routing, catalog, nguồn, artifact, khối CLAUDE.md và kiểm tra.
- **Đường dẫn Claude Code thay cho Codex (D-S01).** Repo chạy Claude Code nên dùng `.claude/skills`, `.claude/agents` và `CLAUDE.md`. Không tạo `.agents/`, `openai.yaml` hay `AGENTS.md`. Hành vi Codex chưa được kiểm (KHÔNG RÕ).

## 3. Danh sách skill và artifact

| Skill | Artifact chính (★ = chủ sở hữu artifact dùng chung) | Script, test đã chạy | Nguồn đã kiểm / chờ / lỗi |
|---|---|---|---|
| eh-story | ★#1 story bible, scene brief, beat sheet, voice samples | check-scene-brief 9/9 | 8 / 2 / 1 |
| eh-continuity | ★#2 continuity ledger, knowledge matrix | check-ledger 8/8 | 8 / 0 / 2 |
| eh-psyche | stat glossary, transition table, item ledger | audit-psyche 5/5 | 5 / 1 / 1 |
| eh-game-theory | ★#3 decision model, dominance audit | dominance-audit 10/10 | 5 / 1 / 0 |
| eh-theology | ★#4 dossier thần học/triết học, tradition matrix, motif register | check-dossier 11/11 | 20 / 0 / 4 |
| eh-existential | argument map, counterreading, cột triết học của dossier #4 | không cần script | 11 / 1 / 1 |
| eh-vn-ui | ★#5 UI state matrix và giao thức ảnh chụp đối chứng | check-capture-manifest 6/6 | 10 / 0 / 1 |
| eh-a11y-i18n | grapheme samples, focus order, bằng chứng a11y | grapheme-check 10/10 | 14 / 0 / 0 |
| eh-runtime | transition matrix, command trace, fake-clock test | không có script; vitest engine 24/24 | 10 / 0 / 0 |
| eh-media | cue sheet, lifetime diagram, media ledger | check-media 7/7 | 8 / 0 / 0 |
| eh-backend | API contract, error catalogue, inject test plan | check-api-contract 7/7 (sau sửa) | 11 / 0 / 0 |
| eh-persistence | ★#6 API và persistence contract, schema map, recovery matrix | triage-save 8/8 (sau sửa) | 12 / 0 / 0 |
| eh-cache | ★#7 caching matrix, invalidation plan | audit-dist 5/5, chạy trên `dist/` thật thì pass | 10 / 0 / 0 |
| eh-performance | ★#8 performance report, profile protocol | frame-stats 12/12 | 13 / 0 / 1 |
| eh-verification | ★#9 trace sự kiện tường thuật, evidence manifest | check-evidence 10/10 | 17 / 0 / 3 |

Số test trong bảng là số researcher báo cáo khi tự chạy. `node tools/skills/check.mjs --run-script-tests` chạy lại toàn bộ suite: **0 lỗi, 0 cảnh báo** (chạy lại sau vòng sửa).

Mỗi `SKILL.md` có các mục: khi dùng, khi không dùng, kiểm tra tiên quyết, input/output, quy trình có nhánh và điểm dừng, neo vào repo, kiểm chứng, rollback, skill liên quan. Phần lý do (what/why/evidence/how/alternative/cost/verification/revisit) nằm trong `references/rationale.md` theo mẫu `docs/skills/shared/decision-record.md`.

## 4. Định tuyến: số liệu đo thật

### 4.1 Router tĩnh (`tools/skills/route.mjs`)
Chấm bằng `score-routing.mjs` gốc của kit (hash đóng băng trong manifest). Precision chỉ tính trên các case có tập `expected` đầy đủ.

| Bộ case | Tình trạng | Required hit | Miss | Forbidden | Extra chưa phán |
|---|---|---|---|---|---|
| Acceptance 45 case (kit, đóng băng) | dùng để phát triển | 43/43 | 0 | 0 | 20 |
| Held-out 1 (93 case, A4) | **mù lần đầu** | 75/91 (82%) | 16 | 0 | 25 |
| Held-out 1 | sau khi sửa từ vựng, **không còn mù** | 91/91 | 0 | 0 | 28 |
| Held-out 2 (77 case, A4) | **mù lần đầu** | 43/76 (57%) | 33 | 1 | 15 |
| Held-out 2 | sau khi sửa, **không còn mù** | 73/76 | 3 | 0 | 20 |
| Held-out 3 (63 case, A4b, không thấy router) | **mù, số cuối cùng** | **48/60 (80%)** | 12 | **3** | 16 |

Đọc số này thế nào:
- Router từ khóa tốt khi người dùng gọi đúng tên miền. Nó yếu với mô tả triệu chứng gián tiếp: set 2 mù chỉ đạt 57%.
- Ở set 3 có 3 kích hoạt bị cấm. "kịch bản kiểm tra" và "thoại cũ phát lại" kéo eh-story, còn "stained-glass shader flickers" kéo eh-theology.
- Router chỉ là lớp dự phòng có thể kiểm toán. Kết quả của nó không chứng minh Claude Code đã tự nạp skill.

### 4.2 Kích hoạt native (Claude Code tự chọn skill)
Mỗi case chạy trong một phiên `claude -p` mới: không lưu phiên, chỉ có công cụ đọc (Skill, Read, Grep, Glob), tối đa 2 lượt. Tên skill mong đợi không xuất hiện trong prompt. Quan sát lấy từ các sự kiện `tool_use` tên `Skill`. Client 2.1.352, model claude-opus-5-5.

| Điều kiện | Required hit | Miss | Forbidden | Phiên không nạp skill nào |
|---|---|---|---|---|
| **Baseline**: chỉ mô tả skill, chưa có khối hướng dẫn | **25/43 (58%)** | 18 | **0** | 14/45 |
| **Guidance**: thêm khối định tuyến bằng `--append-system-prompt` | **24/43 (56%)** | 19 | **0** | 22/45 |
| Gọi rõ `/eh-…` (5 case, đối chứng dương) | 4/5 phiên đọc file trong đúng thư mục skill | — | 0 | — |

Kết luận:
- Claude Code **có tự nạp** skill `eh-*` với các tác vụ đơn miền rõ ràng: T01–T30 gần như đều trúng. Không có kích hoạt bị cấm nào ở cả hai điều kiện.
- Native trượt chủ yếu ở các case **đa miền** (T32, T37, T39, T44): thường chỉ nạp skill đầu tiên và bỏ các skill hỗ trợ.
- **Khối hướng dẫn không cải thiện số đo** (24 so với 25, nằm trong mức nhiễu của một lần chạy). Vì vậy không có bằng chứng rằng đưa khối này vào `CLAUDE.md` giúp ích. Lợi ích còn lại là chỉ dẫn quy trình (nêu tên skill, kiểm tra lại khi diff sang module mới); lợi ích này chưa đo được.
- Với `/eh-…`, skill được nạp trước khi stream bắt đầu, nên không có sự kiện `Skill`. Bằng chứng là model đọc file trong thư mục skill (4/5). T33 không để lại dấu vết nào trong 2 lượt.
- Giới hạn của phép đo:
  - Mỗi điều kiện chỉ chạy **một lần**, chưa lặp nhiều lần nên chưa có khoảng tin cậy.
  - Tối đa 2 lượt, nên đa số phiên kết thúc bằng `error_max_turns`. Điều này không ảnh hưởng việc ghi nhận lệnh gọi `Skill` ở lượt đầu.
  - Workspace chưa được "trust", nên các entry allow của project bị bỏ qua.
  - Mô tả eh-theology bị R05 rút gọn **giữa** lúc baseline đang chạy (922 → 896 ký tự).
  - Lần chạy guidance đầu tiên và lần đối chứng đầu tiên bị hết hạn mức. Kết quả của chúng được giữ trong `*-INVALID-usage-limit` và **không** tính vào các số trên (D-S09).

## 5. Chạy thử end-to-end kịch bản chìa khóa đồng (PROTOTYPE)
Log thật: `docs/skills/research/dry-run/brass-key-dry-run.log`.

| Bước | Skill | Thực thi hay mô phỏng | Kết quả |
|---|---|---|---|
| So sánh hai nhánh (giữ chìa / để lại chìa) và bắt câu thoại chung sai | eh-continuity | **Thực thi** `check-ledger.mjs` | Ledger đúng: exit 0. Counterexample: exit 1, bắt câu "Eliora siết chìa khóa" vì ở nhánh B chìa là `left`. Bắt thêm một rò rỉ ký ức `chapel` |
| Đề xuất câu thay thế | eh-story, eh-continuity | Viết tay, chưa duyệt | Câu có guard "nếu đang giữ chìa", hoặc câu chỉ nói sự thật chung "Cánh cửa vẫn đóng." (PROPOSAL) |
| Chìa đã dùng không bị nhân đôi khi restore | eh-psyche, eh-persistence | **Thực thi** vitest `src/app/psyche.test.ts` và `restore.test.ts`: 14/14 pass. Có test `save → use key → restore gives back exactly one key` | Một lần restore được test thật. **Restore hai lần chưa có test riêng**; kết luận dựa trên test tính tất định và đọc code (save chỉ chứa decisions, psyche được tính lại) |
| Kiểm tra lựa chọn trội | eh-game-theory | **Thực thi** `dominance-audit.mjs` | Phương án "để chìa rồi thử cửa" bị trội yếu ở 3/4 biến thể giả định; thêm hồ sơ "defiant" thì mất trội. Bước q0 là đánh đổi thật |
| Kiểm tra quy tắc psyche | eh-psyche | **Thực thi** `audit-psyche.mjs` | ok, 4 tổ hợp, 8 tiền tố |
| Kịch bản chỉ UI ("đổi màu nút Tiếp tục ở Lobby") | eh-vn-ui | **Thực thi** router tĩnh | Chỉ chọn eh-vn-ui. Thần học và triết học không kích hoạt |

## 6. Rà soát chéo
Cặp nào xong, đều có file trong `docs/skills/reviews/`:

| Rà soát | Blocking | Xử lý |
|---|---|---|
| R03 → R04 (game theory) | 1 | R04 chưa sửa xong (bị ngắt) |
| R05 → R06 (existential) | 0 | 4 should-fix ghi nhận; câu hỏi đổi tên `fides` gom về Core |
| R06 → R05 (theology) | 1: vị trí "Do Thái" không có nguồn, trích nguồn hỏng S22 | **Đã sửa**: gắn nhãn UNKNOWN; checker giờ chặn nguồn `failed`; thêm hàng Sáng thế 22 với 2 nguồn đã mở; test 11/11 |
| R11 → R12 (persistence) | 1: triage-save báo "valid" cho file độc | **Đã sửa**: giới hạn khớp `save.ts`, đổi kết luận thành `schema-ok`, thêm 2 test hồi quy; test 8/8 |
| R12 → R11 (backend) | 3: 409 chết, thiếu BEGIN IMMEDIATE, lệch revision khi offline | **Đã sửa** 2/3. Lệch revision giữ làm **blocker** của PROPOSAL đồng bộ save; test 7/7 |
| A1, A3, A4 | — | Rà taxonomy, tích hợp, kế hoạch đánh giá (đã dùng để chỉnh routing) |

**Chưa xong**, vì hết hạn mức lần thứ 4: R01↔R02, R04→R03, R07↔R08, R09↔R10, R13↔R14 (9 bản rà soát), cùng R15 rà soát chéo cụm và A4 thách thức R15. Các agent vẫn còn transcript và có thể tiếp tục bằng SendMessage.

## 7. Phát hiện cần Core quyết định (không skill nào tự sửa code)
1. **Quy tắc psyche không có version.** `contentVersion = mock-<seed>`, và `graphHash` không bao gồm `src/content/psyche.ts`. Sửa quy tắc sẽ âm thầm đổi ý nghĩa save cũ (R03, A3).
2. **Chưa có guard chuyển trạng thái vật phẩm.** Một rule sau này có thể đưa chìa từ `spent` về `held` mà không test nào bắt (R02, R03).
3. **`SavedRun.flags` luôn là `{}`**, nên kiểm tra flags của T06 trong §15 chưa có ý nghĩa (A3).
4. **Lịch sử "đã đọc" khóa theo `nodeId`.** §9/§10 yêu cầu khóa theo contentVersion/locale/nodeId/textHash. Đổi nội dung thì Skip có thể bỏ qua chữ mới (R09, R13).
5. **Lệch giữa thiết kế và code.** Skip 60 ms/dòng so với ≤10 dòng/giây. Phím `S` đang mở Settings trong khi §8 ghi Skip. Mode đọc nằm trong closure chứ không phải XState (R07, R09).
6. **fast-check được khai báo nhưng không file nào dùng.** `buildId` mặc định là `dev`. Test environment tự bỏ qua khi không có WebGL2 (R15).
7. **Giả thuyết hạ chất lượng ngoài ý muốn.** Handler `webglcontextlost` không được gỡ khi remount (`CathedralCanvas.tsx:86`). Chưa quan sát được, cần đo (R14).
8. **`vite preview` trả `200 text/html` cho chunk JS không tồn tại.** Nếu CDN cache "immutable" response đó, URL sẽ hỏng lâu dài. Cần chính sách header trên host (R13).
9. **Endpoint đồng bộ save mâu thuẫn §14** (backend không nhận save). eh-backend chỉ trả về PROPOSAL (R11).
10. **Cue thiếu các trường §12** (channel, blocking, timeout, skip) (R10).
11. **Đọc màn hình.** Lời người dẫn truyện có thể bị đọc thành ". text" (`GameShell.tsx:405`). Nút Auto/Skip có thể thông báo trạng thái hai lần. Cả hai là KHÔNG RÕ cho tới khi chạy NVDA/VoiceOver thật (R08).
12. **Câu hỏi canon.** Đức tin đo cái gì. Ai cấm chạm vào chìa. Ghi chú ký ức `chapel` tiết lộ tên mẹ trên Psyche panel (R01, R05, R06).

## 8. Giới hạn và việc còn mở
- **A2 chưa chạy riêng.** Chưa có audit nguồn độc lập. Nên chạy `eh-research-librarian` trên các nguồn thần học/triết học và các nguồn có số phiên bản.
- **Nguồn chỉ kiểm được một phần.** Fear and Trembling và Being and Nothingness mới đọc mục lục; nội dung chương lấy qua SEP. Barr et al. chỉ đọc abstract. Baxter và McKee chưa mở được. Tất cả đã ghi `pending` hoặc `failed` trong `sources.json`.
- **Không có số đo trình duyệt thật.** Hiệu năng, cache cold/warm và screen reader chưa đo, vì máy dùng chung và Playwright bị cấm trong lúc chạy. Các template ghi rõ "TEMPLATE", "SYNTHETIC" hoặc "prior OBSERVATION".
- **Activation native không được bảo đảm.** Tài liệu Claude Code không cam kết; xem số đo ở mục 4.2.
- `paths` trong frontmatter skill chưa được dùng: tài liệu mô tả cơ chế kích hoạt quá ít để dựa vào.

## 9. File đã thêm hoặc sửa
- Mới: `.claude/skills/eh-*/**` (15 skill), `.claude/agents/eh-*.md` (5), `docs/skills/**`, `tools/skills/**`.
- **Không sửa `CLAUDE.md`.** Auto-mode đã chặn việc ghi khối định tuyến (D-S08). Khối nằm ở `docs/skills/claude-md-routing-block.md` dưới dạng PROPOSAL để Core tự dán vào. Số đo ở mục 4.2 cho thấy khối này không tăng tỉ lệ kích hoạt.
- Không đụng vào: `src/`, `tests/`, `package*.json`, `.claude/settings.json`, hook, CI, `docs/decisions/`, `docs/system-design.md`, `docs/proposals/`, `design-preview/`.

## 10. Cách dùng, làm mới, gỡ bỏ
- Gọi rõ: `/eh-continuity kiểm tra câu thoại sau khi hai nhánh nhập lại`, hoặc `/eh-theology đối chiếu Gioan 19:5`.
- Hỏi router: `node tools/skills/route.mjs "Ngăn bản deploy mới đọc nhầm graph cũ từ cache" --paths src/main.tsx`
- Kiểm tra: `node tools/skills/check.mjs --run-script-tests` (cần 0 lỗi) và `node tools/skills/build-sources.mjs --check` (kiểm tính lũy đẳng).
- Đánh giá: `node tools/skills/eval/run-static.mjs tools/skills/eval/heldout3-cases.json <nhãn>`. Native chạy bằng `run-native.mjs`, xem README.
- Làm mới khi canon hoặc phiên bản thư viện đổi, gỡ bỏ an toàn: xem mục Maintenance trong `docs/skills/README.md`. Gỡ bỏ không ảnh hưởng `npm run verify`, vì app, test, build và CI không import file nào trong các thư mục trên.
