# ECCEHOMO · Kickstarter demo
## System design, quyền quyết định và hướng dẫn dựng workspace

Bản 2.0 · 17/12/2026 · Người quyết định duy nhất là Melody (Core).

**Mục tiêu kiểm chứng** — Một người mới mở link, chơi 45–60 phút, có thể đóng tab và tiếp tục đúng lựa chọn. Lượt sau được tua phần đã đọc, dừng trước nội dung mới. Cùng một seed tạo lại đúng tình huống lỗi. Khi tất cả asset để trống và API ngừng hoạt động, giao diện vẫn thao tác được.

**Trạng thái** — Đây là đề xuất thiết kế để Core duyệt. Lệnh setup dành cho Core chạy sau khi chọn cấu hình. Chưa cấp quyền sửa repo, triển khai, mua dịch vụ hay công bố demo cho bất kỳ agent nào.

### Tra cứu nhanh

| Việc cần làm | Mục |
|---|---|
| Phân quyền và xử lý nhiều đề xuất cùng lúc | 1–3 |
| Chọn thư viện và giới hạn kiến trúc | 4–6 |
| Khởi tạo React, Astryx và backend | 7 |
| Hiện thực các cơ chế VN, save và replay | 8–10 |
| Tạo dữ liệu ngẫu nhiên có thể tái lập | 11 |
| Xử lý hình, tiếng, video, input và offline | 12–13 |
| API, triển khai, kiểm thử và duyệt phát hành | 14–17 |

## 1. Mô hình vận hành lấy Core làm trung tâm

Các mục trong tài liệu là nhóm trách nhiệm độc lập. Không có lịch chia phase, sprint bắt buộc, hay việc tự chuyển sang tác vụ tiếp theo sau khi được duyệt. Core có thể mở cùng lúc nhiều câu hỏi. Mỗi câu hỏi có phạm vi, bằng chứng và quyết định riêng.

```mermaid
flowchart TD
  C["Melody · Core"] --> B["Câu hỏi và snapshot đã lọc"]
  B --> A["Các cố vấn độc lập"]
  A --> P["Đề xuất có mã và bằng chứng"]
  P --> C
  C -->|Yêu cầu sửa| B
  C -->|Duyệt đúng revision| D["Nhật ký quyết định của Core"]
  D --> H["Core tự triển khai trong nhánh riêng"]
  H --> T["CI kiểm tra"]
  T --> C
  C -->|Duyệt bản build cụ thể| R["Core phát hành"]
```

**Nguyên tắc cứng** — Chỉ Core sửa mã, áp dụng patch, cài dependency, ghi ADR, merge và phát hành. Duyệt ý tưởng không tự cấp quyền ghi. Cố vấn có thể trả đoạn mã minh họa trong câu trả lời nếu được hỏi. Không con nào thực thi mã, tạo PR, tự gọi con khác, nhắn người ngoài hoặc tự đổi phạm vi. CI là công cụ chạy kiểm tra do Core cấu hình. Không có agent quản lý tự phân việc hay tự ra quyết định.

### Ma trận quyền

| Tài nguyên / hành động | Core | Cố vấn | CI kiểm thử | Tác vụ phát hành do Core kích hoạt |
|---|---|---|---|---|
| Repo riêng đầy đủ, lịch sử Git | Đọc/ghi | Không | Đọc commit cần test | Không cần clone nếu đã có artifact |
| Snapshot đã loại bí mật | Xuất theo yêu cầu | Đọc phần được giao | Không cần | Không |
| Gửi đề xuất / phản biện | Có | Chỉ trả về Core | Trả báo cáo | Không |
| Thay đổi type, code, asset, lockfile | Có | Không | Chỉ file tạm trong runner | Không |
| Quyết định, đóng đề xuất, merge | Có | Không | Không | Không |
| Secret, dữ liệu người chơi | Quản lý tối thiểu | Không | Không | Chỉ credential triển khai ngắn hạn |
| Ghi production | Xác nhận riêng | Không | Không | Chỉ digest Core chọn |

### Thực thi quyền trên máy và GitHub

1. Giữ repo thật trong phiên của Core. Xuất bản sao tối thiểu từ commit đã kiểm tra. Chỉ cấp file theo danh sách cho phép. Loại .git, .env*, token, cookie, log thật, save cá nhân, media chưa công bố và khóa SSH. Kiểm tra cả nội dung file được phép. git archive một mình chưa loại bí mật đã commit.
2. Với cố vấn, dùng phiên chỉ có ô trả lời và tài liệu đính kèm. Nếu hệ thống hỗ trợ sandbox, mount snapshot chỉ đọc, không shell, không terminal, không quyền ghi filesystem, không browser đã đăng nhập, không socket Docker, không Git credential. Nghiên cứu công khai qua công cụ tìm kiếm chỉ đọc, cấm gửi mã riêng ra truy vấn. Nếu không cô lập quyền được thì dùng bản mô tả đã lọc trong chat riêng. Git worktree và hướng dẫn bằng văn bản không tự tạo ranh giới quyền.
3. Tài khoản GitHub chỉ Core có quyền ghi. Không cài GitHub App có quyền ghi cho agent. CI dùng permissions.contents = read và checkout với persist-credentials = false. Không cho job chạy mã PR truy cập environment production. Tắt quyền workflow tạo hoặc duyệt PR. Dùng runner tạm thời. Ghim action bên thứ ba theo SHA đã kiểm tra.
4. Bảo vệ main nếu gói hỗ trợ. Yêu cầu PR và check verify, e2e. Chặn force push và xóa nhánh. Khi Core cũng là tác giả PR, đặt số review bắt buộc bằng 0 để tránh tự khóa. Core tự xem diff và merge thủ công. Nếu thêm lập trình viên sau này, bật required code owner review cho PR của người khác theo chính sách mới. CODEOWNERS chỉ định người review, không cấp hay thu hồi quyền ghi.
5. Chỉ phát hành từ commit trên main đã qua CI. Tách secret ra khỏi build. Nếu gói không hỗ trợ protected environment hoặc Core không thể tự duyệt job do chính mình khởi chạy, dùng CLI deploy ở máy Core với artifact đã kiểm checksum. Không bật tự deploy khi merge.
6. Kiểm tra bằng tài khoản thử không đặc quyền trên repo thử. Xác nhận không thể push, dispatch workflow hoặc đọc secret. Kiểm tra danh sách tool thực tế của từng phiên. Nếu còn tool ghi, không gửi repo vào phiên đó. Thu hồi snapshot khi đóng câu hỏi.

## 2. Danh mục cố vấn

Đây là các vai trò gọi theo nhu cầu. Một câu hỏi thường chỉ cần 2–3 góc nhìn. Core gửi cùng base SHA cho các vai trò liên quan, yêu cầu trả lời độc lập để tránh người sau mặc định đồng ý với người trước.

| ID | Phạm vi đọc | Việc phải trả lời | Bằng chứng cần có |
|---|---|---|---|
| A01 Architecture | Sơ đồ module, public types | Dependency ngược, ranh giới, phương án đơn giản hơn | Sơ đồ thay đổi và đường rollback |
| A02 Runtime | Engine, events, fixture seed | Race input, tính tất định, skip, auto, branch | Trace trước/sau và invariant |
| A03 React/Astryx | UI adapters, token, ảnh UI giả | Focus, responsive, component API, khả năng thay thư viện | Mapping props, 3 kích thước màn hình |
| A04 Stage | RenderPort, manifest rỗng, chỉ số giả | DOM, WebGL, WebGPU, giải phóng tài nguyên | Ngưỡng đo và fallback khi mất context |
| A05 Audio/video | Cue types, timing giả, caption mẫu | Unlock âm thanh, đồng bộ, pause, đổi tab | Timeline khi seek/load/mute |
| A06 Persistence | Save schema, dữ liệu giả | Migration, quota, xung đột tab, restore | Bảng lỗi, dữ liệu cũ và kết quả mong đợi |
| A07 Platform | API schema, sơ đồ mạng | Offline, update service worker, retry, retention | Request lỗi và phương án phục hồi |
| A08 QA/Accessibility | Spec thao tác, fixture, báo cáo lọc | Hồi quy, bàn phím, screen reader, thiết bị thật | Test case có seed, bước và oracle |
| A09 Security/OSS | Dependency list, workflow đã lọc | Quyền thừa, giấy phép, chuỗi cung ứng | Nguồn chính thức, phạm vi và bất định |
| A10 Pacing | Số dòng, số từ, thời gian tổng hợp | Đạt 45–60 phút, tốc độ replay, điểm bỏ cuộc | Phân bố thời gian, giả định và cách đo |

Không mở vai trò viết truyện, sinh ảnh hay thu âm trong bản setup. Nếu cần phản biện, Core đưa đề xuất đã ẩn thông tin nhạy cảm cho một vai trò khác. Cố vấn phản biện chỉ đánh dấu điểm tranh chấp. Core có thể giữ nguyên hiện trạng.

### Hai nghĩa của multimodal

- **Khi làm việc** — Core có thể cấp văn bản, screenshot giao diện mock, sơ đồ, trace hiệu năng, transcript, đoạn âm thanh thử do Core cung cấp. Gửi kèm mã bằng chứng, SHA-256, loại MIME, nguồn, quyền sử dụng và vùng cần xem. Ghi rõ nếu không có dữ liệu. Cố vấn không được khẳng định đã nhìn hoặc nghe file trống.
- **Khi chạy game** — Text, sprite, nền, cue âm thanh, video, caption và input cùng theo một snapshot. Gameplay không phụ thuộc dịch vụ sinh nội dung. Không cần quyền camera, microphone hay thu giọng người chơi.

## 3. Hợp đồng đề xuất và phản hồi

Core lưu quyết định trong docs/decisions/. Cố vấn chỉ trả nội dung trong cuộc trao đổi. Core có thể dùng một bảng riêng với các cột ID, revision, base, câu hỏi, phương án, rủi ro, trạng thái, quyết định. Không cần xây dashboard để bắt đầu.

```yaml
id: P-014
revision: 2
base: "<commit-sha>"
requested_by: Melody
advisor: A04
question: "Có nên bật PixiJS mặc định khi chưa có asset?"
scope: [RenderPort, stage]
evidence: [E-014]
observed: "Manifest hiện rỗng"
assumptions: ["Chưa có số đo GPU trên điện thoại mục tiêu"]
options:
  - "DOM mặc định và giữ adapter"
  - "Tải Pixi ngay khi boot"
recommendation: "DOM mặc định"
impact: {save: none, api: none, new_dependencies: []}
failure_case: "WebGL context lost"
acceptance: "Có thể hoàn tất lựa chọn khi WebGL bị tắt"
rollback: "Giữ NullStage"
unknowns: ["Chi phí compositing với asset thật"]
decision: pending_core
```

**Cách gửi yêu cầu cho từng cố vấn**

> Bạn là A02. Chỉ phân tích snapshot đính kèm cho P-018. Hãy tìm lỗi khi người chơi bấm Skip đúng lúc Load hoàn tất. Trả tối đa hai phương án, một trace tái hiện, tác động lên save, tiêu chí kiểm tra và cách quay lui. Phân biệt điều đã quan sát với giả định. Không sửa file, chạy lệnh, mở tác vụ, gọi vai trò khác hoặc quyết định thay Core. Nếu thiếu bằng chứng, liệt kê chính xác phần còn thiếu rồi dừng.

**Cách Core trả lời**

- `REVISE P-014@2 | Giữ DOM. Bổ sung trường hợp mất context trên Safari.` Mọi thay đổi tạo revision mới.
- `ACCEPT P-014@3 | Chỉ chấp thuận RenderPort và NullStage. Chưa thêm dependency.` Core tự ghi quyết định, giới hạn và test cần đạt.
- `HOLD P-014@3 | Chờ profile thiết bị thật.` Không tạo công việc nền.
- `REJECT P-014@3 | Không phù hợp ngân sách tải.` Lưu lý do để tránh đề xuất lặp.
- `RELEASE <sha> <digest> <environment>` là quyết định riêng của Core. Các dòng trên là quy ước ghi chép, không phải lệnh tự chạy.

Khi hai đề xuất cùng đổi một contract, Core yêu cầu bảng tương thích trước khi chọn. Nếu base đã đổi ở vùng liên quan, đánh dấu stale, yêu cầu phân tích lại. Không dùng số phiếu hoặc nguyên tắc đề xuất mới nhất thắng. Mỗi ADR ghi context, các lựa chọn, lý do, hậu quả, chủ sở hữu, test và điều kiện xem lại.


## 4. Công nghệ và lựa chọn mã nguồn mở

**Chốt đề xuất** — React và Astryx là nhân của giao diện. Engine thuần TypeScript giữ luật chơi. XState quản lý vòng đời phiên. Bản build mặc định chạy bằng DOM và IndexedDB. Tải mô-đun nặng khi thực sự có dữ liệu cần xử lý.

| Lớp | Chọn dùng và nguồn | Quyết định |
|---|---|---|
| UI | [React](https://github.com/facebook/react), [Astryx](https://github.com/meta/astryx) · MIT | React 19, Astryx đang beta. Bọc Button, Dialog và control qua adapter, kiểm tra typings khi nâng phiên bản |
| Tooling | [Vite](https://vite.dev/guide/) · MIT, [TypeScript](https://github.com/microsoft/TypeScript) · Apache-2.0 | ESM, dynamic import, strict types, CSS Modules |
| Phiên | [XState và @xstate/react](https://github.com/statelyai/xstate) · MIT | Actor cho boot/play/pause/recovery. Không lưu snapshot nội bộ thư viện làm format save |
| Contract | [Zod](https://github.com/colinhacks/zod) · MIT | Kiểm tra manifest, mock, import save và API khi đi qua biên |
| Lưu trữ | [idb](https://github.com/jakearchibald/idb) · ISC | Wrapper IndexedDB, transaction nhiều store, index theo slot |
| Đồ họa tùy chọn | [PixiJS](https://github.com/pixijs/pixijs) · MIT | Tải động khi cần compositing nhiều layer, shader hoặc particle. DOM trước. Chưa cài khi asset rỗng |
| Âm thanh tùy chọn | [howler.js](https://github.com/goldfire/howler.js) · MIT | Chọn khi cần quản lý clip/sprite đa trình duyệt. Nếu cần mixer riêng dùng Web Audio trực tiếp. Không dựng hai mixer |
| Offline tùy chọn | [vite-plugin-pwa](https://github.com/vite-pwa/vite-plugin-pwa) · MIT | Update có xác nhận, cache theo build. Tách khỏi khả năng chơi khi API lỗi |
| Backend | [Fastify](https://github.com/fastify/fastify), [better-sqlite3](https://github.com/WiseLibs/better-sqlite3) · MIT | Một service và ổ đĩa bền vững cho sự kiện tổng hợp tùy chọn |
| Test | [Vitest](https://vitest.dev/), [fast-check](https://github.com/dubzzz/fast-check) · MIT, [Playwright](https://playwright.dev/docs/intro) · Apache-2.0 | Test hàm thuần, chuỗi thao tác ngẫu nhiên và browser thật |
| Accessibility | [axe-core](https://github.com/dequelabs/axe-core) · MPL-2.0 | Kiểm tra tự động trong dev cùng test bàn phím và trình đọc màn hình thủ công |

Kiểm tra license của **đúng phiên bản** cả dependency gián tiếp, font và các file phân phối trước khi ký bản public. Chạy `npm ls --all`, `npm audit` và `npm sbom --sbom-format=cyclonedx > sbom.json` trong build. Lưu NOTICE, license và SBOM cùng artifact nội bộ. Mã nguồn mở không đảm bảo hosting miễn phí. Không đưa giá trị version đoán vào file. Resolve stable một lần từ registry, kiểm tra peer, commit lockfile. Xem [hướng dẫn Astryx cho Vite](https://github.com/meta/astryx/blob/main/packages/core/README.md#vite).

**Những công nghệ để dành** — Three.js khi có mesh 3D và camera thật. WebCodecs khi profiling buộc phải giải mã theo frame. OffscreenCanvas khi render chiếm main thread và đã đo chi phí chuyển dữ liệu. Không đưa WebGPU, SharedArrayBuffer, Wasm hoặc kết nối liên tục vào điều kiện mở game. Chưa cần SSR cho player, Redis, WebSocket, microservice hoặc tài khoản. Landing Kickstarter có thể là HTML tĩnh riêng, không tải engine trước khi người chơi chọn Play.

## 5. Sơ đồ hệ thống và các cấu hình chạy

```mermaid
flowchart TD
  U["React + Astryx"] --> I["Input và XState"]
  I --> E["Engine TypeScript"]
  G["Graph đã xác thực"] --> E
  E --> C["Snapshot + effects"]
  C --> U
  C --> M["Stage · Audio · Video"]
  C --> S["Save repository"]
  S --> DB["IndexedDB"]
  DB --> Q["Outbox nếu đồng ý"]
  Q --> A["Fastify"]
  A --> D["SQLite"]
```

| Cấu hình | Thành phần | Khi dùng |
|---|---|---|
| A · Local | Vite 5173, fixture trong src, NullStage, SilentAudio, IndexedDB | Mặc định. Chạy được toàn bộ luồng không gọi API |
| B · Integration | A + proxy /api tới 127.0.0.1:8787 và SQLite | Test lỗi mạng, consent, retry, chống gửi trùng |
| C · Public | Static host HTTPS phục vụ dist, /api proxy tới service riêng nếu bật | Demo public sau khi Core cấp nội dung. Frontend độc lập với tiến trình API |
| D · Preview một máy | Fastify trả dist và API cùng origin, ổ đĩa persistent | Dễ thử local. Nếu service chết thì lần tải mới cũng hỏng |

Frontend tự quyết định mọi transition. API không được chặn Start, Save, Load, Skip hay kết thúc lượt. Nếu sau này có unlock trả phí, thiết kế entitlement phía server riêng. Save client có thể sửa được.

### Ranh giới module trong một repo

| Đường dẫn | Trách nhiệm | Phụ thuộc được phép |
|---|---|---|
| src/contracts/ | Schema, ID, DTO, version | Zod và type thuần |
| src/engine/ | reduce, guards, navigation, history | contracts. Không gọi DOM, Date.now, fetch hay Math.random |
| src/ports/ | Clock, Stage, Audio, Video, Save, Events | contracts |
| src/app/ | Actor, controller, effect dispatcher, composition root | engine, ports, factory adapter |
| src/ui/ | Screen, HUD, panel, wrapper Astryx | ViewModel và dispatch đã truyền vào |
| src/stage/ | DOM, NullStage và renderer tùy chọn | ports, manifest |
| src/storage/ | idb, migration, import/export, outbox | ports, contracts |
| src/adapters/ | Media, clock, input, network | ports, browser APIs |
| src/content/mock/ | File sinh theo seed | Chỉ chứa dữ liệu giả |
| assets-empty/ | Thư mục trống chờ bàn giao | Không có file hình, tiếng, video hoặc URL ngoài |
| server/ | app.ts, main.ts, db.ts, routes, migrations | contracts, Fastify, SQLite |
| scripts/, tests/e2e/ | Generator, validator, test runner | API công khai của module |
| docs/decisions/, docs/proposals/ | Sổ duyệt cá nhân do Core ghi | Không đưa vào dist |

Thiết lập ESLint no-restricted-imports cho engine, UI và server. Chặn cả đường dẫn tương đối vòng qua barrel. Cấu hình check đường dẫn khi thêm alias. Test CI build web phải không có module node:fs, SQLite hoặc secret server. Thư mục trống không được Git theo dõi. Tạo lại bằng mkdir lúc setup. Loại logo Vite và React trong template cùng favicon, import và CSS mẫu trước khi kiểm thử asset rỗng.

## 6. Design pattern và cách áp dụng

| Pattern | Nơi dùng | Quy tắc tránh lỗi |
|---|---|---|
| Ports & Adapters | Engine gọi qua kết quả effect, controller nối adapter | Thay renderer, audio, DB không sửa logic lựa chọn |
| Functional core / imperative shell | reduce(state, command, graph) trả next và effects | Không I/O, cùng input cho cùng kết quả |
| Statechart | XState quản lý mode và overlay | Mỗi thời điểm chỉ một nơi quyết định input được nhận |
| Command + reducer | ADVANCE, CHOOSE, RESTORE, SET_MODE | Đính kèm runId, epoch, nodeId, seq. Từ chối input cũ |
| Strategy + Null Object | DOM/Pixi/Null, Audio/Silent | Manifest null không fetch, promise kết thúc ngay |
| Repository + Memento | Slot, autosave, checkpoint, rollback | Lưu snapshot có version thay vì component, texture hoặc timer |
| Observer với selector | React subscribe phần state cần vẽ | Tách tiến độ typewriter khỏi state toàn ứng dụng |
| Transactional outbox | Ghi event cùng checkpoint nếu opt-in | Có eventId ổn định, retry không tạo bản ghi kép |
| Dependency injection | createSession nhận clock, graph, save, media | Fake clock và fake adapter cho test. Một session sở hữu cleanup |

Ví dụ ranh giới đủ nhỏ để thay thế từng adapter.

```ts
type Cue = { id: string; atMs: number; assetId: string | null }
type Context = { epoch: number; signal: AbortSignal }
interface StagePort {
  show(cues: readonly Cue[], ctx: Context): Promise<void>
  dispose(): void
}
const nullStage: StagePort = {
  async show() {},
  dispose() {}
}
interface SavePort<T> {
  read(slot: string): Promise<T | undefined>
  commit(slot: string, expectedRevision: number, value: T): Promise<number>
}
```

Core tạo session một lần trong composition root. React StrictMode có thể mount lại lúc dev, vì vậy cleanup phải tháo listener, hủy preload, dừng audio, cancel animation và giải phóng lock. Không phát telemetry từ render.


## 7 · Khởi tạo trên Windows PowerShell

Điều kiện đầu vào gồm Git, Node 24 LTS kèm npm và trình duyệt. Chạy ở thư mục cha trống. Nếu đã có repo, tạo nhánh từ trạng thái hiện có, giữ package manager hiện hữu và ghép từng phần. Không scaffold đè mã nguồn.

```powershell
node --version
npm --version
git --version
npm create vite@latest eccehomo -- --template react-ts --no-interactive
Set-Location eccehomo
git init
git switch -c feat/runtime-sandbox
npm config set save-exact true --location=project
npm view @astryxdesign/core@latest version peerDependencies
npm view @astryxdesign/theme-neutral@latest version peerDependencies
npm install react@19 react-dom@19 @astryxdesign/core@latest @astryxdesign/theme-neutral@latest @stylexjs/stylex zod idb xstate @xstate/react
npm install fastify @fastify/static @fastify/rate-limit better-sqlite3 tsx
npm install -D @types/react@19 @types/react-dom@19 @types/node@24 @types/better-sqlite3 vitest fast-check @playwright/test @axe-core/playwright concurrently
npx playwright install chromium webkit
npm ls react react-dom @astryxdesign/core @astryxdesign/theme-neutral @stylexjs/stylex
Add-Content .gitignore "`nvar/`n.env`n.env.local`nplaywright-report/`ntest-results/"
New-Item -ItemType Directory -Force -Path src/app,src/contracts,src/engine,src/storage,src/content/mock,src/ports,src/adapters,src/ui,src/stage,assets-empty,server/migrations,server/routes,scripts,tests/e2e,var
npm run dev
```

Dừng dev bằng Ctrl+C sau khi thấy trang mẫu. Kiểm tra npm ls không báo invalid. Nếu peer mới yêu cầu React khác, kiểm tra bản stable và điều chỉnh đồng bộ React, React DOM cùng kiểu trước khi tiếp tục. Không dùng --force. Lưu phiên bản đã resolve vào docs/versions.md cùng node -v và npm -v. Commit lockfile. Từ lần clone sau dùng npm ci. Nếu SQLite native lỗi, kiểm tra kiến trúc Node và binary tương ứng trên máy đích. Vẫn có thể làm A bằng cách hoãn cài nhóm server.

### 7.1 · Lắp Astryx

Trong src/index.css thay CSS demo bằng đoạn dưới. Xóa import App.css mẫu. Để import index.css đúng một lần tại main.tsx.

```css
@import '@astryxdesign/theme-neutral/fonts.css';
@import '@astryxdesign/core/reset.css';
@import '@astryxdesign/core/astryx.css';
@import '@astryxdesign/theme-neutral/theme.css';

html, body, #root { margin: 0; min-height: 100%; }
body { background: #100f12; color: #f3e9d4; }
.stage { position: relative; min-height: 100dvh; isolation: isolate; }
```

Thử src/App.tsx trước khi viết UI thật.

```tsx
import { Theme } from '@astryxdesign/core/theme'
import { neutralTheme } from '@astryxdesign/theme-neutral/built'
import { Button } from '@astryxdesign/core/Button'

export default function App() {
  return <Theme theme={neutralTheme}>
    <main className="stage"><Button label="Bắt đầu" variant="primary" /></main>
  </Theme>
}
```

Đây là kiểm tra hiển thị. Sau đó bọc GameShell bằng Theme, nối hành động qua adapter của Button theo typings đã cài. Xem Network không có font 404, kiểm tra Tab và focus ring. Giữ CSS Modules cho khung ảnh, vignette, chữ và chuyển cảnh. Không dùng stylex.create trong cấu hình CSS biên dịch sẵn này.

### 7.2 · Mạng và cấu hình

Giữ plugin React của vite.config.ts, bổ sung vào đối tượng defineConfig như dưới.

```ts
server: {
  host: '127.0.0.1', port: 5173, strictPort: true,
  proxy: { '/api': { target: 'http://127.0.0.1:8787' } }
},
build: { sourcemap: false }
```

Tạo .env.example và sao chép thành .env cho local. Vite đọc biến frontend. Server dev dùng tsx với --env-file=.env. Production nhận biến từ hệ thống.

```dotenv
VITE_EVENTS_ENABLED=false
PORT=8787
HOST=127.0.0.1
DB_PATH=./var/eccehomo.sqlite
SERVE_WEB=false
```

So sánh import.meta.env.VITE_EVENTS_ENABLED === 'true'. Không đưa bí mật vào VITE_*. Sau khi tạo các file tương ứng, ghép các script sau vào scripts của package.json, giữ dev, build, lint và preview gốc.

```json
{
  "api": "tsx watch --env-file=.env server/main.ts",
  "dev:all": "concurrently -k \"npm run dev\" \"npm run api\"",
  "mock": "node scripts/mock.mjs 42017",
  "test": "vitest run",
  "e2e": "playwright test",
  "check:server": "tsc -p tsconfig.server.json --noEmit",
  "verify": "npm run mock && npm run lint && npm run check:server && npm test && npm run build"
}
```

Tạo vitest.config.ts để tách unit test khỏi Playwright trên mọi hệ điều hành.

```ts
import { defineConfig } from 'vitest/config'
export default defineConfig({
  test: { include: ['src/**/*.test.ts', 'server/**/*.test.ts'] }
})
```

tsconfig.server.json kiểm tra server và công cụ. Chạy TS trực tiếp với tsx. Giữ tsx trong dependencies nếu chạy server trực tiếp trên production.

```json
{
  "compilerOptions": {
    "target": "ES2022", "module": "ESNext", "moduleResolution": "Bundler",
    "strict": true, "noEmit": true, "types": ["node"],
    "resolveJsonModule": true, "esModuleInterop": true, "skipLibCheck": true
  },
  "include": ["server/**/*.ts", "scripts/**/*.ts", "src/contracts/**/*.ts"]
}
```


### 7.3 · Nối các file để chạy

- Chép mã mục 11 vào scripts/mock.mjs, chạy `npm run mock` trước khi import graph.json. Thêm src/content/mock/graph.json vào .gitignore nếu luôn generate khi build. Thêm `"predev": "npm run mock"` và `"prebuild": "npm run mock"` cho workspace mock. Khi có nội dung thật, tách script theo CONTENT_MODE để build public không ghi đè hoặc nhập fixture.
- Tạo src/contracts/graph.ts với z.discriminatedUnion theo kind. Line có text, speaker, next, năm trường media nullable và cues. Choice có options từ 2 phần tử với id duy nhất trong node. End chỉ có kind. Graph có schema literal 1, seed uint32, entry, assets và nodes dạng record. Sau parse, kiểm tra tất cả next, node tới được và đường kết thúc. Không dùng eval để chạy biểu thức trong JSON.
- Tạo src/app/createSession.ts. Nhập graph một lần, validate, tạo actor, truyền adapter trống và IndexedDB. UI đọc selector text, speaker, choices, canContinue và dispatch. Chọn Start để tạo runId qua crypto.randomUUID ở controller. Chạy `npm run dev`.
- Để chạy B, tạo server theo mục 14. Sao chép `Copy-Item .env.example .env` khi chưa có .env. Chạy `npm run dev:all` thay cho dev. Kiểm tra `Invoke-RestMethod http://127.0.0.1:5173/api/v1/health`. Bật flag phải restart Vite. Người chơi vẫn phải opt-in riêng.
- Cài thư viện tùy chọn khi Core đã chấp thuận bằng `npm install pixi.js`, `npm install howler` kèm `npm install -D @types/howler`, hoặc `npm install -D vite-plugin-pwa`. Mỗi lựa chọn cần ghi delta kích thước JS, bộ nhớ và fallback trong ADR.

## 8. Trải nghiệm visual novel

### Màn hình và hành vi

| Bề mặt | Chức năng | Điều kiện biên |
|---|---|---|
| Boot | Xác thực graph, kiểm tra storage, đọc settings | Lỗi save mở Recovery, lỗi audio không chặn Start |
| Title | New Game, Continue, Load, Settings, Credits, trạng thái lưu | Continue chỉ hiện khi có slot hợp lệ. New Game không xóa manual save |
| Dialogue | Nameplate, text, tốc độ chữ, hiện ngay, ẩn HUD | Một lần chạm hiện đủ chữ. Chạm tiếp mới đi dòng kế |
| Choice | Nút bằng chữ, sắp theo thứ tự JSON, focus đầu danh sách | Dừng auto và skip. Chặn double click. Không tự chọn theo timer |
| Quick menu | Quick Save, Quick Load, Auto, Skip Read, Backlog, Settings, Title | Quick Load và về Title cảnh báo nếu có tiến độ chưa lưu |
| Save/Load | 12 slot tay, 1 quick, 3 autosave xoay vòng, export/import | Hiện thời gian, vị trí, phiên bản. Thumbnail null. Xác nhận ghi đè |
| Log | 200 dòng gần nhất, xem lại và rollback tới checkpoint cho phép | Không phát voice khi null. Không để lộ nhánh chưa đọc |
| Replay | New Run giữ read set, điểm rẽ đã mở, Skip Read hoặc đọc tay | Dừng ở dòng mới, choice, end và barrier. Cho phép tắt skip ngay |
| Settings | Cỡ chữ, tốc độ, auto delay, motion, độ nền, âm lượng master/BGM/SFX/voice, caption | Lưu riêng profile. Voice disabled khi không có track |
| End | Thời gian active, replay, title, link Kickstarter do Core cung cấp | Link null thì ẩn. Không gửi dữ liệu khi chưa đồng ý |

**Điều khiển** — Click/tap vùng đọc, Enter hoặc Space để tiến. A bật Auto, S bật Skip Read, H ẩn HUD, L mở log, Esc đóng overlay trên cùng hoặc mở menu. Phím số chọn đáp án nếu focus nằm trong Choice. Không bắt shortcut khi đang gõ, khi IME composing hoặc event đã được xử lý. Dùng button HTML có nhãn và focus nhìn được. Chặn click xuyên overlay. Trên mobile giữ nút hiện lại HUD ở vùng dễ chạm và tính safe-area-inset-bottom.

### Statechart

```mermaid
stateDiagram-v2
  [*] --> Boot
  Boot --> Title: READY
  Boot --> Recovery: INVALID_SAVE
  Recovery --> Title: RECOVER
  Title --> Playing: START
  Title --> Restoring: LOAD
  Restoring --> Playing: VALID
  Restoring --> Recovery: INVALID
  Playing --> Overlay: OPEN
  Overlay --> Playing: CLOSE
  Overlay --> Restoring: LOAD
  Playing --> Finished: END
  Finished --> Title: RETURN
  Finished --> Playing: REPLAY
```

Playing có hai phần độc lập. Phần hiển thị là revealing, waiting hoặc choosing. Chế độ đọc là manual, auto hoặc skipRead. Overlay giữ trạng thái trước khi mở. Khi đóng, khôi phục đúng dòng và đếm lại phần thời gian còn lại. Khi Load thành công, luôn trở về manual để tránh tự tiến ngoài ý muốn.

**Input pipeline**

1. Gom pointer, keyboard và touch thành một command ngữ nghĩa. Ưu tiên click cho nút. Không bind đồng thời pointerup và click cho cùng thao tác.
2. Gắn runId, epoch, seq và nodeId tại thời điểm nhận. Đẩy vào hàng đợi một consumer. Bỏ event lặp của phím và command có epoch/nodeId cũ.
3. Guard kiểm tra mode. ADVANCE lúc revealing chỉ hiện đủ chữ. ADVANCE lúc choosing không có tác dụng. CHOOSE chỉ hợp lệ nếu optionId thuộc node hiện tại.
4. Reducer tạo snapshot mới bất biến, tăng seq và mô tả effect. Ghi quyết định cùng snapshot bằng một transaction. Nếu lỗi lưu, giữ state trong RAM, hiện cảnh báo và hỗ trợ export.
5. Cập nhật ViewModel, dispatch cue theo epoch. Khi Load, rollback hoặc rời phiên, tăng epoch, hủy AbortController và timer. Callback cũ phải kiểm tra epoch kể cả khi adapter không hỗ trợ abort.
6. Khi document.hidden, ngừng timer auto, pause media và active clock. Khi quay lại không chạy bù các dòng đã lỡ. Không dùng theo dõi focus để suy diễn hành vi người dùng.

## 9. Timing, bỏ qua và thời lượng

- Typewriter mặc định 40 grapheme/giây, chọn 15–90 hoặc hiện ngay. Dùng Intl.Segmenter theo grapheme để dấu tiếng Việt không vỡ. Nếu thiếu hỗ trợ, hiển thị cả dòng. Screen reader nhận một lần toàn câu, ẩn lớp animation khỏi accessibility tree.
- Dùng performance.now và requestAnimationFrame để tính phần chữ đã hiện. Không gọi setState toàn app cho từng ký tự. Reduced motion tắt chuyển động nền và cho phép hiện chữ ngay.
- Auto dùng thời gian từ lúc vào dòng. Mốc chuyển là giá trị lớn nhất giữa thời gian đọc ước tính, thời gian hiện hết chữ và thời lượng voice khả dụng, cộng thêm 350 ms. Không cộng chồng các khoảng đang chạy đồng thời. Voice lỗi thì bỏ điều kiện voice. Choice luôn dừng.
- Chỉ đánh dấu đã đọc khi dòng hiện đủ và người chơi xác nhận tiến hoặc Auto đã hoàn tất. Khóa `contentVersion/locale/nodeId/textHash`. Không lấy số thứ tự dòng làm khóa. Nếu thay nội dung thì dòng đó phải hiện lại.
- Skip Read xử lý tối đa 10 dòng/giây, nhường main thread sau mỗi bước, không chạy âm thanh ngắn hoặc hiệu ứng chuyển cảnh. Vẫn thực thi thay đổi state và ghi lịch sử logic. Dừng trước dòng chưa đọc. Nếu hỗ trợ Skip All sau này thì phải có xác nhận riêng.
- Replay tại lựa chọn dùng checkpoint ngay trước CHOOSE. Khôi phục flags ở thời điểm đó, xóa lịch sử tương lai của lượt mới, giữ read set. Khi quay lại lựa chọn cũ, chỉ gắn dấu đáp án đã từng chọn.

### Mô hình đo

`T_active = T_đọc_và_hiển_thị + T_lựa_chọn + T_chuyển_cảnh_không_trùng + T_thao_tác`

Không tính tab ẩn, thời gian mở Settings, pause hoặc tải mạng. Không khóa tốc độ người chơi để đạt chỉ tiêu. Dùng một đơn vị xuyên suốt là token cách nhau bởi khoảng trắng. Tiếng Việt có từ nhiều âm tiết nên các giá trị dưới đây là tham số mô phỏng, không phải chuẩn tốc độ đọc.

| Giả định trên 7.200 token | Phần đọc | Lựa chọn và thao tác giả định | Tổng |
|---|---:|---:|---:|
| 130 token/phút | 55,4 phút | 5 phút | 60,4 phút |
| 160 token/phút | 45 phút | 5 phút | 50 phút |
| 180 token/phút | 40 phút | 5 phút | 45 phút |

Ngân sách 5 phút gồm 12 lựa chọn × 15 giây và 120 giây thao tác khác. Nếu người chơi đọc rất nhanh, kết thúc sớm là bình thường. Chạy thử tối thiểu 8 người mới như mục tiêu nội bộ sau khi có nội dung. Báo cáo p25, median, p75 theo thiết bị và chế độ đọc. Mục tiêu median lượt đầu 45–60 phút. Đo lại cùng tuyến với Skip Read, kỳ vọng rút ít nhất 50% thời gian active. Không dùng chữ mock để kết luận về nhịp cảm xúc hoặc độ cuốn hút.

## 10. Persistence và phục hồi

```ts
type SaveV1 = {
  schemaVersion: 1
  buildId: string
  contentVersion: string
  graphHash: string
  seed: number
  locale: string
  slot: string
  revision: number
  savedAt: string
  run: {
    runId: string
    nodeId: string
    seq: number
    flags: Record<string, boolean | number | string>
    decisions: Array<{ nodeId: string; optionId: string }>
    activeMs: number
  }
}
```

| Store trong IndexedDB eccehomo | Key | Nội dung |
|---|---|---|
| saves | slot | SaveV1, auto-0..2, quick, manual-01..12 |
| checkpoints | [runId, seq] | Trạng thái trước mỗi choice, giữ tối đa 30 mỗi lượt |
| profile | profileId | Settings, locale, consent, danh sách run được giữ |
| read | [contentVersion, locale, nodeId, textHash] | Dòng đã đọc, độc lập với slot |
| history | [runId, seq] | ID dòng, speaker và tham số render, tối đa 200 mục mỗi lượt |
| outbox | eventId | Event đã cho phép gửi, attempts, nextAttemptAt, expiresAt |

**Ghi** — Save tại dòng ổn định, trước/sau choice, ngay khi quicksave và khi pause. Với skip, gộp ghi thường tối đa 1 giây, luôn flush trước choice/end. Xử lý transaction readwrite cho save, read, checkpoint và outbox liên quan. Tính hash, serialize và chuẩn bị dữ liệu trước transaction. Đọc revision trong transaction rồi so với expectedRevision. Nếu khác, hủy ghi và hiện lựa chọn nạp bản mới hoặc lưu sang slot khác. Chỉ hiện “Đã lưu” sau tx.done.

**Hai tab** — Dùng [Web Locks](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API) giữ một writer theo profile, tab sau vào read-only. Dùng BroadcastChannel để báo thay đổi. Khi thiếu Web Locks, vẫn so revision trong transaction. Khi nâng version DB, đóng connection cũ ở versionchange và nhắc tab còn lại reload.

**Load** — Đọc vào vùng tạm, validate kích thước và schema, migrate tuần tự, kiểm graphHash, nodeId, optionId và flags. Nếu graph đổi, chỉ dùng bảng mapping được Core duyệt. Không suy luận node gần nhất. Lỗi thì giữ nguyên save gốc, cho tải xuống hoặc thử autosave khác. Không xóa DB khi parse lỗi.

**Xuất/nhập** — JSON kích thước tối đa đề xuất 2 MiB, chứa slot và read set tùy chọn. Không kèm consent, outbox hay token. Dùng Zod strict, giới hạn độ dài mảng, cấm khóa nguy hiểm và URL tùy ý. Không render HTML từ save. Import mặc định sang slot trống, không ghi đè ngầm. Checksum phát hiện lỗi truyền, không chứng minh tác giả.

**Hết dung lượng** — Dùng navigator.storage.estimate khi có hỗ trợ. [persist()](https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist) chỉ là yêu cầu và có thể bị từ chối. Ưu tiên dọn cache media có thể tải lại. Nếu không ghi được thì cảnh báo rõ “Phiên này chỉ lưu tạm”, hiện Export. Khi xóa dữ liệu, cho chọn riêng tiến độ lượt, ký ức đã đọc hoặc toàn bộ profile.

## 11. Mock random tái lập được, không có cốt truyện

Chép nguyên khối này vào scripts/mock.mjs. Chạy bằng Node, không cần cài package. Mỗi cụm có 20 dòng chung, 1 lựa chọn hai hướng, 5 dòng riêng mỗi hướng rồi hội tụ. Có 12 cụm. Không có nhân vật thật, tên chương, ending được viết sẵn hay media. Seed đổi độ dài, chữ và mã speaker. Topology cố định để so sánh các build.

```js
import assert from 'node:assert/strict'
import {mkdirSync, writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

const seed = Number(process.argv[2] ?? 42017)
assert(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff)
let s = seed
function int(n) {
  s = (Math.imul(s, 1664525) + 1013904223) >>> 0
  return Math.floor((s / 4294967296) * n)
}
const pool = 'mẫu chữ dòng thử ngắn dài hiển thị vùng trên dưới trái phải đậm nhạt rộng hẹp mức số kiểm tra'.split(' ')
const nodes = {}
function block(id, count, target) {
  for (let i=0; i<count; i++) {
    const key = id + '.' + i
    nodes[key] = {
      kind: 'line', speaker: 'SPK_' + int(4),
      text: Array.from({length: 20 + int(9)}, () => pool[int(pool.length)]).join(' '),
      next: i+1 < count ? id + '.' + (i+1) : target,
      background: null, actor: null, bgm: null, voice: null, video: null,
      cues: []
    }
  }
}
for (let i=0; i<12; i++) {
  block('m'+i, 20, 'q'+i)
  nodes['q'+i] = {kind:'choice', options:['a','b'].map(k => ({
    id:k, label:'Mock '+k.toUpperCase(), next:k+i+'.0'
  }))}
  for (const k of ['a','b']) block(k+i,5,i===11?'end':'m'+(i+1)+'.0')
}
nodes.end = {kind:'end'}
const graph = {schema:1, seed, entry:'m0.0', assets:{}, nodes}
const visited = new Set()
let min = Infinity, max = 0
for (let mask=0; mask<4096; mask++) {
  let id=graph.entry, lines=0, choices=0, words=0
  const seen = new Set()
  while (true) {
    assert(!seen.has(id), 'cycle '+id)
    seen.add(id)
    visited.add(id)
    const node=nodes[id]
    assert(node, 'missing '+id)
    if (node.kind==='end') break
    if (node.kind==='choice') {
      id=node.options[(mask >> choices) & 1].next
      choices++
    } else {
      lines++
      words+=node.text.split(' ').length
      id=node.next
    }
  }
  assert.equal(lines,300)
  assert.equal(choices,12)
  min=Math.min(min,words)
  max=Math.max(max,words)
}
assert.equal(visited.size,Object.keys(nodes).length)
const bytes=JSON.stringify(graph)
const hash=createHash('sha256').update(bytes).digest('hex')
mkdirSync('src/content/mock',{recursive:true})
writeFileSync('src/content/mock/graph.json',bytes)
console.log({seed,hash,nodes:visited.size,routes:4096,min,max,
  minutesAt160:[min/160+5,max/160+5]})
```

**Kết quả chạy kiểm tra** — Node 24.24.0, seed 42017 chạy hai lần cùng SHA-256 `2f612627f7a7145d7bca1b67383b61c36ac9a26a03fac21add1fb6310e6d7981`. Toàn graph 373 node, 4.096 tổ hợp, mỗi đường có 300 line, 12 choice và 1 end. Khoảng 7.106–7.179 token, 49,41–49,87 phút theo mô hình 160 token/phút cộng 5 phút. Seed 1 cho 7.154–7.236 token. Đây là kiểm tra graph, chưa chạy UI.

Để tái hiện bug, ghi seed, graphHash, buildId, mask 0–4095, seq, input và engine browser. Bit thấp nhất của mask điều khiển lựa chọn đầu. `node scripts/mock.mjs 1` ghi đè đúng file mock, chạy lại seed mặc định để khôi phục. Với graph thật có vòng lặp hoặc nhiều hơn hai lựa chọn, thay trình duyệt mask bằng kiểm tra reachability, duyệt state có giới hạn và property test. Không áp đặc tính fixture lên kịch bản thật.


## 12. Multimodal runtime và asset rỗng

Manifest khởi tạo. Đặt metadata trong src/content/media.json. Không thêm file ảnh thay thế, âm thanh im lặng, URL bên ngoài hoặc request tới đường dẫn rỗng.

```json
{
  "version": 1,
  "backgrounds": {},
  "sprites": {},
  "voices": {},
  "music": {},
  "sfx": {},
  "videos": {},
  "captions": {},
  "fonts": {},
  "campaignUrl": null
}
```

Font mặc định của thư viện UI là một phần giao diện. Nếu muốn không có request font cả ở UI mock, bỏ fonts.css và dùng system-ui. Font game vẫn trống. Không đặt src="" trên img, video hoặc audio. NullStage chỉ trả về vùng CSS nền trơn. Không vẽ nhân vật, khung ảnh giả hay sinh nội dung mới.

| Kênh | Có dữ liệu sau này | Khi thiếu hoặc lỗi |
|---|---|---|
| Text | DOM, lang đúng locale, textContent, font fallback | Không có text ở line là lỗi validate |
| Nền và sprite | picture/AVIF/WebP, kích thước khai báo, decode trước swap | Nền CSS và không mount ảnh |
| Chuyển cảnh | Web Animations API cho opacity và transform, hủy theo epoch | Thay tức thì, giữ focus |
| Đồ họa nặng | PixiJS theo feature flag, ưu tiên WebGL khi đã kiểm thử | Về DOM, giữ snapshot và node |
| BGM/SFX/voice | AudioContext sau thao tác Start, gain riêng, duck BGM khi voice thật chạy | SilentAudio resolve ngay. Không chờ ended |
| Video | playsInline, preload metadata, track WebVTT, điều khiển pause/skip | Hiện transcript đã cấp nếu có, không tự chọn đáp án |
| Input | Pointer Events, bàn phím, gamepad tùy chọn | Luôn có điều khiển DOM |

**Cue sheet** — Mỗi cue có id, nodeId, channel, atMs, assetId nullable, durationMs tùy chọn, blocking mặc định false và policy khi skip. Sắp theo atMs rồi id. Dùng khóa runId/epoch/seq/cueId chống phát trùng. Mỗi lần load dựng lại trạng thái nền và BGM, không phát lại SFX cũ. Với cue blocking, phải có giới hạn chờ và nút bỏ qua. Khi assetId null, kết thúc cue ngay cả khi blocking.

**Đồng hồ** — Text dùng đồng hồ active. Voice thật dùng AudioContext.currentTime khi cần đồng bộ. Trong video dùng media time và [requestVideoFrameCallback](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback) nếu hỗ trợ. Không dùng số frame làm thời gian. Một cue chỉ có một đồng hồ chủ. Xử lý play() bị từ chối bằng nút bật âm thanh. Xem [Web Audio](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices).

**Quản lý tài nguyên** — Chỉ preload node kế và metadata nhánh gần nhất. Hủy fetch cũ với AbortController, loại kết quả decode về muộn. Tính gần đúng RAM ảnh RGBA bằng width × height × 4 byte, chưa tính mipmap và bản sao GPU. Ảnh 3840 × 2160 tốn khoảng 31,6 MiB mỗi bản giải mã. Giữ LRU, đóng ImageBitmap, thu hồi blob URL, ngắt AudioNode và hủy texture khi thay scene. Tắt preload suy đoán khi saveData bật. Không lấy file lớn từ cả hai nhánh trước khi người chơi chọn.

**Nâng cấp có điều kiện** — [WebGPU](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API) chỉ bật khi có adapter/device và qua test thiết bị. Mất device thì render lại từ snapshot. [OffscreenCanvas](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas) chỉ dùng sau khi thấy render gây chậm input. [WebCodecs](https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API) cần pipeline demux và kiểm codec riêng, nên giữ HTMLVideoElement cho demo. Không bật cả ba để thử cùng lúc vì khó quy nguyên nhân lỗi.

### Hợp đồng bàn giao asset sau này

Mỗi mục thật cần stable ID, loại, đường dẫn nội bộ theo hash, MIME, bytes, kích thước hoặc duration, locale, fallback, alt/caption, tác giả và quyền phân phối. Validate thiếu file, SHA, case-sensitive path và license trong CI. Không lưu bytes vào save. Bản public có thể không dùng video hay voice. Chỉ chặn khi nội dung tham chiếu tài nguyên bắt buộc bị thiếu.

## 13. Offline và cập nhật an toàn

1. A hoạt động khi API lỗi vì graph đóng gói cùng client. Khi chưa có service worker, không cam kết reload sau khi mất mạng.
2. Nếu Core chọn PWA, dùng [prompt for update](https://vite-pwa-org.netlify.app/guide/prompt-for-update.html). Precache HTML shell, JS, CSS, graph và fallback tối thiểu. Bỏ qua /api, file export, media lớn và response cá nhân. Không tự cache mọi URL.
3. Gắn buildId và contentVersion vào manifest. Dùng asset hash bất biến, HTML và service worker revalidate. Giữ asset của bản trước trên hosting khi chuyển phiên bản.
4. Worker mới chờ. Hiện thông báo ở Title hoặc sau khi save thành công. Nếu có slot bẩn, không reload. Đồng bộ các tab trước khi đổi worker. Khi người chơi đồng ý, flush queue, activate và reload đúng một lần.
5. Chỉ hiện “Sẵn sàng ngoại tuyến” khi các tài nguyên cần thiết đã cache đủ. Kiểm thử bằng production build đã cài service worker, offline rồi mở lại tab. Với media thật, liệt kê riêng nội dung chưa tải.
6. Rollback bằng artifact cũ và manifest tương thích. Không downgrade DB tại chỗ. Nếu save mới vượt schema cũ thì giữ nguyên bản mới và cung cấp export, không buộc ghi đè.

## 14. Backend tối thiểu và quyền dữ liệu

**Mục đích** — Khi Core cần đo thời lượng demo, backend nhận đúng một event tổng hợp trên mỗi lần hoàn thành đã opt-in. Không yêu cầu đăng nhập, không nhận save, nội dung dòng, chuỗi lựa chọn, nhận dạng thiết bị hay transcript. Không có role quản trị trong client.

| Chủ thể | Được làm | Bị chặn |
|---|---|---|
| Người chơi | Chơi, xuất/xóa local, kiểm tra health, gửi event tự nguyện | Không có route xem event của người khác |
| Web client | GET health và POST completion cùng origin | Không chứa DB credential hoặc admin token |
| API service | Validate, insert idempotent, dọn TTL | Không sửa graph hay file build |
| Core | Xem aggregate qua CLI trên máy chủ, quản lý retention | Không nhúng công cụ này vào giao diện public |
| Cố vấn | Chỉ xem thống kê đã lọc khi Core gửi | Không truy cập DB, log raw hoặc production |

### Route contract

- `GET /api/v1/health` trả 200 và `{"ok":true}` khi DB truy vấn được. Nếu DB lỗi trả 503, không lộ stack hoặc đường dẫn.
- `POST /api/v1/completions` nhận application/json, giới hạn 2 KiB. Ví dụ body sau dùng ID giả.
  
```json
{
  "eventId": "17efc781-b96d-4ce4-8cb6-084728e598ed",
  "buildId": "demo-0001",
  "mode": "first",
  "activeSeconds": 3020,
  "schema": 1
}
```

Dùng z.strictObject với eventId UUID, buildId khớp ^[a-zA-Z0-9._-]{1,64}$, mode first hoặc replay, activeSeconds nguyên từ 0 đến 86400, schema literal 1. Từ chối field thừa. Timestamp do server tạo. Không tin dữ liệu này cho thanh toán hoặc thành tích.

```sql
CREATE TABLE IF NOT EXISTS completions (
  event_id TEXT PRIMARY KEY,
  build_id TEXT NOT NULL,
  mode TEXT NOT NULL CHECK(mode IN ('first','replay')),
  active_seconds INTEGER NOT NULL CHECK(active_seconds BETWEEN 0 AND 86400),
  received_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_received ON completions(received_at);
INSERT INTO completions(event_id,build_id,mode,active_seconds,received_at)
VALUES (?,?,?,?,unixepoch()) ON CONFLICT(event_id) DO NOTHING;
```

Tách hai câu DDL vào migration 001 và INSERT vào prepared statement trong route. Khởi động tạo thư mục DB, bật WAL trên đĩa local, busy_timeout 3000 ms. Chạy migration trong transaction trước listen. Đóng DB khi server đóng. Không dùng filesystem tạm của serverless để lưu SQLite. Nếu nhiều replica cần ghi đồng thời, đánh giá PostgreSQL qua cùng repository interface.

**Lắp server** — server/app.ts export buildApp({db, serveWeb}) để test với DB :memory:. Đặt bodyLimit 2048, cấu hình rate limit cho POST ví dụ 20 request/phút theo nguồn tại reverse proxy hoặc plugin. Chỉ tin proxy do Core cấu hình. Không log body, không để access log lưu địa chỉ lâu hơn cần thiết. server/main.ts parse env, mở DB, đăng ký /api trước static, bật @fastify/static với root tuyệt đối của dist khi SERVE_WEB=true. Trả JSON 404 cho /api không hợp lệ. Không dùng wildcard trả index.html cho API.

**Mã phản hồi** — 201 mới, 200 duplicate cùng payload, 409 nếu cùng ID khác payload, 400 schema, 413 quá lớn, 415 sai MIME, 429 giới hạn, 503 tạm lỗi. Khi INSERT không tạo row, đọc lại bằng ID và so field. Kiểm thử bằng Fastify inject. Không tự gửi request đến production trong test.

**Consent và retry** — Tắt mặc định. Chỉ enqueue khi flag bật và người chơi chủ động đồng ý. Ghi UUID một lần. Retry khi lỗi mạng, 429 hoặc 5xx sau 2, 5, 15, 60 và 300 giây cộng jitter. Tôn trọng Retry-After. Hết lượt hoặc sau 24 giờ thì bỏ. Không retry 4xx còn lại. Tắt consent sẽ xóa queue chưa gửi. Dữ liệu đã gửi không tự biến mất. Đề xuất dọn row sau 30 ngày bằng tác vụ hằng ngày. Nếu không cần đo, giữ flag false và không mở endpoint public.

## 15. Kiểm thử có thể giao cho CI

Tạo playwright.config.ts ở root. Chạy sau khi app có nút Start, dialog, Choice và các test tương ứng.

```ts
import { defineConfig, devices } from '@playwright/test'
export default defineConfig({
  testDir: './tests/e2e',
  use: { baseURL: 'http://127.0.0.1:4173', trace: 'retain-on-failure' },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['iPhone 13'] } }
  ]
})
```

Chạy `npm run verify` rồi `npm run e2e`. E2E preview kiểm frontend. Dùng page.route giả lập API cho timeout/429. Test API thật bằng inject và riêng một lần dev:all qua proxy. Không dùng tăng tốc test làm mặc định bản public.

| ID | Kịch bản | Điều kiện đạt |
|---|---|---|
| T01 | Generate seed 42017 hai lần, seed 1 một lần | Hash A=A, A khác B, graph đi hết |
| T02 | fast-check tạo chuỗi ADVANCE, CHOOSE, LOAD, PAUSE | Không tới node thiếu, seq không lùi trong cùng epoch, replay xác định |
| T03 | Nhấp hai lần vào cùng một choice | Một decision, không tự nhảy dòng đầu nhánh mới |
| T04 | Auto đang chạy rồi mở Settings, ẩn tab 60 giây | Không tăng node hay activeMs trong khi pause |
| T05 | Đọc nhánh A, replay chọn B và Skip Read | Dừng trước dòng B chưa đọc |
| T06 | Save ở choice, đóng browser rồi load cùng profile | Cùng option, flags và vị trí, không áp dụng choice lần hai |
| T07 | Hai tab cùng revision, một tab ghi trước | Tab còn lại không ghi đè |
| T08 | JSON lỗi, version mới hơn, quota đầy | Giữ dữ liệu gốc, cho export và tiếp tục RAM khi phù hợp |
| T09 | Không media, WebGL tắt, audio bị chặn | Không request media, không có promise treo, tới End |
| T10 | Load khi callback video hoặc transition cũ trả về | Epoch mới không nhận cue cũ |
| T11 | API chết, gửi trùng ID, tắt consent | Chơi được, DB tối đa một row/ID, queue được dọn |
| T12 | PWA cập nhật giữa lượt, reload offline | Không tự reset, nếu đã cache đủ thì mở lại đúng bản |
| T13 | Chỉ bàn phím, zoom 200%, reduced motion, màn 360 × 800 | Không mất lựa chọn, focus trả về đúng nút, không cuộn ngang |
| T14 | Import văn bản chứa markup và đường dẫn ngoài | Hiển thị text an toàn hoặc từ chối. Không thực thi hoặc tải ngoài |
| T15 | Chạy 60 phút và 30 vòng replay | Không tích lũy listener, timer, texture hoặc audio context |
| T16 | Build public chứa graph mock hoặc cờ debug | CI phải từ chối phát hành |

### Ngân sách kỹ thuật đề xuất, chưa phải số đo

- JS khởi động gzip tối đa 350 KiB, đo riêng font, fixture và chunk lazy. Nếu vượt, xuất báo cáo bundle rồi xem xét từng import Astryx và script test lọt vào runtime.
- Trên điện thoại mục tiêu, p95 từ input tới thay đổi hiển thị dưới 100 ms. Tách thời gian transition có chủ ý. Mục tiêu 60 fps khi có animation, giảm hiệu ứng nếu dưới 30 fps kéo dài.
- Sau warm-up, so ba snapshot heap ở vòng 5, 15 và 30 cùng màn hình. Điều tra tăng liên tục hoặc tăng trên 20% sau GC. Theo dõi riêng texture GPU và audio buffer.
- Chạy Chrome/Edge Windows, Android Chrome và iOS Safari thật. WebKit mô phỏng không thay được test iPhone. Tối thiểu kiểm tra xoay màn hình, bàn phím, loa tắt, tab nền, chạm liên tục, mạng yếu và máy ít bộ nhớ.
- Test tự động bổ sung kiểm tra axe, đọc thử VoiceOver/NVDA và điều hướng focus. Không gửi trace có thông tin cá nhân cho cố vấn.

## 16. Build, kiểm soát phát hành và rollback

**CI trên PR** — Runner mới, npm ci, tạo mock, kiểm schema, lint, typecheck, unit/property tests, build và Playwright. Cài browser trên Linux bằng `npx playwright install --with-deps chromium webkit`. Đặt timeout job. Lưu báo cáo khi lỗi. Không cấp token deploy và không chạy mã không tin cậy trong pull_request_target có quyền ghi.

**Build nội bộ** — Cho phép mock và manifest rỗng. Gắn nhãn “INTERNAL MOCK” ở Title. Server và biến môi trường tách khỏi dist. Chỉ chia sẻ preview khi Core quyết định. Script ví dụ ở mục 7 tạo bản nội bộ.

**Build public** — Core chọn graph đã duyệt. Thêm entry riêng import graph thật hoặc Vite alias trỏ đúng một nguồn khi build. Script release check đọc metadata build, thất bại nếu contentMode khác public, nguồn trỏ mock, còn công cụ nhảy node, thiếu asset bắt buộc hoặc thiếu giấy phép. Kiểm tra artifact cuối, không chỉ biến môi trường. Build lại và chạy test trên chính artifact public, tạo digest rồi mới duyệt phát hành. Hiện tại chưa có nội dung nên điều kiện public phải thất bại.

**Vận hành** — HTTPS, giữ index.html revalidate, asset có hash cache immutable, /api trả no-store. Test CSP ở Report-Only trước khi áp dụng, kiểm tra nguồn font/style của Astryx, media và worker thực sự dùng. Không cho phép nguồn ngoài không cần thiết. Kiểm thử link chiến dịch trên thiết bị thật khi Core đã thêm URL. Giữ bản build cũ, migration tương thích và cách quay về bằng đổi con trỏ release. Sao lưu SQLite bằng backup API khi DB hoạt động và thử restore vào file riêng.

### Phiếu quyết định dành cho Core

Các ô độc lập. Chọn bất kỳ câu hỏi nào để mở thảo luận. Chưa đánh dấu nghĩa là chưa được duyệt.

- [ ] D-01 · Core giữ độc quyền sửa, merge và phát hành. Cố vấn chỉ trả đề xuất.
- [ ] D-02 · Một repo, React 19 + Astryx + TypeScript + Vite, UI qua adapter.
- [ ] D-03 · XState cho session, reducer thuần cho luật chơi và idb cho save.
- [ ] D-04 · Dùng fixture seed 42017 cho CI, 300 dòng mỗi đường đi, 12 choice.
- [ ] D-05 · Dùng DOM, NullStage và SilentAudio. Chưa đưa renderer GPU vào bundle.
- [ ] D-06 · Bật hay tắt PWA sau khi kiểm thử cập nhật và rollback.
- [ ] D-07 · Giữ API local và telemetry tắt mặc định. Quyết định riêng nếu thu số đo.
- [ ] D-08 · Mục tiêu median 45–60 phút cho lượt đầu, replay cùng tuyến giảm ít nhất 50%.
- [ ] D-09 · Xác nhận thiết bị mục tiêu, ngân sách tải và checklist trước khi công bố.

## 17. Tài liệu đối chiếu vận hành

- [GitHub rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets), [CODEOWNERS](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners) và [deployment environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments). Đối chiếu theo gói và độ riêng tư repo trước khi dựa vào tính năng bảo vệ.
- [Astryx core](https://github.com/meta/astryx/blob/main/packages/core/README.md), [XState](https://stately.ai/docs/xstate), [IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API) và [Playwright](https://playwright.dev/docs/test-configuration). Các nguồn thư viện và browser API khác nằm ngay cạnh quyết định sử dụng.
- Bằng chứng thực thi hiện có chỉ bao gồm generator và kiểm tra đường đi. Chưa có repo triển khai, số đo browser thật, kết quả thử người dùng, asset hoặc nội dung phát hành.

