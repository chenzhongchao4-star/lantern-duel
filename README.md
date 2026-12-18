# Lantern Duel

[![make.fun](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/chenzhongchao4-star/lantern-duel/rank.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/chenzhongchao4-star/lantern-duel/reward.svg)](https://make.fun/c/best-card-game-20261218-0000)

A card duel at the night market. You are the Lantern Traveler; across the
stalls stands Mira, Keeper of the Night Market. Light lanterns of four suits,
bend their combos, and bring her from 30 life to 0 before she does the same
to you.

![The duel table](screenshots/01-table.jpg)

## The four suits

- **▲ Ember** — burns bright and hits hard: rush lanterns and direct damage.
- **● Tide** — shields you, draws cards, freezes enemy lanterns.
- **◆ Grove** — heals, grows thorns, and outlasts.
- **★ Star** — bends luck: extra oil, double strikes, cheaper spells.

## The combos that decide games

- **Resonance** — play two cards of one suit in a turn for a suit bonus
  (Ember burns Mira for 2, Tide shields and draws, Grove heals 4, Star
  refunds 2 oil).
- **Festival** — play three different suits in one turn: +2 oil and every
  ready lantern may strike again.
- **Night Market events** — every third round the market joins in for both
  heroes: fireworks (2 damage to both), red envelopes (both draw, you gain
  oil), full moon (every lantern heals 2) or wind chimes (both gain shield).
  The HUD chip counts down, so you can plan boards and shields around it.

Mira telegraphs her intent with real numbers each round ("Intent: strike
your hero for 9 — lethal is close!"), so the duel is a planning puzzle, not
a guess. Guard lanterns must be answered first; thorns punish face attacks;
you get one opening-hand mulligan instead of hidden pity rules.

## Play it

No build step, no dependencies, works offline. Either open
`game/index.html` in a desktop browser, or:

```sh
node serve.ts        # then open http://localhost:8080
```

Click a card to play it, click a lit lantern then a target to attack.
Keys `1`–`7` pick a card, `Space` ends the turn, `Esc` deselects.
Sound is synthesized with WebAudio — there are no audio or image files.

## How it is built

Cards are data (`game/src/cards.js`); one pure rules engine
(`game/src/state.js`, no DOM) moves every card between exactly one zone —
deck, hand, board, discard — and resolves effects from limbo so a draw can
never pull the card being played back into the hand. Mira's brain
(`game/src/ai.js`) is one readable step at a time so the UI can animate her
turn. Rendering, synthesized sound, and input live in `render.js`,
`audio.js`, and `main.js`.

The design frame was fixed before any card was priced: 26-card decks,
opening hand 4, draw 1, oil 1→6, hand cap 7, board cap 4, and a power
budget of about 2 stat points per oil. Balance is measured, not felt:

```sh
node tests/simulate.mjs
# zone invariant: OK over 64 checked states (deck 26 cards/side)
# seeded replay: OK
# shuffle: 24/24 orders, chi-square 25.2 (bias threshold ~41.6)
# greedy bot vs Mira: 548/1000 wins (54.8%), avg 12.1 rounds
```

Design methods (zones as data, telegraphed enemy intent, power budgets,
mulligan over pity rules, bot-measured balance) follow the `card-game`
skill from
[gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills)
(Apache-2.0); all cards, names, art, and code here are original.

## License

MIT — see [LICENSE](LICENSE).
