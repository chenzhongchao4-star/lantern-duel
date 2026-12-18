// Balance and invariant checks for Lantern Duel. Run: node tests/simulate.mjs
// 1. Zone invariant: every card is in exactly one zone, count never changes.
// 2. Seeded replay: same seed + same bot inputs => same final state hash.
// 3. Greedy bot vs Mira over many games: win rate and rounds size the duel.

import { newGame, playCard, attack, endTurn, attackTargets, canPlay, mulberry32 } from "../game/src/state.js";
import { miraStep } from "../game/src/ai.js";
import { cardById, buildDeck } from "../game/src/cards.js";

const DECK_SIZE = buildDeck().length;

function zoneCount(side) {
  return side.deck.length + side.hand.length + side.board.length + side.discard.length;
}

function greedyTurn(s) {
  let guard = 0;
  while (!s.winner && guard++ < 40) {
    const idx = s.player.hand.findIndex((id) => canPlay(s, s.player, cardById(id)));
    if (idx >= 0) { playCard(s, s.player, idx); continue; }
    const ready = s.player.board.find((m) => !m.sick && m.attacksLeft > 0);
    if (ready) {
      const t = attackTargets(s, s.opponent);
      attack(s, s.player, ready.uid, t.includes("hero") ? "hero" : t[0]);
      continue;
    }
    break;
  }
}

function playGame(seed, checkZones = false) {
  const s = newGame(seed);
  s.phase = "play";
  let actions = 0;
  const assertZones = () => {
    if (!checkZones) return;
    for (const side of [s.player, s.opponent]) {
      if (zoneCount(side) !== DECK_SIZE) {
        throw new Error(`zone invariant broken: ${side.name} has ${zoneCount(side)} of ${DECK_SIZE} cards`);
      }
    }
    actions += 1;
  };
  let guard = 0;
  while (!s.winner && guard++ < 300) {
    greedyTurn(s); assertZones();
    if (s.winner) break;
    endTurn(s);
    let g2 = 0;
    while (!s.winner && miraStep(s) && g2++ < 40) assertZones();
    if (!s.winner) endTurn(s);
    assertZones();
  }
  return { winner: s.winner, rounds: s.round, actions,
    hash: `${s.winner}|${s.round}|${s.player.hp}|${s.opponent.hp}|${s.player.discard.length}|${s.opponent.discard.length}` };
}

// Shuffle uniformity: 4-card deck, 24,000 shuffles, chi-square over 24 orders.
function shuffleCheck() {
  const rand = mulberry32(42);
  const counts = new Map();
  for (let i = 0; i < 24000; i++) {
    const deck = [0, 1, 2, 3];
    for (let j = deck.length - 1; j > 0; j--) {
      const k = Math.floor(rand() * (j + 1));
      [deck[j], deck[k]] = [deck[k], deck[j]];
    }
    const key = deck.join("");
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  let chi2 = 0;
  for (const c of counts.values()) chi2 += ((c - 1000) ** 2) / 1000;
  return { orders: counts.size, chi2: chi2.toFixed(1) };
}

const zoneRun = playGame(7, true);
console.log(`zone invariant: OK over ${zoneRun.actions} checked states (deck ${DECK_SIZE} cards/side)`);
const replay1 = playGame(123), replay2 = playGame(123);
console.log(`seeded replay: ${replay1.hash === replay2.hash ? "OK" : "MISMATCH"} (${replay1.hash})`);
const sh = shuffleCheck();
console.log(`shuffle: ${sh.orders}/24 orders, chi-square ${sh.chi2} (bias threshold ~41.6)`);

let wins = 0, rounds = 0;
const N = 1000;
for (let seed = 1; seed <= N; seed++) {
  const r = playGame(seed);
  if (r.winner === "player") wins += 1;
  rounds += r.rounds;
}
console.log(`greedy bot vs Mira: ${wins}/${N} wins (${(wins / N * 100).toFixed(1)}%), avg ${(rounds / N).toFixed(1)} rounds`);
