// Lantern Duel entry point: wires state, AI, rendering and input together.
// Screenshot states: ?shot=title|play|win|loss&seed=N renders a fixed scene.

import { newGame, playCard, attack, endTurn, say, mulligan } from "./state.js";
import { miraStep } from "./ai.js";
import { renderAll, floatText, showBanner, shake } from "./render.js";
import { sfx, toggleSound } from "./audio.js";

const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") || 7);
const shot = params.get("shot");

let state = newGame(seed);
const ui = { selectedUid: null, onCard, onLantern, onHeroTarget };
let aiRunning = false;

function refresh() { renderAll(state, ui); drainEvents(); }

function drainEvents() {
  const events = state.lastEvents.splice(0);
  for (const e of events) {
    if (e.type === "hero-damage" && e.through > 0) {
      const hero = document.getElementById(`${e.side}-hero`);
      floatText(`-${e.through}`, "damage", hero);
      shake(hero); sfx.hit();
    }
    if (e.type === "heal") floatText(`+${e.amount} ❤`, "heal", document.getElementById(`${e.side}-hero`));
    if (e.type === "shield") { floatText(`🛡 +${e.amount}`, "shield", document.getElementById(`${e.side}-hero`)); sfx.shield(); }
    if (e.type === "attack") {
      const el = document.querySelector(`[data-uid="${e.uid}"]`);
      if (el) { el.classList.remove("lunge"); void el.offsetWidth; el.classList.add("lunge"); }
    }
    if (e.type === "market-event") { showBanner(`${e.icon} ${e.name.toUpperCase()}!`); sfx.festival(); confetti(36); }
    if (e.type === "resonance") { showBanner("RESONANCE!"); sfx.resonance(); confetti(24); }
    if (e.type === "festival") { showBanner("🏮 FESTIVAL! 🏮"); sfx.festival(); confetti(70); }
    if (e.type === "game-over") setTimeout(showGameOver, 700);
  }
}

function onCard(index) {
  if (aiRunning || state.phase !== "play") return;
  ui.selectedUid = null;
  if (playCard(state, state.player, index)) { sfx.play(); refresh(); }
  else { shake(document.getElementById("player-hand")); }
}

function onLantern(sideName, uid) {
  if (aiRunning || state.phase !== "play" || state.turn !== "player") return;
  if (sideName === "player") {
    const m = state.player.board.find((x) => x.uid === uid);
    if (m && !m.sick && m.attacksLeft > 0) {
      ui.selectedUid = ui.selectedUid === uid ? null : uid;
      sfx.click();
    } else if (m) {
      floatText(m.sick ? "still lighting…" : "already struck", "info",
        document.querySelector(`[data-uid="${uid}"]`));
    }
    refresh();
    return;
  }
  if (ui.selectedUid != null) {
    if (attack(state, state.player, ui.selectedUid, uid)) {
      sfx.hit();
      const m = state.player.board.find((x) => x.uid === ui.selectedUid);
      if (!m || m.attacksLeft <= 0) ui.selectedUid = null;
    }
    refresh();
  }
}

function onHeroTarget() {
  if (ui.selectedUid == null || aiRunning) return;
  if (attack(state, state.player, ui.selectedUid, "hero")) {
    sfx.hit();
    const m = state.player.board.find((x) => x.uid === ui.selectedUid);
    if (!m || m.attacksLeft <= 0) ui.selectedUid = null;
  }
  refresh();
}

async function runAiTurn() {
  aiRunning = true;
  refresh();
  await wait(650);
  let guard = 0;
  while (!state.winner && guard++ < 30) {
    const step = miraStep(state);
    if (!step) break;
    sfx.play();
    refresh();
    await wait(720);
  }
  if (!state.winner) {
    endTurn(state);
    sfx.draw();
  }
  aiRunning = false;
  ui.selectedUid = null;
  refresh();
}

function wait(ms) { return new Promise((r) => setTimeout(r, ms)); }

function showOverlay(title, text, button, art) {
  document.getElementById("overlay-title").textContent = title;
  document.getElementById("overlay-text").textContent = text;
  document.getElementById("overlay-btn").textContent = button;
  document.getElementById("overlay-art").textContent = art;
  document.getElementById("overlay").classList.add("visible");
}
function hideOverlay() { document.getElementById("overlay").classList.remove("visible"); }

function showGameOver() {
  if (state.winner === "player") {
    sfx.win(); confetti(120);
    showOverlay("🏆 The Market Bows to You",
      `You win in round ${state.round} with ${Math.max(0, state.player.hp)} life to spare. Mira hangs your lantern highest.`,
      "Play Again", "🎆");
  } else {
    sfx.lose();
    showOverlay("🌑 Your Lantern Goes Dark",
      `Mira wins in round ${state.round}. Watch her intent line, keep a Guard up, and save Frost Bell for a wide board.`,
      "Try Again", "🦊");
  }
}

function startGame() {
  state = newGame((Math.random() * 1e9) | 0);
  state.phase = "play";
  ui.selectedUid = null;
  say(state, "The duel begins — light your first lanterns.");
  hideOverlay();
  refresh();
}

// Confetti of paper sparks on the sky canvas.
const sky = document.getElementById("sky");
const sctx = sky.getContext("2d");
let sparks = [];
function sizeSky() { sky.width = innerWidth; sky.height = innerHeight; }
addEventListener("resize", sizeSky); sizeSky();
function confetti(n) {
  const colors = ["#ff7a45", "#3ec6e0", "#7ed957", "#ffd84d", "#ff5d8f"];
  for (let i = 0; i < n; i++) {
    sparks.push({
      x: innerWidth / 2 + (Math.random() - 0.5) * innerWidth * 0.7,
      y: innerHeight * 0.35, vx: (Math.random() - 0.5) * 7, vy: -Math.random() * 7 - 2,
      life: 70 + Math.random() * 50, color: colors[i % colors.length],
      size: 3 + Math.random() * 5, rot: Math.random() * Math.PI,
    });
  }
}
function tickSky() {
  sctx.clearRect(0, 0, sky.width, sky.height);
  // Drifting background lanterns.
  const t = Date.now() / 1000;
  for (let i = 0; i < 26; i++) {
    const x = ((i * 173.3) % sky.width) + Math.sin(t * 0.4 + i) * 14;
    const y = ((i * 97.7 + t * 9) % (sky.height + 60)) - 30;
    const r = 3 + (i % 4) * 2;
    const g = sctx.createRadialGradient(x, y, 0, x, y, r * 4);
    g.addColorStop(0, "rgba(255,190,90,0.5)");
    g.addColorStop(1, "rgba(255,150,60,0)");
    sctx.fillStyle = g;
    sctx.beginPath(); sctx.arc(x, y, r * 4, 0, Math.PI * 2); sctx.fill();
  }
  sparks = sparks.filter((s) => s.life > 0);
  for (const s of sparks) {
    s.x += s.vx; s.y += s.vy; s.vy += 0.16; s.life--; s.rot += 0.1;
    sctx.save(); sctx.translate(s.x, s.y); sctx.rotate(s.rot);
    sctx.fillStyle = s.color; sctx.fillRect(-s.size / 2, -s.size / 2, s.size, s.size * 0.62);
    sctx.restore();
  }
  requestAnimationFrame(tickSky);
}
tickSky();

// Input wiring.
document.getElementById("end-turn").addEventListener("click", () => {
  if (aiRunning || state.phase !== "play" || state.turn !== "player") return;
  ui.selectedUid = null;
  endTurn(state);
  refresh();
  runAiTurn();
});
document.getElementById("mulligan").addEventListener("click", () => {
  if (!aiRunning && mulligan(state)) { sfx.draw(); refresh(); }
});
document.getElementById("overlay-btn").addEventListener("click", startGame);
document.getElementById("sound-btn").addEventListener("click", (e) => {
  e.target.textContent = toggleSound() ? "♪" : "✕";
});
addEventListener("keydown", (e) => {
  if (state.phase !== "play" || aiRunning) {
    if (e.key === "Enter" && document.getElementById("overlay").classList.contains("visible")) startGame();
    return;
  }
  if (e.key >= "1" && e.key <= "7") onCard(Number(e.key) - 1);
  if (e.key === " " || e.key === "Enter") {
    e.preventDefault();
    document.getElementById("end-turn").click();
  }
  if (e.key === "Escape") { ui.selectedUid = null; refresh(); }
});

// Fixed scenes for screenshots: real renders of the game's own code.
function setupShot(kind) {
  state = newGame(seed);
  state.phase = "play";
  const p = state.player, o = state.opponent;
  if (kind === "title") {
    state.phase = "title";
    showOverlay("Lantern Duel",
      "A card duel at the night market: ember, tide, grove and star against Mira, Keeper of the stalls.",
      "Light the Lanterns", "🏮");
  }
  if (kind === "play" || kind === "win" || kind === "loss") {
    // A lively mid-game table for both sides.
    p.hand = ["ember-fox", "frost-bell", "dragon-dance", "bamboo-grove", "wish-coin"];
    o.hand = ["sky-lantern", "still-pond", "sprout-sprite", "river-song"];
    p.hp = 21; p.shield = 4; p.oil = 3; p.maxOil = 5;
    o.hp = 17; o.shield = 2; o.oil = 2; o.maxOil = 5;
    state.round = 6;
    const put = (side, id, sick = false) => {
      side.hand.push(id);
      const idx = side.hand.length - 1;
      const oil = side.oil; side.oil = 99;
      const turn = state.turn; state.turn = side.name;
      playCard(state, side, idx);
      state.turn = turn; side.oil = oil;
      const m = side.board[side.board.length - 1];
      if (m) { m.sick = sick; m.attacksLeft = sick ? 0 : (m.double ? 2 : 1); }
    };
    put(o, "cinder-guard"); put(o, "tide-keeper"); put(o, "spark-imp");
    put(p, "old-banyan"); put(p, "comet-cat"); put(p, "firefly-swarm");
    p.board[1].hp = 1; // a wounded lantern tells a story
    // Reset the staged numbers after the summons' side effects, and clear
    // banners/events so the still frame reads cleanly.
    p.hp = kind === "loss" ? 0 : 21; p.shield = 4; p.oil = 4;
    o.hp = kind === "win" ? 0 : 17; o.shield = 2; o.oil = 2;
    state.turn = "player";
    state.suitsPlayed = ["ember", "tide"];
    state.resonanceDone = true; state.festivalDone = false;
    state.lastEvents = [];
    state.marketEvent = { id: "fireworks", icon: "🎆", name: "Fireworks", text: "2 damage to both heroes" };
    document.getElementById("banner").classList.remove("show");
    say(state, "▲ Ember Resonance — 2 damage to Mira!");
    say(state, "🎆 Night Market: Fireworks — 2 damage to both heroes.");
    if (kind === "win") { state.winner = "player"; state.phase = "over"; }
    if (kind === "loss") { state.winner = "opponent"; state.phase = "over"; }
  }
  refresh();
  if (kind === "win" || kind === "loss") showGameOver();
}

if (shot) setupShot(shot);
else {
  state.phase = "title";
  showOverlay("Lantern Duel",
    "A card duel at the night market: ember, tide, grove and star against Mira, Keeper of the stalls.",
    "Light the Lanterns", "🏮");
  refresh();
}
