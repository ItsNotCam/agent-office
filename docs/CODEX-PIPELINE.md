# Agent Office for Codex · pipeline inventory

Reviewed against Agent Office `5648cea` and local Codex CLI `0.180.0-alpha.5.1`. This is a design inventory. No integration has been installed or run.

**First milestone — see both offices side by side.** Keep the current Claude service on 8770. A second, Codex-only instance could use the same map, rooms and Board with its own local data. A second port alone would still display Claude because `server/office.py:main` constructs `transcripts.Office` unconditionally. The first change would be selecting a session source there.

## 1. Read-only path

Follow one thread from discovery to the map. Each row depends on the preceding data, except conversation history, which can wait until the map works.

| Stage | Current code | Codex equivalent or decision | Check before moving on |
|---|---|---|---|
| 1. Instance | `bin/office` setup, update, up, down, status and `server/office.py` main | Reuse `OFFICE_DATA`, `OFFICE_PORT`, `OFFICE_TAILNET`. Proposed defaults are a separate app directory and service, port 8771 if free, tailnet off. Split hardcoded unit, CLI link, deployment target and skill paths. | Starting, updating or stopping either instance leaves the other intact. No shared SQLite, token, pairing records, pending messages or wake markers. |
| 2. Discover | `server/transcripts.py` Office.sessions, running, job, find, takes | Prefer [App Server](https://learn.chatgpt.com/docs/app-server) `thread/list` and `thread/read` if they see existing desktop threads. Page through results. Local fallback is a date-partitioned rollout scan plus title index. Use the thread ID for identity and cwd for coverage. | A known desktop thread appears without resuming it. Excluded folders, archived threads and out-of-scope accounts stay hidden. Missing metadata never causes blanket inclusion. |
| 3. Group | `server/repos.py`, `server/kin.py`, Office.settle, town, house | Keep Git root, branch, duplicate-name handling and manual nesting. Replace Claude desktop metadata and worktree naming assumptions. Use explicit Codex ancestry and source type to distinguish helpers, forks and independent threads. | Two repos with the same name stay distinct. A fork gets its own chat. A confirmed helper gets one desk. Unknown ancestry stays unclassified. |
| 4. Track turns | `server/transcripts.py` Tail, Log.feed, Chat.poll, Office.view, sub_view | Adapt normalized thread, turn and item events to Office states. Track open calls by ID. Prefer live runtime status when available. Track observed activity separately from evidence that a session is still running. | A completed turn goes idle, an interruption clears busy state, a missing completion eventually shows stale activity. A tool error alone does not fail the turn. |
| 5. Describe work | `server/story.py`, Log.take_steps, Office.row, detail | Translate commands, file changes, assistant updates and MCP results. Use explicit plan items when available. Leave progress empty when unknown. Keep tool calls distinct from successful changes. | Duplicate event representations count once. Two calls finishing out of order remain attached to the right turn. |
| 6. Publish | `server/office.py` Live.tick, Live.detail, Handler.events, `server/names.py`, `web/app.js`, `web/board.js`, `web/office.js` | Retain names, cast, placement, map, rooms and event stream. Supply the chat and agent fields below. Separate Claude-specific decorators and actions from display logic. | Reload preserves desk identity. Board and room agree. No Claude requests are issued by the Codex view. |
| 7. Read chat | `server/talk.py`, Live.chat, Live.picture, `web/chats.js`, `web/pane.js` | Map `thread/turns/list` and `thread/items/list` or a bounded rollout reader to existing page shapes. Allow only user-visible messages, safe tool summaries and authorized attachments. | Older pages load without duplication. Compaction does not replay history. Hidden context, reasoning, credentials and raw tool payloads stay out of the page. |

### Data the renderer already expects

- `Office.view` and `house` supply `id, title, from, reach, off, app, state, since, last, agents, home`. The lead is first. Keep Claude deep links empty and reachability false until the correct transport is known.
- `Office.row` supplies `id, state, act, steps, done, since, last, at, calls, report, model, model_name, effort` plus lead/helper labels and context. Normalize timestamps to milliseconds. Keep native thread, turn and item IDs separate.
- `Live.tick` publishes `{ver, chats}`. It also reads internal Claude log objects for reports, wake-up and notifications. An adapter returning rows alone will fail if those consumers remain active. Gate each consumer and its HTTP actions on supported capabilities.

### Evidence from this machine

Eight local rollout files were sampled for record types and field names. These are observations of one build, not a stable API. No conversation text or account identifiers are included here.

| Observed input | Use | Limitation |
|---|---|---|
| `~/.codex/session_index.jsonl` with `id, thread_name, updated_at` | Title lookup | No cwd or proof of liveness |
| `~/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl` with `session_meta` | ID, cwd, parent_thread_id, source, workspace roots | Parent field presence alone does not prove helper status. Check older files for long-running threads. |
| `turn_context`, `event_msg.task_started`, `task_complete`, `turn_aborted` | Model, effort, turn boundaries and interruption | Missing terminal events are ambiguous after a crash. |
| `event_msg.item_completed` with UserMessage, AgentMessage, CommandExecution, McpToolCall and ContextCompaction | Prefer typed items for display | Do not also count matching response items. Skip Reasoning. |
| `response_item.custom_tool_call` and matching output | Fallback activity by call_id | An orchestration call may wrap several operations. Never execute its input or infer edits from command text. |

A file reader would need incremental offsets, incomplete-line handling, truncation detection and a bounded rescan. Do not write to Codex storage. Confirm that desktop activity appears promptly before choosing this path over App Server. Neither a separate App Server process nor access to stored history establishes control over an existing desktop turn.

## 2. Hook substitutions

The current path runs from `server/wiring.py` through Claude settings and `hooks/office_hook.py` into `server/office.py` Hooks and `server/asks.py`. [Codex hooks](https://learn.chatgpt.com/docs/hooks) use a different configuration and response contract. Candidate locations are trusted project `.codex/hooks.json` or user `$CODEX_HOME/hooks.json`. Test one scope at a time. The names below reflect published documentation, not a successful live hook test on this desktop.

| Claude event | Codex candidate | What changes |
|---|---|---|
| SessionStart | SessionStart | Resolve thread and cwd. Deduplicate resumed sessions. |
| SubagentStart | SubagentStart plus SubagentStop | Confirm parent and helper identifiers in real payloads. |
| UserPromptSubmit | UserPromptSubmit | Clear manual waiting on the next turn. Avoid forwarding prompt bodies. |
| PreToolUse | PreToolUse | Translate tool identifiers and input schema. Do not inject queued Claude notes. |
| PostToolUse | PostToolUse | Close the matching operation and reconcile against item completion. |
| PostToolUseFailure | Failed item or turn status | No same-name hook in the reviewed list. Distinguish tool failure from turn failure. |
| PermissionRequest | PermissionRequest | Validate supported tools, timing and decision schema before permitting any browser response. |
| Stop | Stop plus Interrupt and SessionEnd | Separate end of turn, interruption and closure. Do not port the blocking Claude wait loop. |
| Notification | Runtime status and Office notifications | Derive alerts from state changes and suppress duplicates. |
| Elicitation | App Server request if surfaced | Display only requests with verified ownership and expiry. |
| ElicitationResult | Request resolution or cancellation | Clear stale prompts even if answered in Codex itself. |

## 3. Optional integrations and controls

| Feature and source | Reuse | Replace or defer |
|---|---|---|
| `mcp/office_mcp.py` office_steps | Validation, step count and labels | The existing tool only acknowledges input. Verify a real Codex MCP call exposes structured arguments to the reader before claiming progress works. Otherwise prefer native plan events. |
| office_who and `server/names.py` | Name matching and local lookup | Set the Codex instance port explicitly. The default reaches Claude. Remove Claude ListAgents and SendMessage directions. Return names and status until routing is proven. |
| `.mcp.json`, `.claude/skills/office/SKILL.md`, `bin/office`, `server/caller.py` | CLI intent, cover, leave, join, wait, dormant, nest | Use [Codex MCP configuration](https://developers.openai.com/codex/mcp/) and a separate [Codex skill](https://developers.openai.com/codex/skills/) under `.agents/skills`. Replace Claude session environment, process ancestry and path checks with verified thread identity. Never guess the newest thread. |
| `server/controls.py`, `server/wake.py` | Pending state and delivery UI | For an owned connection, evaluate `turn/start` when idle, `turn/steer` while active and `turn/interrupt` to stop. Verify the exact thread and turn, reconcile acknowledgements and reject stale actions. Never launch a second writer to test visibility. |
| `server/asks.py`, `web/controls.js` | Question layout | Require a live request ID and supported response path. Keep approvals in Codex until timeout, cancellation and double-answer races are tested. |
| `server/reports.py` | Report display and timestamps | Replace Claude CLI prompts and agent addressing. Separate a passive history summary from a new billable turn. Defer automatic wake-ups. |
| `server/office.py` Handler.open/new_chat, `web/common.js`, `web/app.js`, `web/controls.js` | Navigation and toolbar | Replace Claude URLs, archive prompt, new-chat launcher and wording. Verify desktop opening separately from App Server thread creation. |
| `server/processes.py`, `server/usage.py` | Host metrics | Replace CLAUDE_CODE_SESSION_ID and job-file attribution. Only show per-thread processes with reliable ownership. |
| `server/notify.py`, pairing and remote access | Alert rendering and device management | Keep local-only initially. Separate credentials and verify that no Claude pairing grants Codex access. |

## 4. Verification order

1. **Prove visibility.** Compare one desktop thread against read-only listing and local records. Check title, cwd, start, completion, abort and restart. Never resume a thread for discovery.
2. **Prove isolation.** Replay sanitized fixtures against the row contract in `tests/test_transcripts.py` and `tests/test_office.py`. Check identical repo names, excluded folders, missing parents, long-running sessions and two simultaneous offices.
3. **Prove helper identity.** Capture a known fork and a known helper separately. Verify no duplicate buildings or orphaned active desks. This distinction remains unverified locally.
4. **Prove optional enrichment.** Extend `tests/test_hooks.py` and `tests/test_talk.py` with Codex-shaped events, truncated lines, compaction, duplicate delivery and an MCP call with a known plan.
5. **Consider control only after visibility works.** Use an isolated test thread for `tests/test_controls.py`, `tests/test_wake.py` and `tests/test_reports.py`. Confirm ownership, disconnection, expired approvals and idempotent retries. If desktop control cannot be verified, retain a view-only office.

The first milestone ends after step 3. It needs no change to Claude settings, no MCP installation, no approval interception and no new model turns.

## 5. Verification results for the installed desktop

Read-only follow-up on CLI 0.180.0-alpha.5.1. The running desktop App Server has no listener override and defaults to stdio. The default daemon control socket was absent when checked outside the sandbox. A separate process cannot simply join that stdio connection. No live action was sent.

| Question | Verified evidence | Outstanding test |
|---|---|---|
| Which children get desks? | Of 129 sampled rollout files, eight had a parent. All eight linked to existing parents and were internal guardian_review sessions. Exclude those. The generated ThreadReadResponse schema identifies thread_spawn with parent_thread_id, depth and optional nickname, role and path. | Observe a real delegated helper and a fork, then compare their placement. |
| Can Office send messages? | Installed CLI exposes codex queue by thread ID. The optional resume can fail despite a successful queue exit. The desktop has its own send-message tool. App Server defines turn/steer. | Verify delivery to an active desktop thread separately from queue acceptance. The in-app tool does not establish external access. |
| Can Office answer approvals? | Generated ServerRequest schema includes command, file and permission requests. The [App Server protocol](https://learn.chatgpt.com/docs/app-server) provides resolution events. | Verify that a supported connection receives the actual request. Test denial and cancellation in an isolated session. A logged request alone cannot be answered. |
| Can Office stop and resume? | Installed schema exposes turn/interrupt and thread/resume. Resuming loads the thread. Continuing work requires a new turn. | Verify access to the original active turn before testing interrupt. Confirm the same desktop conversation continues without duplicate writers. |

Keep active controls disabled for existing desktop chats until a supported connection is demonstrated. A separate Office-managed App Server could test the protocol for its own threads, but would not establish control of desktop-owned turns.

## 6. Desktop access experiment

Compared this active desktop conversation with a second, temporary local App Server over stdio. Used initialize, thread/list, thread/read, thread/loaded/list and thread/turns/list only. Matched the latest turn against the local task_started ID. No resume, queue, subscription, approval or interrupt was sent.

| Observation | Consequence for Office |
|---|---|
| Desktop reported active. The second server found the same ID via list and read, returned notLoaded and had zero loaded threads before and after reading. | Discovery works without taking over a chat. The [loaded list](https://learn.chatgpt.com/docs/app-server) describes the queried server's memory. |
| Two successive history checks returned 16 then 17 items for the same active turn. Both labeled it interrupted. The preceding turn stayed completed at 21 items. | Polling can show new activity. Never use a separate server's interrupted status alone as evidence of cancellation. |
| Local events showed task_started and subsequent item_completed records during the live turn. | Match explicit task_complete or turn_aborted to the same turn ID. If evidence goes stale, show last observed activity and mark status uncertain. Exclude reasoning items from display. |

For the first milestone, use metadata for discovery and incremental local events for activity. Desktop control remains unproven. The next bounded test would be a user-authorized disposable desktop conversation with a unique queued message, checking actual receipt and exactly-once delivery independently of CLI success.

## 7. Active desktop queue test passed

With permission, created a disposable local desktop thread and confirmed its status was active. Sent one unique message with `codex queue --thread <UUID> --message <text>` without --resume. The original turn finished with READY. In the same desktop thread, a second turn began automatically and returned OFFICE-ACK-7439. Desktop history showed one matching user message and one matching final reply across two completed turns.

Use this for follow-ups after the current turn. Distinguish queue acceptance from observed delivery. One successful trial does not establish exactly-once guarantees, idle wake-up, mid-turn steering, interruption or approval access.

## 8. Idle desktop queue test passed

The desktop reported the same disposable thread idle after two completed turns. A single external codex queue message without --resume produced a third completed turn with one matching reply, OFFICE-IDLE-8152. The desktop was running and the chat was recently active. This does not establish delivery after unloading, archiving or closing the app.

For busy and recently idle chats, try ordinary queue delivery first. Record the queue ID, confirm receipt in thread history and avoid blindly retrying a slow response. Steering and interruption remain untested. The timed test was blocked before a new turn was started.

## 9. Live control test on a desktop-owned turn

The desktop confirmed a disposable turn was in progress during a 30-second wait. A separate stdio App Server did not list the target as loaded. With the exact desktop thread and active turn IDs, both turn/steer and turn/interrupt returned -32600 (thread not found). The same turn completed normally with WAIT-DONE-9251 after 34.4 seconds. Neither request affected the desktop.

This supersedes the pending control checks above for this transport. Offer queue delivery and hide steering and stop for desktop-owned turns until a connection to the owning runtime is verified. Do not resume a second writer to obtain control. Approval handling remains untested.

## 10. Direct desktop connection check

The running Linux desktop App Server had socket-backed standard input and output, with zero listening Unix, IPv4 TCP or IPv6 TCP sockets. The official codex app-server proxy failed because the default control socket was absent. The existing client connection does not expose a listener for a second client. No supported attach route was found for this running instance.

The [App Server transports](https://learn.chatgpt.com/docs/app-server) allow an explicitly configured listener at launch. Starting a new daemon would not transfer this desktop's existing turns. [Remote connections](https://learn.chatgpt.com/docs/remote-connections) document supported first-party clients, without an Agent Office attachment API for this Linux desktop.

For approvals, investigate the documented [PermissionRequest hook](https://learn.chatgpt.com/docs/hooks) independently. First confirm an event in a trusted disposable project, returning no decision and leaving the native prompt intact. No hooks were installed or tested during the connection check.

## 11. Recommended architecture after comparing all three paths

**Use two levels of control in the Codex Office.** Keep existing desktop chats visible and queue follow-ups. Give full controls only to sessions started on a private Office-managed Codex App Server. Keep the browser separate from that server so refreshing the page never ends the agent. The existing Claude Office can keep its own process and data.

### What the isolated tests established

The installed Codex binary ran with temporary HOME and CODEX_HOME, a private local socket and a local simulated Responses endpoint. These tests exercised the real server protocol without live model inference. They do not prove that the desktop can join the test server.

| Path | Evidence | Recommendation |
|---|---|---|
| [Desktop hooks](https://learn.chatgpt.com/docs/hooks) | The hooks/list API discovered SessionStart, PermissionRequest and Stop in temporary settings. All three were untrusted. No trust settings were changed. Actual desktop delivery remains untested. | Optional enrichment for existing chats. Review the exact definitions before activation. Test observation with no decision first. Keep the desktop prompt available when Office is offline. |
| [Shared server](https://learn.chatgpt.com/docs/app-server) | The first proxy handshake timed out. Direct Unix WebSocket connections worked. Two clients saw the same loaded thread. A second client reconnected, steered the live turn and interrupted it. The first received interrupted and then saw idle. A stale expected turn ID was rejected. | A private socket works for clients deliberately connected to this server. No supported Linux desktop setting was found to move existing desktop sessions onto it. The [CLI remote option](https://learn.chatgpt.com/docs/developer-commands?surface=cli) is not evidence of a desktop setting. |
| Office-managed runtime | A simulated command approval reached the initiating client on both stdio and Unix socket transports. Each decline was acknowledged by serverRequest/resolved and the turn completed. No grant was tested. | Use a single backend to handle approvals and route actions. Prefer a supervised private Unix socket when client reconnects matter. Stdio is simpler for one client but ties its lifetime to the process. |

### Reliability findings

- The second client could still steer and interrupt 0.5 seconds after the originating client disconnected. This does not establish long outage tolerance.
- A fresh server initially listed no loaded threads. It successfully resumed the saved thread by ID after interruption. Recovery of an in-flight task across a crash was not tested.
- Steering acceptance was verified at the protocol layer. The simulated model did not demonstrate a changed answer. No real desktop chat was steered or stopped.
- Treat these as version-specific results. The installed CLI is an alpha build. Recheck the protocol on upgrade.

### Practical rollout

1. Show a source badge and available actions on each chat. Desktop chats get history, recent activity and queued messages. Do not offer desktop stop, steer or approvals based on transcript access.
2. For new Office-owned chats, keep the listener inside a user-only directory. Have the backend verify the current thread, turn and request before each action. Keep the socket and raw RPC interface out of the browser.
3. Reconcile loaded state after reconnect. Never replay an approval or automatically start another turn after an uncertain response. Mark a closed connection as unknown until refreshed.
4. Before enabling interactive controls, test a real model turn, an expired request, a browser refresh while approval is pending and an unexpected server exit. Verify trusted desktop hooks separately if desktop approvals are required.

## 12. Permission requests and recovery

The existing Claude path in hooks/office_hook.py hold and server/asks.py keeps the browser prompt connected to a waiting hook. Reuse the full request preview, single-use decision and stale prompt removal. For Office-managed Codex chats, keep the pending JSON-RPC request in the backend and let the browser display it.

| Isolated test using the installed server and simulated model | Result |
|---|---|
| Command approval | A decline produced serverRequest/resolved followed by a declined command item. The turn completed normally. A completed turn does not imply command approval. |
| Lost client | An observer saw waitingOnApproval. After the initiating client disconnected, a new client resumed the same thread on the same live server. The server sent the pending command request again with the same request ID. Declining cleared the flag and the thread returned to idle. No server restart was tested with a pending request. |
| Explicit permission expansion | The default fixture lacked request_permissions. With request_permissions_tool enabled in the temporary config, returning empty permissions produced no file or network grant. This development feature was off by default. |
| File edit | Neither simulated model profile exposed apply_patch. No file approval was exercised. |
| Desktop-owned prompts | No trusted hook was installed. Whether this desktop routes approvals to Office remains unverified. |

### Decision handling

- Identify each prompt by runtime instance, thread, turn, item and JSON-RPC request ID. Reconcile pending prompts on reconnect. Never replay a saved decision or answer from a waiting flag alone.
- For commands, show the exact command, cwd, reason and any network destination. For edits require the complete proposed changes. For explicit permissions show the precise scope. Distinguish network requests from general command approval.
- Initially expose only one-time decisions supported by the request. For explicit permission requests return an empty grant for denial. Do not offer session or policy changes. Unrecognized or incomplete requests should remain with the native client where available.
- Treat serverRequest/resolved as closure. Read item/completed or the tool result for the outcome. Disable stale buttons across browser windows.
- Before shipping, verify real file edits, managed network prompts, expiration, duplicate clicks and server restarts. No positive grant was tested. See the [App Server approval protocol](https://learn.chatgpt.com/docs/app-server) and [desktop hook review](https://learn.chatgpt.com/docs/hooks).

## 13. Live desktop PermissionRequest hook verified

After user review, hooks/list reported the user-level Bash PermissionRequest hook trusted and enabled. The disposable thread's marker was absent before the test. The desktop then reported waitingOnApproval for the read-only daemon version retry, and office-user-permission-seen appeared while the prompt was still pending. The project-only marker remained absent.

This verifies real desktop event delivery before the user decides. The test hook returns no decision. Forwarding to Office, handling timeouts and returning decisions remain untested. The trusted marker hook is still installed at user scope and checks the test thread ID and working directory.

## 14. Live desktop hook denial verified

After user review, the modified user hook was trusted and enabled. A one-shot local flag selected denial for only the disposable thread, its cwd and the exact Bash command codex app-server daemon version. The initial sandbox attempt failed. The requested retry returned the hook's unique rejection message, Office test denial 8316. Do not retry. The flag was consumed and the chat returned to idle without further attempts.

This verifies the desktop accepts a decision from a trusted PermissionRequest hook. The decision was preselected locally. No Office browser round trip or positive grant was tested. The test hook remains installed but returns no decision without its matching flag.

## 15. Live desktop one-time approval verified

The enabled user hook matched the reviewed definition and reported trusted. The disposable chat ran the absolute Codex daemon version query. The first attempt was blocked by the sandbox. The one-shot hook consumed its 90-second flag and the approved retry reached the missing daemon socket (OS error 2). Approval succeeded even though the query exited unsuccessfully. No daemon was started. The test hook remains installed without an active flag.

Both allow and deny have now been exercised on desktop Bash permission requests. Neither test included a live Office browser decision. The next integration check is to bind a browser response to a single pending request and preserve native handling on timeout or disconnection.

## 16. Desktop steering and interruption comparison

All live tests used the same disposable desktop chat. A matching turn ID and changed output show steering. An interrupted terminal state is required for a cancellation claim. The earlier independent server test still applies to external clients.

| Route | Live observation | Office use |
|---|---|---|
| Native desktop send_message_to_thread | An active 22-second clock wait ended with the new answer NATIVE-462 in the original turn after 9.46 seconds total. | Same-turn steering works through the in-app tool. No public external entry point to that tool was established. |
| Native message asking to stop | The reply changed to STOP-722 within the same turn. The running shell sleep completed in 19.95 seconds out of 20. The turn completed normally after 25.15 seconds. | A request to stop can influence subsequent work. It cannot guarantee termination of work already running. |
| CLI queue | BASE-811 completed, then CLI-812 arrived under a different turn ID. | Reliable follow-up channel in these tests. |
| CLI queue with --resume | Warned that no daemon was available. BASE-821 finished before RESUME-822 in a new turn. | No steering advantage. Do not retry solely because of the warning. |
| PreToolUse denial | The command never appeared as executed and the model returned the unique PRE-417 denial marker. | Block one matching tool call. The turn can continue. |
| PreToolUse context | The command ran and the answer changed to CONTEXT-419. | Best tested hook for guidance at the next supported tool call. No deadline or guarantee the model follows it. |
| PostToolUse with continue false | The command completed and the model still returned BASELINE. Hook execution was not independently logged. | No reliable stop demonstrated. |
| UserPromptSubmit | The queue prompt received PROMPT-423 from added context. A separately blocked prompt finished in 72 ms with no visible items or reply. | Intercept a new submission. No cancellation of existing work. |
| Stop | END-426 was followed by a hookPrompt and END-427 in the same desktop turn. | Continue at the end of a response. Guard against continuation loops. |
| Interrupt notification | The desktop reported active turns, but the user saw no Stop button during the timer test. A native message released the second timer early with normal completion. A queued shell sleep ran the full 60 seconds. No interrupted state or marker was observed. | Unverified. The [Interrupt hook](https://learn.chatgpt.com/docs/hooks) observes an interruption initiated elsewhere. It cannot initiate one. |

**Recommendation.** For desktop chats use the CLI queue for ordinary messages. Offer guidance at the next supported tool call through a trusted hook with explicit expiry and acknowledgement. Use the native message tool only in contexts where it is available. No standalone Office interface to it was verified. Keep immediate Stop and Steer limited to an Office-owned server with the exact current turn ID. Never show a turn as stopped on the basis of a sent message. The [App Server protocol](https://learn.chatgpt.com/docs/app-server) provides the terminal turn status for verification.
