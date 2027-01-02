# Agent Office

A local web page that shows your Claude Code agents at work in a pixel art city. Every chat has a room in one of the buildings, and every agent in it, subagents included, has a desk.

![A tour of the office: the map, into a city, into a chat's room, and the chat opening in a window](docs/tour.gif)

| The map: a city for every repo | A city: a building for every chat |
|---|---|
| ![A pixel art map of four cities joined by a railway, each with a sign for its repo](docs/office.jpg) | ![A city block with a building for each chat, the ones that need you marked in red](docs/city.jpg) |
| **Answer it from the office** | **Or read every chat in one place** |
| ![A room with agents at their desks beside a chat window asking to allow a command](docs/chat-window.jpg) | ![The Chat view, with chats listed by repo, a conversation, and its steps and changed files](docs/chat-view.jpg) |

*Made-up agents, for show.*

- **See what everyone is doing.** Current step, progress, what happened so far, files changed and the final report. It comes from the logs Claude Code already writes, so nobody has to keep it up to date.
- **A city that grows with you.** A chat gets a building, and the chats started from it share that building. The city gets bigger as you open chats and smaller as you close them. Between the buildings are parks, lakes and parking lots, with a little traffic and a metro for company.
- **A city for every repo.** The office opens as a map: each repo is a city, as big as it has chats, and a railway joins them all, over a meadow or from island to island. Click a city to see its chats, or turn off **Group by repo** for one city with every chat.
- **Rooms that differ.** Each chat gets one of thirteen rooms and keeps it: offices of several shapes, a starship bridge, a wizard's study, a barn and more. An agent on its own gets a private office in the same style, and once it has subagents, that becomes a glass corner office in the team's room.
- **See who needs you.** Every label starts with a picture of how that chat is doing. On a bright tile, it's waiting for you: a raised hand for a permission, a question mark, an arrow when it's your turn, a warning sign when something failed. A click on the picture opens that chat, and **need you** at the top goes through everyone who's waiting. On a dark one it isn't: a turning gear while it works, an hourglass while it waits for something else, Zz when it's asleep. A building shows the picture of whoever in it needs you first. Permission prompts and questions can also send a desktop notification.
- **Read and answer your chats.** Open any agent's conversation in a window over the office, with code, changes and pictures. Write to it, allow or deny what it asks for, and answer its questions. It uses the chats you already have in Claude Code.
- **Start a chat.** **New chat** opens one in the Claude app, ready for your first message.
- **Step in.** Stop an agent, or dismiss a subagent that failed. **Leave**, next to **Back to city**, takes a chat out of the office, or a whole repo when you group by repo. Works from your phone too, over Tailscale.
- **See what's running.** The server rack in each room lists that chat's background tasks and processes. The data center in the city shows how busy your computer is, and everything running across all chats.
- **Ask for a progress report.** One button in a room asks its main chat, which checks with its subagents and the chats started from it, and shows the answer with the time. It uses `claude -p` and a little of your Claude usage.
- **Catch up on a chat.** **Summary**, next to it, asks the chat for its goal, what was completed, where it stopped and what to do next. It wakes the chat for one turn, which uses some of your Claude usage: more for a long chat.
- **Three views.** The Office is the city above and the rooms inside it. The Board is a plain list, better for reading and for phones. Chat lists every conversation by repo and building.

It runs on your own computer and uses only Python's standard library: no packages, no build step, no account.

## Set it up

You need Linux with systemd, Python 3.11 or newer, git and Claude Code. macOS and Windows aren't supported.

**With Claude Code.** Give it this repo's link and say "set it up". It should follow [SETUP.md](SETUP.md).

**By hand:**

```bash
git clone https://github.com/ItsNotCam/agent-office.git ~/src/agent-office
```

```bash
~/src/agent-office/bin/office setup
```

Then open http://127.0.0.1:8770. The office shows only chats opened in folders you choose, so add yours:

```bash
~/src/agent-office/bin/office cover ~/src/my-project
```

**If you'll paste pictures into chats:** Claude asks before it opens each one. To stop that, add this to `~/.claude/settings.json`. If the file already has `permissions`, add the rule to its `allow` list instead.

```json
"permissions": { "allow": ["Read(~/.local/share/agent-office/pasted/**)"] }
```

It lets Claude read the folder that pasted pictures go in, in every project, and nothing else.

[SETUP.md](SETUP.md) has the rest: live updates and controls for your own projects, phone access, and what to do when something is wrong.

## Everyday use

In the Office, scroll or pinch to zoom in, and drag to move around. Double-click empty ground or press 0 to fit it to the window again. **Show list** slides out a sidebar with everyone in it.

Ctrl+F or / searches chats, names, repos, branches and tasks. Enter adds that chat to what's on screen, in a window beside any others. Shift+Enter goes to its room and opens its details and chat. Each result has a button for both.

Point at a building to see how its chat is doing. Click it to go in, and an agent or the server rack to see its details. With only one agent in the building, their details open as you go in. **Back to city**, the room's door or Escape takes you out again. The menu at the bottom right changes how agents look: people, animal coworkers, robots or stickers.

The office opens on a map with a city for every repo. **Group by repo**, at the bottom right, turns that off and on, and your browser remembers it. A city's sign has the repo's name, in the colour of whoever needs you first, and its own small data center counts what its chats are running. Click a city to go in, and **Back to map** or Escape to come out. The arrow beside a city's sign takes the repo out of the office, after asking. `office cover` brings it back. Cities keep their place as chats open and close. A chat is in the city of the repo it was opened in. One that was opened outside a repo is in the city of the first one it works in, until it moves to a repo's folder. Before either, it's in **Elsewhere**.

Click a train on the map to ride in its cab, past the cities, over the bridges and through the tunnels, in the same light and weather as the map. Drag to look around, or hold the left or right arrow key, and double-click to face forward again. **Outside view**, or the V key, shows the train from behind instead, and dragging then goes around it. The minimap in the corner shows where you are, and **Back to map** or Escape gets you off. It needs a browser with WebGL 2.

**Plane ride**, or a click on the plane itself, on the map or as it passes over a city you're in, flies you through all the cities in one calm round trip: low over the houses, past the towers, and on over the land to the next one. You see the plane from behind, and **Cockpit view**, or the V key, puts you in the pilot's seat. Looking around and getting off work as they do on a train.

The gear at the top right opens the settings, in two parts that open with a click.

Under **World**, **Biome** is the land the cities stand on. **Meadow** is what it starts with: woods, rivers and mountains. **Archipelago** puts every city on an island of its own, with bridges for the railway, ferries between the piers, sailing boats, a lighthouse and a volcano. **Neo Archipelago** is the same sea built anew, and each city there is one of five kinds of town: a harbour with a tall ship, a hotel over a lagoon, a temple, a pirates' fort or a white town on a hill. An old teak tram runs from one to the next on trestles, past limestone needles, a lighthouse and a volcano, with ferries, sailing boats, whales and dolphins in the sea between them. **The Upwell** is a cavern of the dwarves with a lake in it where things fall up: brass domes and forges on islands that the water mirrors, now and then a city that hangs from the ceiling on chains, cable cars from one to the next, rain that rises, and once in a while the whole lake with it. Cities keep their places on each of them, and your browser remembers which one you picked. Changing it takes you off a train.

**Train type** is what runs on the map and in the cities: **Default** trains on a track, or **Futuristic** ones that hang from a beam overhead and have a glass nose to ride in.

Under **Video**, **World FPS** limits how often the map and the rooms are drawn, and **Train FPS** the view from a train or the plane: 30, which is what they start at, 60 or uncapped. Lower is easier on the fans and battery, and nothing moves any slower. Both slow down while another window has the focus. **Train resolution** is how fine the view from a train is, from Low to Full, which has a dot for each of the page's own and is hard on the graphics card. It starts at Normal. **Frame times** shows how long each picture takes on the processor and the graphics card, both together, and how many there are a second. The map and the rooms can't tell what the card takes, so only the view from a train has that. **Debug view** shows the view from a train by how often each spot is painted, from dark blue for once to white for eight times or more, or by how far away it is, from white to black.

The map and its cities have weather, for show, from fog to a meteor storm. It changes by itself every 4 to 6 minutes, or pick one kind from the menu at the bottom left. **Real time** there follows the weather now in the main city of your time zone, from [Open-Meteo](https://open-meteo.com/), looking again every 10 minutes. The button beside it turns weather off. Clouds part where you point, and snow lies until it melts. On the map it's also day or night, by your own clock: sunrise and sunset are worked out for the main city of your time zone. The menu beside the clock holds it at one time of day.

The Claude app stops the program of a chat that hasn't been used for a while. Its building then stays, dark, for a day after the chat's last activity. A new message in the chat wakes it, and **Leave** takes it out sooner. A chat you archive or delete in the app goes at once, and comes back if you unarchive it. A chat you closed in a terminal stays that long too.

A chat and the chats started from it, its forks included, or nested under it with `office nest`, share one building that spans several blocks. Inside is one floor plan: each chat's room branches off the room of the chat that started it, down a corridor to its door. Drag to move around, scroll or pinch to zoom, and click a room or its sign to go to it.

The speech bubble on a label opens that agent's chat in a window. A click on another one replaces it, and **+** opens it beside the first. Drag a window by its top, or expand it to fill the page. Minimize it to put it in a list above the zoom buttons, with its stage picture, and click it there to bring it back. Drag the right edge of that list to widen it. Right-click a person for the chat, the sidebar or the Claude app. A subagent goes by a word or two on what it's doing; point at it to see its name.

What you write reaches a working agent at its next step, and wakes a chat that has finished its turn. Writing to a chat whose program the Claude app has stopped starts it again with `claude --bg --resume`: it then runs in Claude Code's background service, outside the app, with your own settings' permission mode. If it doesn't start within 45 seconds, say because Claude Code asks something first, the message stays in the box and you open the chat in the app. Permissions and questions show in the app and on the page at once, and the first answer counts. The page only ever allows something once. Plans are approved in the app.

The Claude app can't open a chat that runs outside it, and says it's running in the background. Once such a chat has answered and been idle for 30 seconds, the office stops it there, so you can open it in the app again. It stays where it was on the page, with "Your turn" or its question, and your next message from the page starts it again. The office leaves it running while it has a subagent, a background task or a scheduled job going, needs an answer from you, has said what it's waiting for, or is open in a terminal, and it never stops a chat you started in the background yourself.

Paste or drop up to five pictures into a message. The office keeps them in its own folder for 30 days and tells the chat where they are, so it asks you once for each, unless you add the rule in [Set it up](#set-it-up). A link to a file opens it in VS Code.

A chat whose last reply ends on a question needs you until you answer it, with the question above the message box. In the Claude app, the replies it offers are there too, and a click sends one straight away.

**New chat**, at the top of the Office, is there on the computer the office runs on. In a repo's city it opens a chat in that repo. On the map it opens one in no repo, in the office's own `~/.local/share/agent-office/elsewhere` folder, so it waits in **Elsewhere** until it works in a repo. Either way the Claude app opens a new session in that folder, which may ask you to trust it, and nothing is sent until you do. The chat shows up once you send your first message. The button covers its folder first, so other chats in that repo show too if only some of them did before.

**Archive**, on a building's sign when you point at it, in a chat's window and in the Chat view, archives the chat in the Claude app. Only the app can do that, so the office asks the chat to archive itself. That takes a turn of your Claude usage, and Claude may ask you to allow it. It's there for chats of the app that are running. **Leave** only takes a chat out of the office.

**Claude app**, next to a chat's name, takes you to it in the Claude app. It's there on the computer the office runs on, for chats that app has.

In any chat, in any folder, `/office` opens the office, `/office cover this repo` adds a project and `/office leave` takes the chat out.

| Command | What it does |
|---|---|
| `office up`, `office down` | Open it, and keep it open after a restart. Or close it |
| `office status` | Whether it's open, which folders it covers, and what was taken out |
| `office cover PATH`, `office uncover PATH` | Show a folder's chats, or stop showing them. `cover` also brings back a repo that was taken out |
| `office leave`, `office join` | Take one chat out, or put it back. `join` also opens the office if it's closed |
| `office wait TEXT` | Show what a chat is waiting for |
| `office dormant` | Grey out a chat's building until its next turn. This happens by itself after 5 minutes without use |
| `office nest CHILD PARENT` | Put one chat in another's building, by their IDs from `office chats`. `office nest --clear CHILD` undoes it |
| `office notify on`, `office notify off` | Desktop notifications |
| `office pair`, `office devices`, `office unpair N` | Browsers that may control agents |
| `office update` | Run the tests, then install this folder's version, showing each step and how long it took |

`office` is short for `bin/office` in this folder. `bin/office` by itself lists everything.

## Privacy

- The page answers on this computer only. If you use Tailscale, it also answers on your Tailscale address, but only to browsers you've paired. It's never open to your local network.
- What your agents did is read from `~/.claude` and stays on this computer. The page loads nothing from other sites. With **Real time** weather picked, the office asks Open-Meteo for the weather at your time zone's main city, and sends it nothing else but that city's position.
- Anyone using a browser on this computer can read the chats the office covers, write to them, and answer their permissions. So can a paired browser elsewhere: pair only your own devices.
- Commands that an agent runs are refused when they try to answer a permission, write to a chat or stop one. That stops mistakes, not a program that hides where it came from, and not an agent you let use your browser.

## How it's put together

| Folder | What's in it |
|---|---|
| `bin/office` | The command |
| `server/` | The server. Reads Claude Code's logs and streams changes to the page |
| `web/` | The page: plain JavaScript modules. `biomes/` has a folder for each kind of land, with its own plane, see [docs/BIOMES.md](docs/BIOMES.md) |
| `wasm/` | The slowest parts of drawing the map, in C. `python3 wasm/build.py` makes `web/land.wasm` out of it. Only changing it needs clang |
| `hooks/` | One hook script, for instant updates, messages, permissions, stop, and reminding agents to tick off their steps |
| `mcp/` | Two tools for agents: report steps, and look someone up by name |
| `.claude/skills/office/` | The `/office` skill. Setup adds it to your user, so it works everywhere |
| `cast/` | How the sticker characters were made |
| `pixel/` | The drawings and the lettering, made by `python3 pixel/build.py`. Only changing them needs Pillow and NumPy |
| `tests/` | `python3 -B tests/run.py` runs them all, several at a time (`-j 1` for one by one). `office update` runs the same. A second run waits for the first, also from another worktree. `python3 tests/demo.py` opens an office of made-up chats to try things in |

The running office is a copy in `~/.local/share/agent-office/app`, so editing this folder can't break it. `office update` installs your changes.
