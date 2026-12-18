// Rendering: builds the table, hands and lanterns from state.
// Cards are DOM elements so values stay crisp and readable at thumbnail size.

import { SUITS, cardById } from "./cards.js";
import { attackTargets, canPlay, effectiveCost } from "./state.js";
import { miraIntent } from "./ai.js";

const $ = (id) => document.getElementById(id);

export function renderAll(state, ui) {
  $("round-label").textContent = `Round ${state.round}`;
  renderHero(state, "opponent");
  renderHero(state, "player");
  renderBoard(state, ui, "opponent");
  renderBoard(state, ui, "player");
  renderHand(state, ui);
  renderOpponentHand(state);
  renderPiles(state);
  renderResonance(state);
  renderEventChip(state);
  $("intent").textContent = state.phase === "play" ? miraIntent(state) : "";
  $("log").innerHTML = state.log.map((l) => `<div>${escapeHtml(l)}</div>`).join("");
  const endBtn = $("end-turn");
  endBtn.disabled = !(state.phase === "play" && state.turn === "player" && !state.winner);
  const anyPlayable = state.player.hand.some((id) => canPlay(state, state.player, cardById(id)));
  const anyReady = state.player.board.some((m) => !m.sick && m.attacksLeft > 0);
  endBtn.classList.toggle("glow", !endBtn.disabled && !anyPlayable && !anyReady);
  endBtn.textContent = state.turn === "opponent" ? "Mira is thinking…" : "End Turn ⏎";
  document.body.classList.toggle("my-turn", state.turn === "player" && state.phase === "play");
}

function escapeHtml(s) {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

function renderHero(state, name) {
  const side = state[name];
  $(`${name}-hp`).textContent = `${Math.max(0, side.hp)} / ${side.maxHp} ❤`;
  $(`${name}-hpfill`).style.width = `${Math.max(0, (side.hp / side.maxHp) * 100)}%`;
  $(`${name}-hpfill`).classList.toggle("low", side.hp <= 10);
  $(`${name}-shield`).textContent = side.shield > 0 ? `🛡 ${side.shield} shield` : "";
  if (name === "player") {
    const pips = "●".repeat(side.oil) + "○".repeat(Math.max(0, side.maxOil - side.oil));
    $("energy").textContent = `🏮 oil ${side.oil}/${side.maxOil} ${pips}`;
  }
  const hero = $(`${name}-hero`);
  hero.classList.toggle("targetable", false);
}

// Lanterns seen in earlier renders don't replay their lighting animation.
const seenLanterns = new Set();

function lanternEl(state, ui, sideName, m) {
  const suit = SUITS[m.suit];
  const el = document.createElement("button");
  el.type = "button";
  el.className = `lantern suit-${m.suit}`;
  if (!seenLanterns.has(m.uid)) { seenLanterns.add(m.uid); el.classList.add("spawn"); }
  el.dataset.uid = m.uid;
  el.style.setProperty("--suit", suit.color);
  el.style.setProperty("--suit-dark", suit.dark);
  const ready = sideName === "player" && state.turn === "player" && !m.sick && m.attacksLeft > 0;
  if (ready) el.classList.add("ready");
  if (ui.selectedUid === m.uid) el.classList.add("selected");
  if (sideName === "opponent" && ui.selectedUid != null &&
      attackTargets(state, state.opponent).includes(m.uid)) el.classList.add("targetable");
  if (m.frozen) el.classList.add("frozen");
  if (m.sick) el.classList.add("sick");
  const badges = [
    m.guard ? '<span class="badge">GUARD</span>' : "",
    m.thorns ? `<span class="badge">🌿${m.thorns}</span>` : "",
    m.double ? '<span class="badge">×2</span>' : "",
    m.frozen ? '<span class="badge">❄</span>' : "",
  ].join("");
  el.innerHTML = `
    <span class="lantern-string" aria-hidden="true"></span>
    <span class="lantern-glyph">${suit.glyph}</span>
    <span class="lantern-art">${m.art}</span>
    <span class="lantern-name">${m.name}</span>
    <span class="lantern-badges">${badges}</span>
    <span class="lantern-tassel" aria-hidden="true"></span>
    <span class="stat atk">⚔ ${m.atk + m.buffAtk}</span>
    <span class="stat hp ${m.hp < m.maxHp ? "hurt" : ""}">❤ ${m.hp}</span>`;
  el.title = `${m.name} — ${suit.name} lantern, attack ${m.atk + m.buffAtk}, health ${m.hp}`;
  el.addEventListener("click", () => ui.onLantern(sideName, m.uid));
  return el;
}

function renderBoard(state, ui, sideName) {
  const board = $(`${sideName}-board`);
  board.innerHTML = "";
  const side = state[sideName];
  if (!side.board.length) {
    board.innerHTML = `<div class="board-empty">${sideName === "player" ? "Your lanterns will glow here" : "Mira's lanterns will glow here"}</div>`;
  }
  for (const m of side.board) board.appendChild(lanternEl(state, ui, sideName, m));
  // The enemy hero is a target too: mark it when an attacker is selected.
  if (sideName === "opponent") {
    const hero = $("opponent-hero");
    const canHit = ui.selectedUid != null && attackTargets(state, state.opponent).includes("hero");
    hero.classList.toggle("targetable", canHit);
    hero.onclick = canHit ? () => ui.onHeroTarget() : null;
  }
}

function cardEl(state, ui, id, index) {
  const card = cardById(id);
  const suit = SUITS[card.suit];
  const cost = effectiveCost(state.player, card);
  const playable = canPlay(state, state.player, card);
  const el = document.createElement("button");
  el.type = "button";
  el.className = `card suit-${card.suit} ${playable ? "playable" : "unplayable"}${card.cost >= 3 ? " rare" : ""}`;
  el.style.setProperty("--suit", suit.color);
  el.style.setProperty("--suit-dark", suit.dark);
  el.style.setProperty("--tilt", `${(index - (state.player.hand.length - 1) / 2) * 2.2}deg`);
  const stats = card.kind === "lantern"
    ? `<span class="card-stats">⚔ ${card.atk} &nbsp; ❤ ${card.hp}</span>`
    : `<span class="card-stats">✦ ${card.power}</span>`;
  el.innerHTML = `
    <span class="card-cost">${cost}</span>
    ${card.cost >= 3 ? '<span class="card-gem" aria-hidden="true">◆</span>' : ""}
    <span class="card-suit">${suit.glyph} ${suit.name}</span>
    <span class="card-art">${card.art}</span>
    <span class="card-name">${card.name}</span>
    ${stats}
    <span class="card-text">${card.text}</span>
    <span class="card-key">${index + 1}</span>`;
  el.title = `${card.name} (${cost} oil) — ${card.text}`;
  el.addEventListener("click", () => ui.onCard(index));
  return el;
}

function renderHand(state, ui) {
  const hand = $("player-hand");
  hand.innerHTML = "";
  state.player.hand.forEach((id, i) => hand.appendChild(cardEl(state, ui, id, i)));
}

function renderOpponentHand(state) {
  const hand = $("opponent-hand");
  hand.innerHTML = "";
  for (let i = 0; i < state.opponent.hand.length; i++) {
    const back = document.createElement("div");
    back.className = "card-back";
    back.textContent = "🏮";
    hand.appendChild(back);
  }
}

function renderPiles(state) {
  $("player-pile").innerHTML = `🂠<b>${state.player.deck.length}</b><small>deck · ${state.player.discard.length} spent</small>`;
  $("opponent-pile").innerHTML = `🂠<b>${state.opponent.deck.length}</b><small>deck · ${state.opponent.discard.length} spent</small>`;
  const mull = $("mulligan");
  if (mull) mull.style.display =
    state.phase === "play" && state.round === 1 && state.turn === "player" && !state.mulliganUsed &&
    !state.suitsPlayed.length && !state.player.board.length ? "" : "none";
}

function renderResonance(state) {
  const el = $("resonance");
  if (state.phase !== "play") { el.textContent = ""; return; }
  const played = state.suitsPlayed.map((s) => SUITS[s].glyph).join(" ");
  const bits = [];
  if (played) bits.push(`played ${played}`);
  bits.push(state.resonanceDone ? "Resonance ✓" : "Resonance: 2 of a suit");
  bits.push(state.festivalDone ? "Festival ✓" : "Festival: 3 suits");
  el.textContent = bits.join(" · ");
}

// The market-event countdown: an event lands every third round, and the
// chip says when, so players can plan shields and boards around it.
function renderEventChip(state) {
  const el = $("event-chip");
  if (!el) return;
  if (state.phase !== "play") { el.textContent = ""; return; }
  const inRounds = 3 - (state.round % 3);
  el.textContent = state.round % 3 === 0 && state.marketEvent
    ? `${state.marketEvent.icon} ${state.marketEvent.name}!`
    : `🎪 Market event in ${inRounds} round${inRounds > 1 ? "s" : ""}`;
  el.classList.toggle("live", state.round % 3 === 0 && !!state.marketEvent);
}

// Floating combat numbers and a banner for big moments.
export function floatText(text, kind = "damage", anchorEl = null) {
  const layer = $("floaters");
  const el = document.createElement("div");
  el.className = `floater ${kind}`;
  el.textContent = text;
  const r = anchorEl ? anchorEl.getBoundingClientRect() : null;
  el.style.left = r ? `${r.left + r.width / 2}px` : "50%";
  el.style.top = r ? `${r.top + 10}px` : "40%";
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1300);
}

export function showBanner(text) {
  const b = $("banner");
  b.textContent = text;
  b.classList.remove("show");
  void b.offsetWidth;
  b.classList.add("show");
}

export function shake(el) {
  if (!el) return;
  el.classList.remove("shake");
  void el.offsetWidth;
  el.classList.add("shake");
}
