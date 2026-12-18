// Mira's brain: a readable, counterable opponent.
// She telegraphs her intent with real numbers every round — an enemy whose
// next move you can read turns a card game into a planning puzzle instead of
// a guess. She plays her most expensive cards first, removes your biggest
// lantern, and goes for the face when she can smell a win.

import { cardById } from "./cards.js";
import { attack, attackTargets, canPlay, playCard } from "./state.js";

export function miraIntent(state) {
  const foe = state.opponent;
  const playable = foe.hand.map(cardById).filter((c) => c.cost <= foe.maxOil + 1);
  const boardPower = foe.board.reduce((s, m) => s + m.atk + m.buffAtk, 0);
  if (boardPower > 0 && state.player.hp + state.player.shield <= boardPower + 3)
    return `⚔ Intent: strike your hero for ${boardPower} — lethal is close!`;
  const bigSpell = playable.filter((c) => c.kind === "spell" && c.power >= 3)
    .sort((a, b) => b.power - a.power)[0];
  if (bigSpell) return `🔮 Intent: a ${bigSpell.power}-power spell is charged.`;
  if (state.player.board.length >= 3) return "🧹 Intent: sweep your crowded board.";
  if (foe.hp <= 12) return "🍵 Intent: heal or shield — press her now.";
  if (boardPower > 0) return `🏮 Intent: lanterns ready to hit for ${boardPower}. Keep a guard up.`;
  return "🏮 Intent: lighting new lanterns.";
}

// One AI action per call so the UI can animate between steps.
// Returns a short description, or null when Mira is done.
export function miraStep(state) {
  const foe = state.opponent;
  if (state.winner || state.turn !== "opponent") return null;

  // 1. Play cards: heal when low, sweep a wide board, else biggest first.
  const options = foe.hand
    .map((id, i) => ({ card: cardById(id), i }))
    .filter(({ card }) => canPlay(state, foe, card));
  if (options.length) {
    const pick = chooseCard(state, options);
    if (pick) {
      const name = pick.card.name;
      playCard(state, foe, pick.i);
      return `Mira plays ${name}.`;
    }
  }

  // 2. Attack with every ready lantern.
  const ready = foe.board.find((m) => !m.sick && m.attacksLeft > 0);
  if (ready) {
    const target = chooseTarget(state, ready);
    const label = target === "hero" ? "your hero" : "your lantern";
    attack(state, foe, ready.uid, target);
    return `${ready.name} strikes ${label}.`;
  }
  return null;
}

function chooseCard(state, options) {
  const foe = state.opponent;
  const byId = (id) => options.find((o) => o.card.id === id);
  if (foe.hp <= 12 && byId("herb-tea")) return byId("herb-tea");
  if (state.player.board.length >= 3 && byId("frost-bell")) return byId("frost-bell");
  if (state.player.board.length >= 2 && byId("meteor-shower")) return byId("meteor-shower");
  if (state.player.hp <= 6 && byId("sky-lantern")) return byId("sky-lantern");
  // Biggest lantern first, then spells, keeping wish-coin for last.
  const sorted = [...options].sort((a, b) => {
    const score = (c) => c.cost * 2 + (c.kind === "lantern" ? c.atk + c.hp : c.power || 0);
    return score(b.card) - score(a.card);
  });
  // Hold a lone cheap spell if a lantern is coming next turn and oil is tight.
  const top = sorted[0];
  if (top.card.kind === "spell" && top.card.cost >= 3 && foe.board.length === 0 && state.round < 3) {
    return sorted.find((o) => o.card.kind === "lantern") || top;
  }
  return top;
}

function chooseTarget(state, attacker) {
  const targets = attackTargets(state, state.player);
  if (!targets.includes("hero")) return targets[0]; // a guard must be answered
  const lethal = state.player.hp + state.player.shield <= attacker.atk + attacker.buffAtk;
  if (lethal) return "hero";
  // Trade into a lantern she can kill that threatens her most.
  const killable = state.player.board
    .filter((m) => m.hp <= attacker.atk + attacker.buffAtk && m.atk >= 3)
    .sort((a, b) => b.atk - a.atk)[0];
  if (killable && attacker.hp > killable.atk) return killable.uid;
  if (state.player.board.length >= 3) {
    const biggest = [...state.player.board].sort((a, b) => b.atk - a.atk)[0];
    if (biggest.atk >= 4) return biggest.uid;
  }
  return "hero";
}
