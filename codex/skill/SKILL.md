---
name: codex-office
description: Show Codex Office, check its local service or explain Codex desktop and Office-managed chat controls.
---

Use the local Codex Office URL http://127.0.0.1:8771. Use ~/.local/share/codex-office/office status to check the service. Start or stop it only if the user requests that action. Stopping interrupts Office-managed work.

Use codex_office's office_steps for explicit progress on multi-step work and office_who for names when available. Do not run Claude Office commands, display the user's private control key, or submit browser controls for the user.

Desktop messages go to the Codex queue. Only Office-managed chats support direct steering and interruption. An approval remains the user's decision. If the browser has no prompt, check Codex itself.
