// Card definitions for Lantern Duel: four suits, each with a readable job.
// kind: "lantern" summons a fighter, "spell" resolves at once.
// atk/hp only matter for lanterns; power is the spell's main number.

export const SUITS = {
  ember: { name: "Ember", glyph: "▲", color: "#ff7a45", dark: "#8f2d12" },
  tide:  { name: "Tide",  glyph: "●", color: "#3ec6e0", dark: "#0d5a74" },
  grove: { name: "Grove", glyph: "◆", color: "#7ed957", dark: "#2c6e1e" },
  star:  { name: "Star",  glyph: "★", color: "#ffd84d", dark: "#8a6408" },
};

export const CARDS = [
  // Ember — direct damage and aggressive lanterns
  { id: "spark-imp",     suit: "ember", kind: "lantern", cost: 1, atk: 2, hp: 1, name: "Spark Imp",     art: "🔥", text: "Rush: can strike the turn it is lit." , rush: true },
  { id: "ember-fox",     suit: "ember", kind: "lantern", cost: 2, atk: 3, hp: 2, name: "Ember Fox",     art: "🦊", text: "A sly flame with teeth." },
  { id: "festival-drum", suit: "ember", kind: "spell",   cost: 1, power: 2, name: "Festival Drum", art: "🥁", text: "Deal 2 to Mira. Your lanterns gain +1 attack this turn." },
  { id: "sky-lantern",   suit: "ember", kind: "spell",   cost: 3, power: 5, name: "Sky Lantern",   art: "🏮", text: "Deal 5 to Mira." },
  { id: "cinder-guard",  suit: "ember", kind: "lantern", cost: 3, atk: 2, hp: 5, name: "Cinder Guard",  art: "🛡️", text: "Guard: enemies must strike it first.", guard: true },

  // Tide — shield, draw, freeze
  { id: "tide-keeper",   suit: "tide", kind: "lantern", cost: 2, atk: 1, hp: 4, name: "Tide Keeper",   art: "🌊", text: "When lit, gain 3 shield." , onPlay: "shield3" },
  { id: "moon-jelly",    suit: "tide", kind: "lantern", cost: 1, atk: 1, hp: 2, name: "Moon Jelly",    art: "🪼", text: "When it fades, draw a card.", onDeath: "draw1" },
  { id: "still-pond",    suit: "tide", kind: "spell",   cost: 1, power: 4, name: "Still Pond",    art: "💧", text: "Gain 4 shield." },
  { id: "river-song",    suit: "tide", kind: "spell",   cost: 2, power: 2, name: "River Song",    art: "🎵", text: "Draw 2 cards." },
  { id: "frost-bell",    suit: "tide", kind: "spell",   cost: 2, power: 2, name: "Frost Bell",    art: "🔔", text: "Deal 2 to every enemy lantern and freeze them." },

  // Grove — healing, thorns, growth
  { id: "sprout-sprite", suit: "grove", kind: "lantern", cost: 1, atk: 1, hp: 3, name: "Sprout Sprite", art: "🌱", text: "Thorns 1: attackers take 1.", thorns: 1 },
  { id: "old-banyan",    suit: "grove", kind: "lantern", cost: 4, atk: 3, hp: 7, name: "Old Banyan",    art: "🌳", text: "Guard. Thorns 2.", guard: true, thorns: 2 },
  { id: "herb-tea",      suit: "grove", kind: "spell",   cost: 1, power: 5, name: "Herb Tea",      art: "🍵", text: "Heal 5." },
  { id: "thorn-vines",   suit: "grove", kind: "spell",   cost: 2, power: 3, name: "Thorn Vines",   art: "🌿", text: "Deal 3 to an enemy lantern; your hero gains Thorns 1." },
  { id: "firefly-swarm", suit: "grove", kind: "lantern", cost: 2, atk: 2, hp: 2, name: "Firefly Swarm", art: "✨", text: "Rush. When lit, heal 2.", rush: true, onPlay: "heal2" },

  // Star — luck, double strikes, oil
  { id: "comet-cat",     suit: "star", kind: "lantern", cost: 2, atk: 2, hp: 2, name: "Comet Cat",     art: "🐱", text: "Strikes twice each turn.", double: true },
  { id: "paper-crane",   suit: "star", kind: "lantern", cost: 1, atk: 1, hp: 1, name: "Paper Crane",   art: "🕊️", text: "Rush. When it fades, gain 1 oil.", rush: true, onDeath: "oil1" },
  { id: "wish-coin",     suit: "star", kind: "spell",   cost: 0, power: 1, name: "Wish Coin",     art: "🪙", text: "Gain 1 oil and draw a card." },
  { id: "meteor-shower", suit: "star", kind: "spell",   cost: 3, power: 3, name: "Meteor Shower", art: "☄️", text: "Deal 3 to Mira and 2 to every enemy lantern." },
  { id: "astronomer",    suit: "star", kind: "lantern", cost: 3, atk: 2, hp: 4, name: "Astronomer",    art: "🔭", text: "When lit, draw a card. Your spells cost 1 less.", onPlay: "draw1", discount: true },

  // v2 additions — a finisher and a board-wide grow spell
  { id: "dragon-dance",  suit: "ember", kind: "lantern", cost: 4, atk: 4, hp: 3, name: "Dragon Dance", art: "🐉", text: "Rush. The whole street watches it strike.", rush: true },
  { id: "bamboo-grove",  suit: "grove", kind: "spell",   cost: 2, power: 2, name: "Bamboo Grove", art: "🎋", text: "Heal 3. Your lanterns grow +0/+2." },
];

const byId = new Map(CARDS.map((c) => [c.id, c]));
export function cardById(id) { return byId.get(id); }

// A 26-card deck: the 22 designs plus a second copy of four cheap staples,
// so opening hands vary but the curve stays playable.
export function buildDeck() {
  const ids = CARDS.map((c) => c.id);
  return [...ids, "spark-imp", "still-pond", "herb-tea", "wish-coin"];
}
