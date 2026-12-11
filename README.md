<div align="center">
  <img src="docs/logo.svg" alt="WebRT" width="320">

  # Voice chat without the ceremony

  Talk directly through your browsers. Pick a name, see who's online, and start a private audio call.

  [![CI](https://github.com/udaypb/WebRTC-Powered-Voice-chat/actions/workflows/ci.yml/badge.svg)](https://github.com/udaypb/WebRTC-Powered-Voice-chat/actions/workflows/ci.yml)
  ![Node.js 16.13+](https://img.shields.io/badge/Node.js-16.13%2B-43853d)
  ![License: ISC](https://img.shields.io/badge/license-ISC-75e6ca)
  ![WebRTC](https://img.shields.io/badge/audio-WebRTC-86b9ff)
</div>

---

## Try it in one command

You need **Node.js 16.13+ and npm**. Clone the repository, then run:

```bash
npm run launch
```

Open **[http://localhost:3000](http://localhost:3000)** in two browser tabs. Join each tab with a different name, click **Call** from one, and **Accept** in the other. Allow microphone access when your browser asks.

`npm run launch` installs the locked production dependencies and starts the server. Set a different port with `PORT=4000 npm run launch` on macOS/Linux or `$env:PORT=4000; npm run launch` in PowerShell. After the first install, `npm start` starts the server directly.

## What you get

| | |
| --- | --- |
| **Live lobby** | See connected people and call them with one click. |
| **Private audio** | WebRTC carries the media between browsers; the server relays signaling only. |
| **Call controls** | Accept, decline, mute, unmute, and hang up. |
| **No account** | Join with a display name. Nothing is stored in a database. |
| **Small stack** | Express serves the app; Socket.IO handles presence and signaling. |

## How it works

```mermaid
sequenceDiagram
  participant A as Caller
  participant S as WebRT server
  participant B as Recipient
  A->>S: Join lobby + offer
  S->>B: Incoming call + offer
  B->>S: Accept + answer
  S->>A: Answer
  A-->>B: WebRTC audio
  B-->>A: WebRTC audio
```

The server keeps the online list and relays offers, answers, and ICE candidates. It removes disconnected users and ends their active calls. Audio is not recorded or stored by this app.

## Development

```bash
npm ci
npm test
npm start
```

The test covers page delivery, joining, call signaling, busy calls, and disconnect cleanup. Set `PORT` to change the listening port.

## Deploying

Run the Node server behind **HTTPS** for public access. Browsers require a secure context for microphone access, although `localhost` is allowed during local development. The included public STUN server helps peers discover routes, but restrictive networks can require a **TURN relay**. This starter does not include TURN credentials or a managed TURN service, so calls across some networks may fail. A public deployment should also add authentication and abuse controls before inviting untrusted users.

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
