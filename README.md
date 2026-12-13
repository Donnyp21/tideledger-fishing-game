# TIDELEDGER

[![make.fun bounty](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/c/best-fishing-game-20261213-1200) [![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Donnyp21/tideledger-fishing-game/rank.svg)](https://make.fun/c/best-fishing-game-20261213-1200) [![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Donnyp21/tideledger-fishing-game/reward.svg)](https://make.fun/c/best-fishing-game-20261213-1200)

Entry for the make.fun bounty [Make the best fishing game](https://make.fun/c/best-fishing-game-20261213-1200).

**Release today. Reap tomorrow.**

A fishing game about a living ledger. Every fish you **release** raises
tomorrow's tide and fattens the shoals; every fish you **keep** pays coins
today but thins them. Balance the books across a 12-day season.

## How to play

- **Hold** Space or the mouse to charge your cast, release to throw.
  Arrow keys change spot, `W`/`S` choose depth (shallows / mid-water / deep),
  `↑`/`↓` or mouse height sets the aim.
- Press Space the instant the **!** bite flashes — a perfect hook tempts
  rarer, fatter fish.
- **Hold** to reel, **let go** when the fish surges. Maxed tension snaps the
  line; too much line given lets it escape.
- On the catch card: `K` keeps the fish for coins, `R` releases it for tide.
- `B` opens the tackle shop, `A` the fish almanac, `N` ends the day,
  `P` pauses, `M` mutes.

## What's in the estuary

- **48 species** across 5 rarities, including 4 legendaries (the Mother of
  Tides, the Ninth Bell Eel, the Glass Leviathan, the Kingfisher's Ghost)
- **12 fishing spots** unlocked across the season, each with its own backdrop,
  depth profile and shoal health that your choices raise or ruin
- **96 tackle upgrades** — 24 rods, 20 reels, 20 lines, 20 lures, 12 boats —
  every tier with a real stat effect
- **144 market orders** from innkeepers, smokeries and koi collectors
- A **12-day tide ledger**: end-of-day reckoning, waterline that visibly moves
  with the tide, weather and time-of-day palettes, procedural WebAudio
  (cast whoosh, bite bell, reel clicks, rarity jingles, ambient water)
- Season grade at the close of day 12; progress saves to localStorage

## Run it

Static files, no build step, no network:

```sh
node serve.ts        # then open http://localhost:8080
```

or open `game/index.html` in any desktop browser. Screenshot scenes are
built in: `?shot=cover|title|shop|legendary`.
