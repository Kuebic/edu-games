---
status: accepted
---

# Keep the files offline, decode only the Round, and say names on the device

The service worker still precaches every Game's compressed clips (ADR 0002). The Sound (ADR 0011) no longer decodes them all on the first touch: Go Together alone used to decode 121 clips to say two group names. A Game can make as many `clip(url)` handles as it likes. Once the shell has unlocked audio, call `clip.preload()` for this Round's prompts while it opens. A play that isn't ready waits for its clip, sharing one load per URL. Stop, mute or a failed load must never leave a Game waiting or a stale word about to play. Call `ready()` for an immediate choice between a clip and a visual or spoken alternative. The Sound keeps the 32 most recently used decoded buffers per page, enough even for My Letter's alphabet and song. A playing source keeps its own buffer until it ends.

The Voice (ADR 0010) prefers any on-device English voice over a remote one. A preferred name alone doesn't mean a voice works offline. My Letter asks for the next letter without the child's name or family word unless the browser explicitly identifies the selected voice as local. Pass only the generic prompt as the first argument to `say`; the optional `{ localText }` is for the personalized version. This also covers the first ask before the browser has supplied its list of voices.
