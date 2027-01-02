# Codex Office

Open [Codex Office](http://127.0.0.1:8771) for Codex or [Agent Office](http://127.0.0.1:8770) for Claude Code. Both use the same map, characters, rooms, Board and Chat layouts. Each installation keeps its own application copy, user service, control key and SQLite database. Browser preferences are separate by port.

## First use

1. Open Codex Office. Look under **Projectless** for chats outside Git repositories. The Office follows saved local sessions from the Codex account present at setup. Internal guardian reviews and background exec sessions are excluded.
2. To send messages, create a chat, hide a chat or make a decision, run the command below in a local terminal. Click **Unlock** and paste the key into that tab. Keep the key private. Click **Lock** when finished.

   ```sh
   ~/.local/share/codex-office/office key
   ```

3. To forward desktop shell requests, review the **PermissionRequest** hook in **Codex Settings → Hooks**. Check that the command ends with `codex-office/app/codex/hook.py`. Trust it only if you want to handle these requests here. A changed hook can require another review.
4. Open a new Codex conversation to pick up the optional MCP tools and the `codex-office` skill if your existing conversation does not show them.

The dashboard listens only on IPv4 loopback. Anyone able to query that local port can read visible history. Do not expose it through a network proxy or use it on an untrusted shared computer. The key protects control requests. Chat views show visible messages and tool summaries, excluding reasoning and raw command output. The latest 5,000 display events per thread are kept in memory. Local records can lag. An incomplete turn without new activity becomes quiet after two minutes.

## Which actions work?

| Action | Existing Codex thread | New chat started in Office |
|---|---|---|
| Read activity and history | Yes | Yes |
| Send while busy | Queue a follow-up | Steer the active turn |
| Stop a turn | Use Codex | Open the chat and press Stop with the message box empty |
| Bash approval | Trusted hook and unlocked Office tab | Direct requests from the owned App Server |
| Other permissions | Use Codex | Unsupported grants are declined |

**New chat** starts a paid Codex turn only after you submit your first message. The runtime starts with a read-only sandbox, in the selected repo or the separate Office workspace. Keep the service running during managed work. Its private App Server processes end when the service stops or updates. Saved chats can reappear as ordinary queue-only sessions. Office never automatically takes control of a running desktop turn.

Messages are text only. Queue acceptance does not guarantee delivery to an unloaded desktop chat. Check Codex before retrying. Office does not attempt desktop interruption, process attribution, automated reports, attachment uploads, or remote pairing. Explicit helper records are grouped with their parent. Fork and helper behavior can vary by Codex build.

For desktop approvals, an unlocked tab renews a 25-second lease. Without a lease, or if the thread or turn cannot be matched, the hook returns no decision. An unanswered desktop request falls back to Codex after about 45 seconds. For Office-owned chats an unanswered command request is declined after two minutes. Decisions are single-use. Never approve an unfamiliar command.

## Maintenance

Run these from the `codex-implementation` worktree. The installed `~/.local/share/codex-office/office` command links to this checkout. Keep the checkout available. Use Python 3.11 or later, Linux user systemd and a Codex CLI on PATH.

```sh
python3 -B codex/test_codex.py -v
bin/codex-office setup
bin/codex-office status
bin/codex-office update
```

Setup requires one identifiable local account. It creates `~/.local/share/codex-office` and `~/.config/systemd/user/codex-office.service`. The optional desktop integrations use the following commands on a fresh installation.

```sh
bin/codex-office mcp-on
bin/codex-office hooks-on
mkdir -p ~/.agents/skills
ln -sT ~/.local/share/codex-office/app/codex/skill ~/.agents/skills/codex-office
```

The `codex_office` server provides `office_steps` and `office_who`. Progress comes from recorded MCP calls and supported native plan updates. Tool discovery depends on the active Codex client. The skill is separate from Claude's `/office`.

To restore hidden chats and projects, run `bin/codex-office restore`. To stop or restart only Codex Office use `bin/codex-office stop` or `bin/codex-office start`. For diagnostics use `journalctl --user -u codex-office.service -n 40`. To disable the integrations use `bin/codex-office hooks-off`, `bin/codex-office mcp-off`, and `systemctl --user disable --now codex-office.service`. Remove the skill symlink only if it points to this installation.

## Implementation notes

The Codex installer derives its frontend from a private copy of the current worktree’s assets. Changes to the shared frontend can require updating the checks in `codex/frontend.py`. A failed template match stops the build before replacing the installed assets. No Claude source files need to change. Codex session parsing relies on observed local formats, so rerun the tests after client upgrades. See [the pipeline inventory](CODEX-PIPELINE.md) for earlier experiments.
