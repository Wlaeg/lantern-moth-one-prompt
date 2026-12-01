# Lantern Moth

[![make.fun · post-x-the-agent-builds-a-game-from-20261201-0800](https://make.fun/badge/post-x-the-agent-builds-a-game-from-20261201-0800.svg)](https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261201-0800?utm_source=github&utm_medium=readme&utm_campaign=post-x-the-agent-builds-a-game-from-20261201-0800)
[![rank](https://make.fun/badge/post-x-the-agent-builds-a-game-from-20261201-0800/Wlaeg/lantern-moth-one-prompt/rank.svg)](https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261201-0800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=post-x-the-agent-builds-a-game-from-20261201-0800)
[![reward](https://make.fun/badge/post-x-the-agent-builds-a-game-from-20261201-0800/Wlaeg/lantern-moth-one-prompt/reward.svg)](https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261201-0800?utm_source=github&utm_medium=readme&utm_campaign=post-x-the-agent-builds-a-game-from-20261201-0800)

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

`POST.json` holds the address of the published X post: https://x.com/Wlaeg_/status/2127688347615367563
