<div align="center">
  <img src="docs/logo.svg" alt="WebRT" width="320">

  # Voice chat without the ceremony

  Talk directly through your browsers. Pick a name, see who's online, and start a one-to-one audio call.

  [![CI](https://github.com/udaypb/WebRTC-Powered-Voice-chat/actions/workflows/ci.yml/badge.svg)](https://github.com/udaypb/WebRTC-Powered-Voice-chat/actions/workflows/ci.yml)
  ![Node.js 22+](https://img.shields.io/badge/Node.js-22%2B-43853d)
  ![License: ISC](https://img.shields.io/badge/license-ISC-75e6ca)
  ![WebRTC](https://img.shields.io/badge/audio-WebRTC-86b9ff)
</div>

---

## Try it in one command

You need **Git, Node.js 22+, and npm**. From a terminal, copy and paste this single line (Bash, zsh, or PowerShell 7+):

```bash
git clone https://github.com/udaypb/WebRTC-Powered-Voice-chat.git && cd WebRTC-Powered-Voice-chat && npm run launch
```

Already cloned it? Run `npm run launch` from the project folder.

Open **[http://localhost:3000](http://localhost:3000)** in two browser tabs. Join each tab with a different name, click **Call** from one, and **Accept** in the other. Allow microphone access when your browser asks.

**MVP scope:** this quickstart demonstrates a one-to-one call on one computer. The repository does not provide a hosted service or a downloadable desktop app. For people on different computers to share a lobby, run one reachable WebRT server behind HTTPS; both people must open that same server URL. Public deployment needs authentication and abuse protection before inviting untrusted users. Group calls are not implemented.

`npm run launch` installs the locked production dependencies and starts the server. Set a different port with `PORT=4000 npm run launch` on macOS/Linux or `$env:PORT=4000; npm run launch` in PowerShell. After the first install, `npm start` starts the server directly.

## What you get

| | |
| --- | --- |
| **Live lobby** | See connected people and call them with one click. |
| **Browser-to-browser audio** | WebRTC carries media directly when a peer connection succeeds; the server relays signaling only. |
| **Call controls** | Accept, decline, mute, unmute, and hang up. |
| **No account** | Join with a display name. Nothing is stored in a database. |
| **Small stack** | Express serves the app; Socket.IO handles presence and signaling. |

## Direct peer mode: the clever part

WebRT separates **setting up a call** from **carrying the conversation**. The Node server is the meeting point: it shows who's online and passes the small messages browsers need to negotiate a connection. Once a direct path is available, WebRTC sends the audio between the two browsers. The Node server does not carry that audio.

```mermaid
flowchart LR
  A[Caller browser] <-->|Offers, answers, ICE candidates| S[WebRT server<br/>Socket.IO signaling]
  S <-->|Offers, answers, ICE candidates| B[Recipient browser]
  A -.->|Find a network path| T[Public STUN server]
  B -.->|Find a network path| T
  A <==>|WebRTC audio when directly reachable| B
```

1. Both browsers join the lobby. The server keeps the online list.
2. The caller sends an **offer** through the server; the recipient accepts and sends an **answer** back. The server also relays **ICE candidates**, which describe possible network paths.
3. A public **STUN server** helps the browsers discover reachable addresses. If they can connect directly, WebRTC carries the microphone audio between them. Hanging up or disconnecting clears the call and updates the lobby.

This is useful for a small, self-hosted, one-to-one app: the server coordinates calls without handling every second of audio. It does **not** guarantee lower latency or better quality than a mature calling service. Some networks block direct connections; production services usually add a **TURN relay** as a fallback. WebRT has no TURN relay today, so those calls can fail. The app does not record or store audio.

## Development

```bash
npm ci
npm test
npm start
```

The automated test covers page delivery, joining, call signaling, busy calls, and disconnect cleanup. It does not simulate microphone capture or verify audible audio. Set `PORT` to change the listening port.

## Deploying

Run one shared Node server behind **HTTPS** for public access, then give both callers its URL. Browsers require a secure context for microphone access, although `localhost` is allowed during local development. The included public STUN server helps peers discover routes, but restrictive networks can require a **TURN relay**. This MVP does not include TURN credentials or a managed TURN service, so calls across some networks may fail. The server currently has no authentication or rate limits; do not expose it to untrusted users as-is.

## Project layout

```text
public/             Browser UI, styles, and WebRTC call flow
server.js           Express and Socket.IO signaling server
test/               Signaling integration test
run.sh              Optional shell launcher
```

## Contributing

Issues and pull requests are welcome. Run `npm test` before submitting a change. For call bugs, include your browser, operating system, and whether both callers were on the same network.

## License

[ISC](LICENSE) © Udaypb
