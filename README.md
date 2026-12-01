# Lantern Moth

A tiny browser arcade game built by an AI coding agent from one prompt, filmed and packaged for the make.fun video-on-X bounty:

- **Bounty**: https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261201-0800
- **Referral code**: `19r9v80b` (https://make.fun/r/19r9v80b)

## About the game

Guide a glowing lantern with your mouse, touch, or Arrow / WASD keys while a neon moth follows your light through the twilight woods:

- Catch glowing pollen orbs to score points and build up rapid combo multipliers (`x2`, `x3`, ...).
- Watch for crimson edge warnings and dodge swooping bats — you have **3 lives** and **60 seconds**.
- Built with pure HTML5 Canvas 2D and Web Audio API synth sound effects, with **zero external files, zero network requests, and zero dependencies**.

## Play locally

Open `game/index.html` directly in any modern browser, or serve the `game/` directory with any static HTTP server.

## Run the bounty entrypoint locally

Requires Node.js 22.18 or later:

```sh
mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `POST.json` from the repository root into `out/POST.json` and exits silently on success.

## Post address (`POST.json`)

`POST.json` currently holds the placeholder address `{"url": "https://x.com/Wlaeg_/status/0"}` until the video post is published on X, after which it is updated with the live post URL before submitting to make.fun.
