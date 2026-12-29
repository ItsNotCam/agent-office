// A chat and the chats started from it are a family, and share one building. Here: who belongs together.
import {nest} from './common.js';

// The chats as families: [[chat, how deep]...] each, the chat that started it all first.
export function families(chats) {
  const out = [];
  for (const [c, deep] of nest(chats)) deep ? out.at(-1).push([c, deep]) : out.push([[c, 0]]);
  return out;
}
