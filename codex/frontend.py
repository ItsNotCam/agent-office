"""Adapt a private copy of the Office assets. Fail on an incompatible upstream UI."""

from pathlib import Path


def render(web):
    def edit(name, *pairs):
        page = web / name
        text = page.read_text()
        for old, new in pairs:
            if old not in text:
                raise ValueError(f"{name} changed. Review the Codex interface before deploying.")
            text = text.replace(old, new)
        page.write_text(text)

    edit(
        "index.html",
        ("Agent Office", "Codex Office"),
        (
            '<span id="count">',
            '<button id="codex-lock" title="Unlock controls for this tab">Unlock</button><span id="count">',
        ),
        (
            "Open a chat in a covered folder and it appears here automatically.",
            "Start a conversation in Codex to see it here.",
        ),
        ("</head>", '<link rel="stylesheet" href="/codex.css"></head>'),
    )
    (web / "codex.css").write_text("""
    #ask, #sum, #asked, .ctl-stop, [data-dismiss], [data-archive] {
      display: none !important;
    }
    """)
    edit("app.js", ("Agent Office", "Codex Office"), ("Claude app", "Codex"))
    edit(
        "pane.js",
        (
            "const stopping = ['working', 'thinking', 'waiting'].includes(a.state)",
            "const stopping = a.way === 'managed' && !!a.turn",
        ),
        (
            "{step: 'Arrives at its next step'",
            "{queue: 'Queued in Codex after the current turn', step: 'Arrives at its next step'",
        ),
        ("The Claude app", "Codex"),
    )
    header = ("'X-Office': '1'", "'X-Office': '1', 'X-Codex-Key': officeKey()")
    edit(
        "controls.js",
        header,
        (
            "To bring it back, send /office join in that chat.",
            "To restore hidden chats, run ~/.local/share/codex-office/office restore.",
        ),
        (
            "To message this chat from here, send it one message in the Claude app first.",
            "Send messages through the lead Codex chat.",
        ),
        (
            "const when = ['idle', 'dormant', 'failed'].includes(a.state)",
            "const when = a.way === 'queue' ? 'Sent through the Codex queue' : ['idle', 'dormant', 'failed'].includes(a.state)",
        ),
        (
            "To bring it back, send /office cover this repo in any chat there.",
            "To restore hidden chats, run ~/.local/share/codex-office/office restore.",
        ),
    )
    edit("talk.js", header)
    for name in ("talk.js", "controls.js"):
        with (web / name).open("a") as f:
            f.write("""
function officeKey() {
  let key = sessionStorage.getItem('codexKey');
  if (!key) {
    key = prompt('Unlock Codex Office controls. Run ~/.local/share/codex-office/office key in your terminal and paste the key here.')?.trim();
    if (key) sessionStorage.setItem('codexKey', key);
  }
  return key || '';
}
""")
        edit(
            name,
            (
                "if (r.ok) return got;",
                "if (r.status === 403) sessionStorage.removeItem('codexKey'); if (r.ok) return got;",
            )
            if name == "talk.js"
            else ("if (r.ok)", "if (r.status === 403) sessionStorage.removeItem('codexKey'); if (r.ok)"),
        )

    edit(
        "pane.js",
        (
            "{queue: 'Queued",
            "{managed: a.turn ? 'Steer this turn' : 'Office-managed Codex chat', queue: 'Queued",
        ),
    )
    edit(
        "talk.js",
        (
            "post('/api/note', {id, text, pictures})",
            "post('/api/note', {id, text, pictures, turn: who(id)?.a.turn})",
        ),
        (
            "stop = async id => (await post('/api/stop', {id}))",
            "stop = async (id, turn) => (await post('/api/interrupt', {id, turn}))",
        ),
    )
    edit("menu.js", ("await stop(a.id)", "await stop(a.id, a.turn)"))
    edit(
        "controls.js",
        ("post('/api/note', {id, text}, id)", "post('/api/note', {id, text, turn: find(id)?.a.turn}, id)"),
        (
            "const when = a.way === 'queue'",
            "const when = a.way === 'managed' ? 'Office-managed Codex chat' : a.way === 'queue'",
        ),
    )
    app = (web / "app.js").read_text()
    launcher = app[app.index("$('new').onclick") : app.index("addEventListener('click', async e =>")]
    edit(
        "app.js",
        ("import * as board", "import {createChat} from './codex.js';\nimport * as board"),
        (launcher, "$('new').onclick = () => createChat($('new'),live);\n"),
        ("in the Codex", "with Codex Office"),
    )
    with (web / "codex.css").open("a") as f:
        f.write(
            ".ctl-ask textarea {box-sizing:border-box;width:100%;font:inherit;padding:.65rem}.ctl-ask .location {overflow-wrap:anywhere;font-weight:bold}"
        )
    (web / "codex.js").write_text((Path(__file__).with_name("create.js")).read_text())
