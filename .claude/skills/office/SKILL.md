---
name: office
description: Opens and manages Agent Office, the user's local page that shows every Claude Code agent at work in a pixel art city of offices. Use for "/office", "start the office", "open the office", "is the office running", "close the office", "cover this repo", "stop covering it", or to take one chat out or put it back: "/office leave", "/office join", "remove this chat from the office". Also to show on the board what this chat is waiting for: "/office wait", "show that you're waiting on the index". Or to grey out its building: "/office dormant", "make this chat dormant". Or to have chats share a building: "/office nest", "put this chat in the same building as X". Not for Microsoft Office or documents.
argument-hint: "[start | status | wait <what for> | dormant | nest | leave | join | cover <repo> | uncover <repo> | stop]"
---

# Agent Office

Everything goes through one command, which works from any folder:

`~/.local/share/agent-office/office`

Below it's written as `office`. If that file isn't there, the office isn't set up on this computer yet: follow `SETUP.md` in the agent-office repo.

It runs on the user's own computer. In a cloud session, say so instead of trying.

## Start (also when no action is given)

1. Run `office up`. It's safe if the office is already open, and prints the link.
2. Run `office status` to see what's covered.
3. Give the link: http://127.0.0.1:8770. If this chat's folder isn't inside a covered folder and this chat isn't covered itself, add that it won't show up, and offer to cover its repo. Don't cover it unasked.

If it doesn't start, show the error it printed. Don't start the server another way.

## Cover a repo

1. Work out the folder. "This repo" is the main checkout, not a worktree: the parent of `git rev-parse --path-format=absolute --git-common-dir`. For a name, look for that folder. If several match, ask which.
2. Run `office cover <absolute path>`. Chats opened there or in a folder below it show up within seconds, without a restart. If the office is closed, say so and offer to start it.
3. Say what they get: rooms, live activity, and the main chat's steps. Helpers' steps, "needs you", messages, answering permissions and stop also need the office's hooks, which `office hooks on` adds for every project at once, or `office hooks on <path>` for one folder. Mention that, but don't add hooks unless the user asks.

If `office status` says "left out: every chat in" that repo, the whole repo was taken out of the office. `office cover` on it brings it back, and `office join` brings back a single chat of it.

## Show what this chat is waiting for

When a turn ends the board says "Your turn", even if the chat is really waiting for something outside it, such as a job on a server.

- Run `office wait 'the backlog index'` before ending the turn: a few plain words for what it's waiting for, without "waiting for", in single quotes. The board then shows "Waiting: the backlog index" and for how long.
- It's dropped when the chat's next turn starts. If it's still waiting at the end of that turn, run it again.
- `office wait --clear` drops it sooner.
- Don't use it when the user is the one being waited for. "Your turn" is right then.

There's no need to change a task list or leave a step open for this.

## Make a chat dormant

- `office dormant` greys out the building of the chat it runs in once the turn ends. Its next turn wakes it up. For another chat, add its ID from `office chats`.
- `office dormant --clear` undoes it.
- Run it last, and keep the reply to one line: the chat stays in the office, and a new message wakes it.
- A chat nobody has used for 5 minutes goes dormant by itself, but not while it's working, needs the user, failed, or is waiting for something.
- A chat whose program has stopped stays as a dark building for a day after its last activity, unless the user archives or deletes it in the Claude app. `office leave ID` takes it out sooner.

## Put a chat in another chat's building

Forks share their parent's building by themselves. For any other pair, or to move a fork:

1. Find both IDs with `office chats`. This chat's own is in `$CLAUDE_CODE_SESSION_ID`. If several titles match, ask which.
2. Run `office nest <child ID> <parent ID>`. The child moves into the parent's building within seconds. From then on it leaves and joins the office with the parent, unless it was set itself.
3. `office nest --clear <child ID>` undoes it. A fork then goes back to the chat it was forked from. Nesting the child again moves it to another building.

"Put this chat in the same building as X" makes this chat the child and X the parent.

## Take one chat out, or put it back

- `office leave` takes the chat it runs in, and its helpers, out of the office. The chat keeps running. `office join` brings it back, and also adds a chat whose folder isn't covered. If the office is closed, `join` opens it and prints the link.
- Chats started from a chat (forks, side chats, the ones nested under it in the Claude app or with `office nest`) leave and join with it, unless they were set themselves.
- For another chat, find its ID with `office chats`, then `office leave <ID>` or `office join <ID>`. If several titles match, ask which.
- "/office close" or "/office exit" means `leave`. Only "close the office", "shut it down" or "stop the office" means `down`, which closes it for every chat.

Say it's out (or back) within seconds, and how to undo it.

## The rest

| The user wants | Run |
|---|---|
| Is it open, what's covered, what was taken out | `office status` |
| Stop showing a repo | `office uncover <absolute path>` |
| Bring back a repo that was taken out | `office cover <absolute path>` |
| Close it, until it's started again | `office down`, only when they ask |

Leave `pair`, `unpair` and `update` alone unless the user asks for them by name: pairing lets a browser steer agents, and `update` installs whatever is in the agent-office folder right now.

Keep the reply to a line or two, with the link.
