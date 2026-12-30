# Setting up Agent Office

Written so that Claude Code can follow it on a new computer. It works just as well by hand.

**If you are Claude:** "set it up" covers steps 1 to 3. Steps 4 to 6 change other projects or let other devices in, so offer them and do each one only if the user says yes. Don't install system packages or change permission settings without asking.

## 1. Check the computer

- Linux with systemd. On anything else, stop here and say so.
- Python 3.11 or newer at `/usr/bin/python3`.
- `git`, and Claude Code used at least once, so that `~/.claude` exists.

```bash
uname -s; /usr/bin/python3 --version; git --version; systemctl --user is-system-running; ls -d ~/.claude
```

`degraded` is fine for systemd. `offline`, or an error, is not: see [Troubleshooting](#troubleshooting).

## 2. Clone and set up

Put it somewhere it can stay, because the command and the skill are links into this folder.

```bash
git clone https://github.com/ItsNotCam/agent-office.git ~/src/agent-office
```

```bash
~/src/agent-office/bin/office setup
```

`setup` is safe to run again. It:

1. checks the computer and says what's missing
2. runs the tests, which takes up to a minute, then copies the office to `~/.local/share/agent-office`
3. starts it as a user service, `agent-office.service`, which comes back each time you log in
4. installs the `/office` skill for your user, as a link in `~/.claude/skills`, so it works in every project. If something else is already there, it's left alone

It ends with `Open: http://127.0.0.1:8770`. Open that page.

## 3. Choose which projects show up

Until you add more, the office shows only chats opened in the agent-office folder itself. Ask the user which folders to add. A parent folder such as `~/src` covers everything inside it.

```bash
~/src/agent-office/bin/office cover ~/src/my-project
```

Chats opened there appear within seconds, including ones that are already open. This alone gives you rooms, live activity, files changed, final reports, what each chat is running and the main chat's steps.

**Check it:** `office status` lists the folder, and a chat opened there is on the page. That's the setup finished.

## 4. Optional: steps, "needs you", messages, permissions and stop

**Messages, permissions, "needs you" and stop**, in every project at once:

```bash
~/.local/share/agent-office/office hooks on
```

It adds the office's hooks to `~/.claude/settings.json` and leaves everything else in there alone. A chat that's already open doesn't need a restart, only one message in the Claude app. `office hooks off` takes them out again. For the chats opened in one folder only, add its path: `office hooks on ~/src/shop`.

**Steps of helpers** also need the office's tools, in each project. The agent-office folder already has them. For another project:

1. Skip this if you ran the command above. Otherwise merge the `hooks` from [hooks/settings.example.json](hooks/settings.example.json) into that project's `.claude/settings.json`. Keep the hooks that are already there. If the project has the office's hooks from before chats could be answered on the page, replace its `PermissionRequest` one and add `Stop`. For just yourself, use `.claude/settings.local.json`.
2. Merge the `office` server from [mcp/mcp.example.json](mcp/mcp.example.json) into that project's `.mcp.json`.
3. Open a **new** chat there. Claude Code may ask you to trust the folder and to allow the `office` server.

The example file also has `permissions` and `enabledMcpjsonServers`, which let agents report steps without asking you each time. They're a convenience: leave them out unless the user wants them.

If the project is shared, remember that `.claude/settings.json` and `.mcp.json` go to everyone. On a computer without the office the hooks do nothing, but the `office` server shows as failed.

## 5. Optional: use it from another device

On this computer everything works straight away. Opening the office from another device needs pairing.

```bash
~/src/agent-office/bin/office pair
```

It prints a link for your other Tailscale devices, if Tailscale is running, and one for this computer, which doesn't need it. Open the right one in the browser you want to pair. Each link works once, for 10 minutes. `office devices` lists what's paired and `office unpair N` removes one.

## 6. Optional: extras

- **Desktop notifications** need `notify-send` (`libnotify` on Fedora and Arch, `libnotify-bin` on Debian and Ubuntu). They're on by default. `office notify off` stops them.
- **Pictures without asking.** Claude asks before it opens each picture pasted into a message. To stop that, the user adds the rule under [Set it up](README.md#set-it-up) in the README to `~/.claude/settings.json` themselves. If you are Claude, show them the rule and leave the file alone.
- **Keep it open while logged out**, for a computer you only reach remotely: `loginctl enable-linger`.

## Update

```bash
git -C ~/src/agent-office pull
```

```bash
~/src/agent-office/bin/office update
```

`update` runs the tests first and keeps the old version if they fail. Open pages reload by themselves.

## Remove

```bash
~/src/agent-office/bin/office down
```

Then delete `~/.config/systemd/user/agent-office.service`, the link `~/.claude/skills/office`, `~/.local/share/agent-office` (agents' names, covered folders and paired devices) and this folder. Run `office hooks off` before that, and take the hooks and the `office` server out of any project you added them to.

## Troubleshooting

| What you see | What to do |
|---|---|
| It started but isn't answering | `journalctl --user -u agent-office.service -n 30`. If port 8770 is taken, close the other program |
| systemd isn't running for this user | Common over `su` or in a container. Log in normally or over SSH, and try again |
| Tests failed | Nothing was changed. The output says which test |
| A chat isn't on the page | `office status`: is its folder covered, and was its repo taken out? `office cover` on that repo brings it back. `office chats` lists what's open |
| No steps, or no "needs you" | That project needs step 4, and a chat opened after it |
| The `office` tool server failed | The office wasn't set up yet when the chat started. Open a new chat |
| `/office` isn't known | Open a new chat. If it's still missing, run `office setup` again and read the line about the skill |
| The page says to pair | Step 5 |
| "To message this chat from here, send it one message in the Claude app first" | Do that. If it stays, run `office hooks on` (step 4) |
| A permission shows in the app but not on the page | The project's `PermissionRequest` hook is the old one: step 4 |
| I moved the agent-office folder | Run `bin/office setup` from its new place, then `office cover` the new path |
