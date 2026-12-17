---
type: index
tags: [eccehomo, home]
---

# ECCEHOMO · Trang chính vault

Vault Obsidian là toàn bộ repo. Link dùng cú pháp Markdown tương đối, nên đọc được cả trên GitHub.

## Thiết kế và vận hành
- [System design v2.0](system-design.md): kiến trúc, statechart, save, mock, test T01–T16
- [CLAUDE.md](../CLAUDE.md): vai trò Core và Claude Code, lệnh, ranh giới module
- [README](../README.md): khởi chạy nhanh
- [Phiên bản đã resolve](versions.md)

## Quyết định và đề xuất
- [Sổ quyết định và phiếu D-01…D-09](decisions/README.md)
- [ADR-0001 · Vai trò Claude Code](decisions/ADR-0001-agent-role.md) (pending_core)
- [Danh sách proposal P-xxx](proposals/README.md)

## Mẫu (Templates → Insert template)
| Mẫu | Dùng khi | Lưu vào |
|---|---|---|
| [Proposal](templates/Proposal.md) | Mở P-xxx theo hợp đồng §3 | `docs/proposals/` |
| [ADR](templates/ADR.md) | Core ghi quyết định đã ACCEPT | `docs/decisions/` |
| [Task report](templates/Task-report.md) | Báo cáo một task theo kế hoạch thực thi | `docs/notes/` |

## Quy ước
- Note mới mặc định vào `docs/notes/`, đính kèm vào `docs/attachments/`.
- `docs/decisions/` là sổ của Core: chỉ Core ghi hoặc duyệt (§3, ADR-0001).
- Không đưa secret, save người chơi hay log thật vào vault, vì vault nằm trong Git.
- Cấu hình `.obsidian/` chung được commit: `app.json`, `core-plugins.json`, `templates.json`. Workspace, cache và plugin cá nhân bị bỏ qua.
