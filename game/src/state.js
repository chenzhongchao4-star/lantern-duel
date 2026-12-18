// Game state and rules for Lantern Duel. Pure logic, no DOM:
// render.js draws what this file decides, ai.js picks Mira's moves.
//
// Design frame (fixed before any card was priced):
// 26-card decks, opening hand 4, draw 1, oil 1→6 (+1 per turn), hand cap 7,
// board cap 4, hand is kept between turns. Power budget: 1 oil buys about
// 2 stat points (attack + health) or 2 damage; keywords and on-play effects
// cost roughly half a point each. Every card lives in exactly one zone —
// deck, hand, board or discard — and tests/simulate.mjs asserts that
// invariant over thousands of bot turns, plus seeded-replay determinism.

import { buildDeck, cardById } from "./cards.js";

let nextUid = 1;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(ids, rand) {
  const deck = [...ids];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function makeSide(name) {
  return {
    name, hp: 30, maxHp: 30, shield: 0, thorns: 0,
    oil: 0, maxOil: 0, deck: [], hand: [], board: [], discard: [],
    fatigue: 0,
  };
}

export function newGame(seed = 1) {
  const rand = mulberry32(seed);
  const state = {
    rand, round: 1, turn: "player", phase: "title",
    player: makeSide("player"), opponent: makeSide("opponent"),
    suitsPlayed: [], resonanceDone: false, festivalDone: false, mulliganUsed: false,
    log: [], winner: null, lastEvents: [], marketEvent: null,
  };
  for (const side of [state.player, state.opponent]) {
    side.deck = shuffled(buildDeck(), rand);
    drawCards(state, side, 4);
  }
  startTurn(state, state.player, true);
  return state;
}

export function other(state, side) {
  return side === state.player ? state.opponent : state.player;
}

function emit(state, event) { state.lastEvents.push(event); }
export function say(state, text) {
  state.log.unshift(text);
  state.log = state.log.slice(0, 3);
}

export function drawCards(state, side, n) {
  for (let i = 0; i < n; i++) {
    if (side.hand.length >= 7) {
      // Overdraw is explicit: the card burns into the discard zone, never vanishes.
      if (side.deck.length) side.discard.push(side.deck.pop());
      say(state, `${label(side)} hand is full — a card burns away.`);
      continue;
    }
    if (side.deck.length === 0) {
      side.fatigue += 1;
      damageHero(state, side, side.fatigue, "fatigue");
      say(state, `${label(side)} deck is empty — fatigue ${side.fatigue}!`);
      continue;
    }
    side.hand.push(side.deck.pop());
  }
}

// One visible mulligan instead of hidden pity rules: shuffle the opening
// hand back and draw four fresh cards, once, on the first turn only.
export function mulligan(state) {
  if (state.phase !== "play" || state.round !== 1 || state.turn !== "player" || state.mulliganUsed) return false;
  if (state.suitsPlayed.length || state.player.board.length) return false;
  state.mulliganUsed = true;
  state.player.deck = shuffled([...state.player.deck, ...state.player.hand], state.rand);
  state.player.hand = [];
  drawCards(state, state.player, 4);
  say(state, "You shuffle your opening hand back and redraw.");
  return true;
}

export function label(side) { return side.name === "player" ? "Your" : "Mira's"; }
export function who(side) { return side.name === "player" ? "You" : "Mira"; }

export function startTurn(state, side, first = false) {
  state.turn = side.name;
  side.maxOil = Math.min(6, side.maxOil + 1);
  side.oil = side.maxOil;
  if (!first) drawCards(state, side, 1);
  for (const m of side.board) {
    m.sick = false;
    m.attacksLeft = m.frozen ? 0 : (m.double ? 2 : 1);
    m.frozen = false;
    m.buffAtk = 0;
  }
  if (side.name === "player") {
    state.suitsPlayed = [];
    state.resonanceDone = false;
    state.festivalDone = false;
  }
}

export function spellDiscount(side) {
  return side.board.some((m) => m.discount) ? 1 : 0;
}
export function effectiveCost(side, card) {
  return card.kind === "spell" ? Math.max(0, card.cost - spellDiscount(side)) : card.cost;
}

export function canPlay(state, side, card) {
  if (state.phase !== "play" || state.turn !== side.name || state.winner) return false;
  if (effectiveCost(side, card) > side.oil) return false;
  if (card.kind === "lantern" && side.board.length >= 4) return false;
  return true;
}

export function playCard(state, side, handIndex) {
  const id = side.hand[handIndex];
  const card = cardById(id);
  if (!card || !canPlay(state, side, card)) return false;
  // Validate first, then commit: cost and legality were checked in canPlay,
  // so a cancelled or illegal play never leaves the board half-changed.
  side.hand.splice(handIndex, 1);
  side.oil -= effectiveCost(side, card);
  say(state, `${who(side)} play${side.name === "player" ? "" : "s"} ${card.name}.`);
  emit(state, { type: "play", side: side.name, card: card.id });

  // The card resolves from limbo (out of hand, not yet in discard), so a
  // draw effect can never pull the card being played back into the hand.
  if (card.kind === "lantern") summon(state, side, card);
  else { castSpell(state, side, card); side.discard.push(card.id); }

  if (side.name === "player") trackSuits(state, card.suit);
  checkWinner(state);
  return true;
}

function summon(state, side, card) {
  const m = {
    uid: nextUid++, cardId: card.id, name: card.name, art: card.art, suit: card.suit,
    atk: card.atk, hp: card.hp, maxHp: card.hp, buffAtk: 0,
    guard: !!card.guard, thorns: card.thorns || 0, double: !!card.double,
    discount: !!card.discount, onDeath: card.onDeath || null,
    sick: !card.rush, frozen: false, attacksLeft: card.rush ? (card.double ? 2 : 1) : 0,
  };
  side.board.push(m);
  if (card.onPlay === "shield3") gainShield(state, side, 3);
  if (card.onPlay === "heal2") heal(state, side, 2);
  if (card.onPlay === "draw1") drawCards(state, side, 1);
  return m;
}

function castSpell(state, side, card) {
  const foe = other(state, side);
  switch (card.id) {
    case "festival-drum":
      damageHero(state, foe, 2, card.id);
      for (const m of side.board) m.buffAtk += 1;
      break;
    case "sky-lantern": damageHero(state, foe, 5, card.id); break;
    case "still-pond": gainShield(state, side, 4); break;
    case "river-song": drawCards(state, side, 2); break;
    case "frost-bell":
      for (const m of [...foe.board]) { m.frozen = true; damageMinion(state, foe, m, 2); }
      break;
    case "herb-tea": heal(state, side, 5); break;
    case "thorn-vines": {
      side.thorns += 1;
      const target = foe.board.slice().sort((a, b) => b.atk - a.atk)[0];
      if (target) damageMinion(state, foe, target, 3);
      else damageHero(state, foe, 2, card.id);
      break;
    }
    case "wish-coin": side.oil += 1; drawCards(state, side, 1); break;
    case "meteor-shower":
      damageHero(state, foe, 3, card.id);
      for (const m of [...foe.board]) damageMinion(state, foe, m, 2);
      break;
    case "bamboo-grove":
      heal(state, side, 3);
      for (const m of side.board) { m.maxHp += 2; m.hp += 2; }
      break;
    default: break;
  }
}

// Resonance: second card of one suit. Festival: third distinct suit.
function trackSuits(state, suit) {
  state.suitsPlayed.push(suit);
  const counts = {};
  for (const s of state.suitsPlayed) counts[s] = (counts[s] || 0) + 1;
  const distinct = Object.keys(counts).length;

  if (!state.resonanceDone && counts[suit] === 2) {
    state.resonanceDone = true;
    const p = state.player, foe = state.opponent;
    if (suit === "ember") { damageHero(state, foe, 2, "resonance"); say(state, "▲ Ember Resonance — 2 damage to Mira!"); }
    if (suit === "tide") { gainShield(state, p, 3); drawCards(state, p, 1); say(state, "● Tide Resonance — +3 shield, draw 1."); }
    if (suit === "grove") { heal(state, p, 4); say(state, "◆ Grove Resonance — heal 4."); }
    if (suit === "star") { p.oil += 2; say(state, "★ Star Resonance — +2 oil."); }
    emit(state, { type: "resonance", suit });
  }
  if (!state.festivalDone && distinct >= 3) {
    state.festivalDone = true;
    state.player.oil += 2;
    for (const m of state.player.board) if (!m.sick) m.attacksLeft += 1;
    say(state, "🏮 FESTIVAL! +2 oil, every lantern may strike again.");
    emit(state, { type: "festival" });
  }
}

export function gainShield(state, side, n) {
  side.shield = Math.min(12, side.shield + n);
  emit(state, { type: "shield", side: side.name, amount: n });
}
export function heal(state, side, n) {
  const before = side.hp;
  side.hp = Math.min(side.maxHp, side.hp + n);
  if (side.hp > before) emit(state, { type: "heal", side: side.name, amount: side.hp - before });
}

export function damageHero(state, side, n, source) {
  let left = n;
  if (side.shield > 0) {
    const absorbed = Math.min(side.shield, left);
    side.shield -= absorbed; left -= absorbed;
  }
  side.hp -= left;
  emit(state, { type: "hero-damage", side: side.name, amount: n, through: left, source });
  checkWinner(state);
}

// Trigger chains (thorns into on-death draws into …) resolve in call order,
// active side first, and stop at a depth cap instead of looping forever.
let resolutionDepth = 0;
export function damageMinion(state, owner, m, n) {
  if (resolutionDepth >= 100) { say(state, "The lanterns settle — chain stopped."); return; }
  resolutionDepth += 1;
  try { damageMinionInner(state, owner, m, n); } finally { resolutionDepth -= 1; }
}
function damageMinionInner(state, owner, m, n) {
  m.hp -= n;
  emit(state, { type: "minion-damage", side: owner.name, uid: m.uid, amount: n });
  if (m.hp <= 0) killMinion(state, owner, m);
}

function killMinion(state, owner, m) {
  owner.board = owner.board.filter((x) => x.uid !== m.uid);
  owner.discard.push(m.cardId);
  say(state, `${m.name} fades out.`);
  emit(state, { type: "death", side: owner.name, uid: m.uid, name: m.name });
  if (m.onDeath === "draw1") drawCards(state, owner, 1);
  if (m.onDeath === "oil1") owner.oil += 1;
}

// Legal attack targets for a side: guard lanterns first, else anything + hero.
export function attackTargets(state, defender) {
  const guards = defender.board.filter((m) => m.guard);
  return guards.length ? guards.map((m) => m.uid) : [...defender.board.map((m) => m.uid), "hero"];
}

export function attack(state, side, uid, targetUid) {
  const foe = other(state, side);
  const m = side.board.find((x) => x.uid === uid);
  if (!m || state.turn !== side.name || state.winner) return false;
  if (m.sick || m.attacksLeft <= 0) return false;
  if (!attackTargets(state, foe).includes(targetUid)) return false;
  m.attacksLeft -= 1;
  const dmg = m.atk + m.buffAtk;
  emit(state, { type: "attack", side: side.name, uid, target: targetUid, amount: dmg });
  if (targetUid === "hero") {
    damageHero(state, foe, dmg, m.cardId);
    if (foe.thorns > 0 && side.board.includes(m)) damageMinion(state, side, m, foe.thorns);
  } else {
    const t = foe.board.find((x) => x.uid === targetUid);
    if (!t) return false;
    const back = t.atk + t.buffAtk + t.thorns;
    damageMinion(state, foe, t, dmg);
    if (side.board.includes(m) && back > 0) damageMinion(state, side, m, back);
  }
  checkWinner(state);
  return true;
}

// Night Market events: every third round the market itself joins in.
// Effects are symmetric (both heroes / both boards) so the event swings
// the story without swinging the balance; the chip in the HUD counts down
// to the next one, so it is a plan-around, not a surprise tax.
export const MARKET_EVENTS = [
  { id: "fireworks", icon: "🎆", name: "Fireworks", text: "2 damage to both heroes" },
  { id: "red-envelope", icon: "🧧", name: "Red Envelope", text: "both draw a card, you gain 1 oil" },
  { id: "full-moon", icon: "🌕", name: "Full Moon", text: "every lantern heals 2" },
  { id: "wind-chimes", icon: "🎐", name: "Wind Chimes", text: "both heroes gain 3 shield" },
];

function marketEvent(state) {
  const ev = MARKET_EVENTS[Math.floor(state.rand() * MARKET_EVENTS.length)];
  state.marketEvent = ev;
  const p = state.player, o = state.opponent;
  if (ev.id === "fireworks") { damageHero(state, p, 2, "event"); damageHero(state, o, 2, "event"); }
  if (ev.id === "red-envelope") { drawCards(state, p, 1); drawCards(state, o, 1); p.oil += 1; }
  if (ev.id === "full-moon") for (const s of [p, o]) for (const m of s.board) m.hp = Math.min(m.maxHp, m.hp + 2);
  if (ev.id === "wind-chimes") { gainShield(state, p, 3); gainShield(state, o, 3); }
  say(state, `${ev.icon} Night Market: ${ev.name} — ${ev.text}.`);
  emit(state, { type: "market-event", event: ev.id, icon: ev.icon, name: ev.name });
}

export function endTurn(state) {
  if (state.winner) return;
  if (state.turn === "player") {
    startTurn(state, state.opponent);
  } else {
    state.round += 1;
    startTurn(state, state.player);
    say(state, `Round ${state.round} — your move.`);
    if (state.round % 3 === 0 && !state.winner) marketEvent(state);
  }
}

export function checkWinner(state) {
  if (state.winner) return;
  if (state.opponent.hp <= 0) { state.winner = "player"; state.phase = "over"; }
  else if (state.player.hp <= 0) { state.winner = "opponent"; state.phase = "over"; }
  if (state.winner) emit(state, { type: "game-over", winner: state.winner });
}
