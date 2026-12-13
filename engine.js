/* EMBERBLADE engine — pure game logic, no DOM. Runs in the browser and in Node tests.
   Original design: a 12-floor climb, a Kindle meter that doubles your next attack,
   branching path choices, card drafts, relics, elites, a shop, rest sites and a dragon. */
(function (root) {
  "use strict";

  /* ---------------- seeded RNG (same seed = same climb) ---------------- */
  function hashSeed(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function makeRng(seedStr) {
    let a = hashSeed(String(seedStr)) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------------- cards ----------------
     Fields: dmg (per hit), hits, block, draw, energy, str, weak, vuln,
     burn, poison, heal, kindle, all (hits every enemy), exhaust, power. */
  const CARDS = {
    strike:      { name: "Strike",        cost: 1, type: "attack", rarity: "starter",  icon: "⚔️", dmg: 6 },
    defend:      { name: "Defend",        cost: 1, type: "skill",  rarity: "starter",  icon: "🛡️", block: 5 },
    ember_slash: { name: "Ember Slash",   cost: 1, type: "attack", rarity: "starter",  icon: "🔥", dmg: 7, kindle: 1 },
    heavy_blow:  { name: "Heavy Blow",    cost: 2, type: "attack", rarity: "common",   icon: "🪓", dmg: 14 },
    twin_fangs:  { name: "Twin Fangs",    cost: 1, type: "attack", rarity: "common",   icon: "🗡️", dmg: 4, hits: 2 },
    shield_wall: { name: "Shield Wall",   cost: 2, type: "skill",  rarity: "common",   icon: "🧱", block: 11 },
    quick_step:  { name: "Quick Step",    cost: 0, type: "skill",  rarity: "common",   icon: "💨", block: 3, draw: 1 },
    fireball:    { name: "Fireball",      cost: 2, type: "attack", rarity: "common",   icon: "☄️", dmg: 10, burn: 2 },
    trip:        { name: "Trip",          cost: 1, type: "skill",  rarity: "common",   icon: "🦵", weak: 2, draw: 1 },
    expose:      { name: "Expose",        cost: 1, type: "skill",  rarity: "common",   icon: "🎯", vuln: 2 },
    venom_tip:   { name: "Venom Tip",     cost: 1, type: "attack", rarity: "common",   icon: "🐍", dmg: 3, poison: 4 },
    war_cry:     { name: "War Cry",       cost: 1, type: "skill",  rarity: "common",   icon: "📣", str: 2, exhaust: true },
    second_wind: { name: "Second Wind",   cost: 1, type: "skill",  rarity: "common",   icon: "🌬️", heal: 4, draw: 1, exhaust: true },
    cleave:      { name: "Cleave",        cost: 1, type: "attack", rarity: "uncommon", icon: "🌪️", dmg: 7, all: true },
    flurry:      { name: "Flurry",        cost: 1, type: "attack", rarity: "uncommon", icon: "⚡", dmg: 3, hits: 3 },
    iron_stance: { name: "Iron Stance",   cost: 1, type: "power",  rarity: "uncommon", icon: "🗿", blockPerTurn: 3 },
    battle_focus:{ name: "Battle Focus",  cost: 1, type: "power",  rarity: "uncommon", icon: "🧘", drawPerTurn: 1 },
    ignite:      { name: "Ignite",        cost: 0, type: "skill",  rarity: "uncommon", icon: "✨", kindle: 3, exhaust: true },
    adrenaline:  { name: "Adrenaline",    cost: 0, type: "skill",  rarity: "uncommon", icon: "💉", energy: 2, draw: 1, exhaust: true },
    executioner: { name: "Executioner",   cost: 2, type: "attack", rarity: "uncommon", icon: "☠️", dmg: 12, bonusLowHp: 10 },
    phoenix_guard:{ name: "Phoenix Guard",cost: 2, type: "skill",  rarity: "uncommon", icon: "🦅", block: 8, heal: 3 },
    poison_cloud:{ name: "Poison Cloud",  cost: 2, type: "skill",  rarity: "uncommon", icon: "☁️", poison: 5, all: true },
    rampage:     { name: "Rampage",       cost: 2, type: "attack", rarity: "uncommon", icon: "🦏", dmg: 8, grow: 4 },
    dragon_breath:{ name: "Dragon Breath",cost: 3, type: "attack", rarity: "rare",     icon: "🐉", dmg: 16, all: true, burn: 3 },
    meteor:      { name: "Meteor",        cost: 3, type: "attack", rarity: "rare",     icon: "🌠", dmg: 26 },
    aegis:       { name: "Aegis of Dawn", cost: 2, type: "power",  rarity: "rare",     icon: "🌅", blockPerTurn: 5, str: 1 },
    time_warp:   { name: "Time Warp",     cost: 2, type: "skill",  rarity: "rare",     icon: "⏳", draw: 3, energy: 2, exhaust: true },
    inferno:     { name: "Inferno Heart", cost: 2, type: "power",  rarity: "rare",     icon: "❤️‍🔥", kindlePerTurn: 2 },
    kings_blade: { name: "King's Blade",  cost: 2, type: "attack", rarity: "rare",     icon: "👑", dmg: 10, hits: 2, str: 1 },
    stone_skin:  { name: "Stone Skin",    cost: 1, type: "skill",  rarity: "common",   icon: "🪨", block: 7 },
    spark_bolt:  { name: "Spark Bolt",    cost: 0, type: "attack", rarity: "common",   icon: "🔆", dmg: 4 },
  };
  const DRAFT_POOL = Object.keys(CARDS).filter((id) => CARDS[id].rarity !== "starter");

  function cardText(card) {
    const c = card.def, up = card.upgraded, parts = [];
    const num = (v, bonus) => v + (up ? bonus : 0);
    if (c.dmg) parts.push("Deal <b>" + num(c.dmg, 3) + "</b> damage" + (c.hits > 1 ? " <b>" + c.hits + "</b> times" : "") + (c.all ? " to <b>ALL</b> enemies" : "") + ".");
    if (c.bonusLowHp) parts.push("Deal <b>" + num(c.bonusLowHp, 4) + "</b> more if the enemy is below half HP.");
    if (c.grow) parts.push("Each time you play it this combat, it deals <b>" + c.grow + "</b> more.");
    if (c.block) parts.push("Gain <b>" + num(c.block, 3) + "</b> Block.");
    if (c.blockPerTurn) parts.push("At the start of your turn, gain <b>" + num(c.blockPerTurn, 2) + "</b> Block.");
    if (c.drawPerTurn) parts.push("Draw <b>" + c.drawPerTurn + "</b> extra card each turn.");
    if (c.kindlePerTurn) parts.push("Gain <b>" + c.kindlePerTurn + "</b> Kindle each turn.");
    if (c.str) parts.push("Gain <b>" + num(c.str, 1) + "</b> Strength.");
    if (c.weak) parts.push("Apply <b>" + num(c.weak, 1) + "</b> Weak" + (c.all ? " to ALL" : "") + ".");
    if (c.vuln) parts.push("Apply <b>" + num(c.vuln, 1) + "</b> Vulnerable.");
    if (c.burn) parts.push("Apply <b>" + num(c.burn, 1) + "</b> Burn.");
    if (c.poison) parts.push("Apply <b>" + num(c.poison, 2) + "</b> Poison" + (c.all ? " to ALL" : "") + ".");
    if (c.heal) parts.push("Heal <b>" + num(c.heal, 2) + "</b> HP.");
    if (c.energy) parts.push("Gain <b>" + c.energy + "</b> Energy.");
    if (c.draw) parts.push("Draw <b>" + c.draw + "</b> card" + (c.draw > 1 ? "s" : "") + ".");
    if (c.kindle) parts.push("Gain <b>" + c.kindle + "</b> Kindle. 🔥");
    if (c.exhaust) parts.push("<i>Exhaust.</i>");
    return parts.join(" ");
  }
  function makeCard(id, upgraded) { return { id: id, def: CARDS[id], upgraded: !!upgraded, growBonus: 0 }; }
  function cardCost(card) { return Math.max(0, card.def.cost - (card.upgraded && card.def.cost >= 2 ? 0 : 0)); }

  /* ---------------- relics ---------------- */
  const RELICS = {
    ember_heart: { name: "Ember Heart", icon: "❤️‍🔥", text: "Start each combat with 3 Kindle." },
    iron_boots:  { name: "Iron Boots",  icon: "🥾", text: "Start each combat with 6 Block." },
    war_banner:  { name: "War Banner",  icon: "🚩", text: "Start each combat with 1 Strength." },
    lucky_coin:  { name: "Lucky Coin",  icon: "🍀", text: "Enemies drop 50% more gold." },
    vampire_fang:{ name: "Vampire Fang",icon: "🧛", text: "Heal 2 HP after every victory." },
    crystal_orb: { name: "Crystal Orb", icon: "🔮", text: "Draw 1 extra card on turn 1." },
    dragon_scale:{ name: "Dragon Scale",icon: "🐲", text: "Take 1 less damage from every hit." },
    merchant_seal:{ name: "Merchant Seal",icon: "🪙", text: "Shop prices are 25% cheaper." },
    phoenix_feather:{ name: "Phoenix Feather", icon: "🪶", text: "Once per run, revive at 30% HP instead of dying." },
    whetstone:   { name: "Whetstone",   icon: "🗡️", text: "Your first attack each combat deals +6 damage." },
  };

  /* ---------------- enemies ----------------
     moves: [kind, amount, weight] — kind: attack/block/buff/debuff/heal */
  const ENEMIES = {
    slime:   { name: "Gloopy Slime",   art: "slime",   hp: 30, moves: [["attack", 7, 3], ["attack", 10, 2], ["buff", 2, 1]] },
    goblin:  { name: "Sneaky Goblin",  art: "goblin",  hp: 34, moves: [["attack", 8, 3], ["attack", 5, 2], ["debuff", 1, 1]] },
    skeleton:{ name: "Bone Knight",    art: "skeleton",hp: 42, moves: [["attack", 9, 3], ["block", 8, 2], ["attack", 13, 1]] },
    spider:  { name: "Venom Spider",   art: "spider",  hp: 38, moves: [["attack", 6, 2], ["attack", 11, 2], ["debuff", 2, 1]] },
    cultist: { name: "Ash Cultist",    art: "cultist", hp: 44, moves: [["buff", 3, 2], ["attack", 10, 3], ["attack", 14, 1]] },
    golem:   { name: "Stone Golem",    art: "golem",   hp: 62, moves: [["attack", 12, 3], ["block", 12, 2], ["attack", 17, 1]] },
    wraith:  { name: "Dusk Wraith",    art: "wraith",  hp: 48, moves: [["attack", 11, 3], ["debuff", 2, 2], ["attack", 15, 1]] },
    ogre:    { name: "Brute Ogre",     art: "ogre",    hp: 74, moves: [["attack", 14, 3], ["attack", 19, 2], ["buff", 2, 1]], elite: true },
    warlock: { name: "Hex Warlock",    art: "warlock", hp: 66, moves: [["debuff", 2, 2], ["attack", 15, 3], ["heal", 10, 1]], elite: true },
    hydra:   { name: "Twin Hydra",     art: "hydra",   hp: 88, moves: [["attack", 13, 3], ["attack", 18, 2], ["buff", 2, 1]], elite: true },
    dragon:  { name: "THE ASHEN DRAGON", art: "dragon", hp: 148, moves: [["attack", 14, 3], ["attack", 20, 2], ["buff", 3, 1], ["block", 14, 1]], boss: true },
  };
  const NORMAL_POOL = ["slime", "goblin", "skeleton", "spider", "cultist", "golem", "wraith"];
  const ELITE_POOL = ["ogre", "warlock", "hydra"];

  const EVENTS = [
    { icon: "⛲", title: "The Ember Fountain", text: "Warm light bubbles up from a cracked fountain. Drink deep, or bottle the glow?",
      options: [{ label: "Drink — heal 18 HP", apply: (s) => { heal(s, 18); return "You heal 18 HP. The water tastes like cinnamon."; } },
                { label: "Bottle it — gain a random relic", apply: (s) => "You gain " + grantRelic(s) + "." }] },
    { icon: "🧙", title: "The Wandering Smith", text: "An old smith squints at your blade. “I can sharpen one card of yours, free of charge.”",
      options: [{ label: "Sharpen a random card (upgrade)", apply: (s) => upgradeRandom(s) },
                { label: "Sell scrap — gain 60 gold", apply: (s) => { s.gold += 60; return "You gain 60 gold."; } }] },
    { icon: "🗝️", title: "The Locked Vault", text: "A vault door, half-buried. Forcing it will hurt. Walking away costs nothing.",
      options: [{ label: "Force it — lose 8 HP, gain 110 gold", apply: (s) => { s.hp = Math.max(1, s.hp - 8); s.gold += 110; return "Bruised but richer: +110 gold."; } },
                { label: "Walk away — heal 6 HP", apply: (s) => { heal(s, 6); return "You rest a moment and heal 6 HP."; } }] },
    { icon: "🦉", title: "The Oracle Owl", text: "“One card in your deck is holding you back,” hoots the owl. “Shall I take it?”",
      options: [{ label: "Remove a random basic card", apply: (s) => removeBasic(s) },
                { label: "Ask for wisdom — upgrade a card", apply: (s) => upgradeRandom(s) }] },
  ];

  /* ---------------- run state ---------------- */
  function newRun(seed) {
    const rng = makeRng(seed);
    const deck = [];
    for (let i = 0; i < 5; i++) deck.push(makeCard("strike"));
    for (let i = 0; i < 4; i++) deck.push(makeCard("defend"));
    deck.push(makeCard("ember_slash"));
    const s = {
      seed: String(seed), rng: rng, floor: 1, maxFloor: 12,
      hp: 80, maxHp: 80, gold: 99, deck: deck, relics: [], revived: false,
      phase: "combat", combat: null, choices: null, draft: null, shop: null,
      event: null, message: "", stats: { kills: 0, elites: 0, cardsPlayed: 0, damageDealt: 0, goldEarned: 0 },
      log: [],
    };
    startCombat(s, "fight");
    s.log.push("Floor 1 — a foe blocks the castle stairs. Play your glowing cards!");
    return s;
  }
  function heal(s, n) { s.hp = Math.min(s.maxHp, s.hp + n); }
  function hasRelic(s, id) { return s.relics.indexOf(id) >= 0; }
  function grantRelic(s) {
    const pool = Object.keys(RELICS).filter((id) => !hasRelic(s, id));
    if (!pool.length) { s.gold += 50; return "50 gold (you own every relic!)"; }
    const id = pool[Math.floor(s.rng() * pool.length)];
    s.relics.push(id);
    return RELICS[id].icon + " " + RELICS[id].name;
  }
  function upgradeRandom(s) {
    const pool = s.deck.filter((c) => !c.upgraded);
    if (!pool.length) { heal(s, 10); return "Every card is already upgraded — you heal 10 HP instead."; }
    const c = pool[Math.floor(s.rng() * pool.length)];
    c.upgraded = true;
    return c.def.name + " is upgraded to " + c.def.name + "+!";
  }
  function removeBasic(s) {
    const idx = s.deck.findIndex((c) => c.def.rarity === "starter" && c.id !== "ember_slash");
    if (idx < 0) { s.gold += 40; return "No basic cards left — the owl gives you 40 gold."; }
    const removed = s.deck.splice(idx, 1)[0];
    return "The owl flies off with your " + removed.def.name + ". Your deck is leaner now.";
  }
  function shuffle(s, arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(s.rng() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  /* ---------------- combat ---------------- */
  function spawnEnemy(s, id, floorScale) {
    const def = ENEMIES[id];
    const hp = Math.round(def.hp * floorScale);
    return { id: id, def: def, name: def.name, hp: hp, maxHp: hp, block: 0,
             str: 0, weak: 0, vuln: 0, burn: 0, poison: 0, intent: null, elite: !!def.elite, boss: !!def.boss };
  }
  function rollIntent(s, e) {
    const moves = e.def.moves;
    let total = 0; moves.forEach((m) => { total += m[2]; });
    let r = s.rng() * total, chosen = moves[0];
    for (const m of moves) { r -= m[2]; if (r <= 0) { chosen = m; break; } }
    e.intent = { kind: chosen[0], amount: chosen[1] };
    if (e.intent.kind === "attack") {
      e.intent.amount += e.str + Math.floor((s.floor - 1) / 3);
      if (e.weak > 0) e.intent.amount = Math.floor(e.intent.amount * 0.75);
    }
  }
  function startCombat(s, kind) {
    const scale = 1 + (s.floor - 1) * 0.05;
    let foes = [];
    if (kind === "boss") foes = [spawnEnemy(s, "dragon", 1)];
    else if (kind === "elite") foes = [spawnEnemy(s, ELITE_POOL[Math.floor(s.rng() * ELITE_POOL.length)], scale)];
    else if (s.floor >= 4 && s.rng() < 0.4) {
      const a = NORMAL_POOL[Math.floor(s.rng() * NORMAL_POOL.length)];
      let b = NORMAL_POOL[Math.floor(s.rng() * NORMAL_POOL.length)];
      if (b === a) b = "slime";
      foes = [spawnEnemy(s, a, scale * 0.78), spawnEnemy(s, b, scale * 0.78)];
    } else foes = [spawnEnemy(s, NORMAL_POOL[Math.floor(s.rng() * NORMAL_POOL.length)], scale)];
    s.combat = {
      kind: kind, enemies: foes, turn: 1, energy: 3, maxEnergy: 3,
      block: hasRelic(s, "iron_boots") ? 6 : 0,
      str: hasRelic(s, "war_banner") ? 1 : 0, weak: 0,
      kindle: hasRelic(s, "ember_heart") ? 3 : 0, kindleReady: false,
      drawPile: shuffle(s, s.deck.map((c) => makeCard(c.id, c.upgraded))),
      hand: [], discard: [], exhaust: [], powers: [], firstAttackUsed: false,
    };
    foes.forEach((e) => rollIntent(s, e));
    drawCards(s, 5 + (hasRelic(s, "crystal_orb") ? 1 : 0));
    s.phase = "combat";
  }
  function drawCards(s, n) {
    const c = s.combat;
    for (let i = 0; i < n; i++) {
      if (!c.drawPile.length) {
        if (!c.discard.length) break;
        c.drawPile = shuffle(s, c.discard); c.discard = [];
      }
      c.hand.push(c.drawPile.pop());
    }
  }
  function incomingDamage(s) {
    if (!s.combat) return 0;
    return s.combat.enemies.filter((e) => e.hp > 0 && e.intent && e.intent.kind === "attack")
      .reduce((sum, e) => sum + e.intent.amount, 0);
  }
  function damageEnemy(s, e, amount, events) {
    if (e.hp <= 0) return;
    let dmg = amount;
    if (e.vuln > 0) dmg = Math.floor(dmg * 1.5);
    const blocked = Math.min(e.block, dmg);
    e.block -= blocked; dmg -= blocked;
    e.hp -= dmg;
    s.stats.damageDealt += dmg;
    events.push({ type: "hit", target: e.name, amount: dmg, blocked: blocked, killed: e.hp <= 0 });
    if (e.hp <= 0) s.stats.kills++;
  }
  function gainKindle(s, n, events) {
    const c = s.combat;
    c.kindle += n;
    if (c.kindle >= 6 && !c.kindleReady) {
      c.kindleReady = true;
      events.push({ type: "kindleReady" });
    }
  }
  function playCard(s, handIndex, targetIndex) {
    const c = s.combat, events = [];
    if (!c || s.phase !== "combat") return { ok: false, reason: "not in combat", events: events };
    const card = c.hand[handIndex];
    if (!card) return { ok: false, reason: "no such card", events: events };
    const cost = cardCost(card);
    if (cost > c.energy) return { ok: false, reason: "not enough energy", events: events };
    const alive = c.enemies.filter((e) => e.hp > 0);
    let target = c.enemies[targetIndex];
    if (!target || target.hp <= 0) target = alive[0];
    if (!target) return { ok: false, reason: "no target", events: events };

    c.energy -= cost;
    c.hand.splice(handIndex, 1);
    s.stats.cardsPlayed++;
    const d = card.def, up = card.upgraded;
    const targets = d.all ? alive : [target];

    if (d.dmg) {
      let per = d.dmg + (up ? 3 : 0) + c.str + (card.growBonus || 0);
      if (c.weak > 0) per = Math.floor(per * 0.75); /* Weak dulls your blade */
      if (hasRelic(s, "whetstone") && !c.firstAttackUsed) { per += 6; c.firstAttackUsed = true; }
      if (c.kindleReady) {
        per *= 2; c.kindleReady = false; c.kindle = Math.max(0, c.kindle - 6);
        alive.forEach((e) => { e.burn += 2; });
        events.push({ type: "kindleBlast" });
      }
      const hits = d.hits || 1;
      for (let h = 0; h < hits; h++) {
        for (const e of targets) {
          let amt = per;
          if (d.bonusLowHp && e.hp < e.maxHp / 2) amt += d.bonusLowHp + (up ? 4 : 0);
          damageEnemy(s, e, amt, events);
        }
      }
      if (d.grow) card.growBonus = (card.growBonus || 0) + d.grow;
    }
    if (d.block) { c.block += d.block + (up ? 3 : 0); events.push({ type: "block", amount: d.block + (up ? 3 : 0) }); }
    if (d.str) { c.str += d.str + (up ? 1 : 0); events.push({ type: "buff", text: "+" + (d.str + (up ? 1 : 0)) + " Strength" }); }
    if (d.heal) { heal(s, d.heal + (up ? 2 : 0)); events.push({ type: "heal", amount: d.heal + (up ? 2 : 0) }); }
    if (d.energy) c.energy += d.energy;
    if (d.draw) drawCards(s, d.draw);
    if (d.kindle) gainKindle(s, d.kindle, events);
    for (const e of targets) {
      if (d.weak) {
        e.weak += d.weak + (up ? 1 : 0);
        /* weaken the already-telegraphed attack too, so the red pill stays honest */
        if (e.intent && e.intent.kind === "attack") e.intent.amount = Math.floor(e.intent.amount * 0.75);
      }
      if (d.vuln) e.vuln += d.vuln + (up ? 1 : 0);
      if (d.burn) e.burn += d.burn + (up ? 1 : 0);
      if (d.poison) e.poison += d.poison + (up ? 2 : 0);
    }
    gainKindle(s, 1, events); /* every card played kindles the flame */

    if (d.type === "power") c.powers.push(card);
    else if (d.exhaust) c.exhaust.push(card);
    else c.discard.push(card);

    checkCombatEnd(s, events);
    return { ok: true, events: events, card: card };
  }
  function checkCombatEnd(s, events) {
    const c = s.combat;
    if (!c) return false;
    if (s.hp <= 0) {
      if (hasRelic(s, "phoenix_feather") && !s.revived) {
        s.revived = true; s.hp = Math.ceil(s.maxHp * 0.3);
        events.push({ type: "revive" });
        return false;
      }
      s.phase = "summary"; s.won = false;
      events.push({ type: "defeat" });
      return true;
    }
    if (c.enemies.every((e) => e.hp <= 0)) {
      let gold = c.kind === "boss" ? 200 : c.kind === "elite" ? 65 + Math.floor(s.rng() * 30) : 18 + Math.floor(s.rng() * 18);
      if (hasRelic(s, "lucky_coin")) gold = Math.floor(gold * 1.5);
      s.gold += gold; s.stats.goldEarned += gold;
      if (c.kind === "elite") s.stats.elites++;
      if (hasRelic(s, "vampire_fang")) heal(s, 2);
      events.push({ type: "victory", gold: gold, kind: c.kind });
      if (c.kind === "boss") { s.phase = "summary"; s.won = true; }
      else {
        s.draft = rollDraft(s, c.kind === "elite");
        s.pendingRelic = c.kind === "elite" ? grantRelic(s) : null;
        s.phase = "draft";
      }
      return true;
    }
    return false;
  }
  function endTurn(s) {
    const c = s.combat, events = [];
    if (!c || s.phase !== "combat") return { ok: false, events: events };
    c.discard.push.apply(c.discard, c.hand); c.hand = [];
    for (const e of c.enemies) {
      if (e.hp <= 0) continue;
      if (e.burn > 0) { damageEnemy(s, e, e.burn, events); events.push({ type: "burn", target: e.name, amount: e.burn }); e.burn = Math.max(0, e.burn - 1); }
      if (e.hp > 0 && e.poison > 0) { e.hp -= e.poison; s.stats.damageDealt += e.poison; events.push({ type: "poison", target: e.name, amount: e.poison }); e.poison--; if (e.hp <= 0) s.stats.kills++; }
    }
    if (checkCombatEnd(s, events)) return { ok: true, events: events };
    for (const e of c.enemies) {
      if (e.hp <= 0 || !e.intent) continue;
      const it = e.intent;
      if (it.kind === "attack") {
        let dmg = it.amount;
        if (hasRelic(s, "dragon_scale")) dmg = Math.max(0, dmg - 1);
        const blocked = Math.min(c.block, dmg);
        c.block -= blocked; dmg -= blocked; s.hp -= dmg;
        events.push({ type: "playerHit", source: e.name, amount: dmg, blocked: blocked });
      } else if (it.kind === "block") { e.block += it.amount; events.push({ type: "enemyBlock", target: e.name, amount: it.amount }); }
      else if (it.kind === "buff") { e.str += it.amount; events.push({ type: "enemyBuff", target: e.name, amount: it.amount }); }
      else if (it.kind === "debuff") { c.weak += it.amount; events.push({ type: "playerWeak", source: e.name, amount: it.amount }); }
      else if (it.kind === "heal") { e.hp = Math.min(e.maxHp, e.hp + it.amount); events.push({ type: "enemyHeal", target: e.name, amount: it.amount }); }
      if (s.hp <= 0) break;
    }
    if (checkCombatEnd(s, events)) return { ok: true, events: events };
    /* new player turn */
    c.turn++;
    c.energy = c.maxEnergy;
    c.block = 0;
    let extraDraw = 0;
    for (const p of c.powers) {
      if (p.def.blockPerTurn) c.block += p.def.blockPerTurn + (p.upgraded ? 2 : 0);
      if (p.def.drawPerTurn) extraDraw += p.def.drawPerTurn;
      if (p.def.kindlePerTurn) gainKindle(s, p.def.kindlePerTurn, events);
    }
    if (c.weak > 0) c.weak--; /* Weak fades after it dulls one of your turns */
    for (const e of c.enemies) {
      e.block = 0;
      if (e.weak > 0) e.weak--;
      if (e.vuln > 0) e.vuln--;
      if (e.hp > 0) rollIntent(s, e);
    }
    drawCards(s, 5 + extraDraw);
    events.push({ type: "newTurn", turn: c.turn });
    return { ok: true, events: events };
  }

  /* ---------------- rewards & path choices ---------------- */
  function rollDraft(s, elite) {
    const picks = [], used = {};
    for (let i = 0; i < 3; i++) {
      const roll = s.rng();
      const rarity = elite ? (roll < 0.35 ? "rare" : roll < 0.75 ? "uncommon" : "common")
                           : (roll < 0.08 ? "rare" : roll < 0.42 ? "uncommon" : "common");
      let pool = DRAFT_POOL.filter((id) => CARDS[id].rarity === rarity && !used[id]);
      if (!pool.length) pool = DRAFT_POOL.filter((id) => !used[id]);
      const id = pool[Math.floor(s.rng() * pool.length)];
      used[id] = true;
      picks.push(makeCard(id, s.rng() < 0.12));
    }
    return picks;
  }
  function takeDraft(s, index) {
    if (s.phase !== "draft") return null;
    let taken = null;
    if (index >= 0 && s.draft[index]) { taken = s.draft[index]; s.deck.push(makeCard(taken.id, taken.upgraded)); }
    s.draft = null; s.pendingRelic = null;
    advanceFloor(s);
    return taken;
  }
  function advanceFloor(s) {
    s.floor++;
    if (s.floor >= s.maxFloor) { s.floor = s.maxFloor; s.choices = [{ kind: "boss" }]; s.phase = "map"; return; }
    s.choices = rollChoices(s);
    s.phase = "map";
  }
  function rollChoices(s) {
    const kinds = ["fight", "fight", "elite", "rest", "shop", "event", "treasure"];
    const picks = [], used = {};
    while (picks.length < 3) {
      const k = kinds[Math.floor(s.rng() * kinds.length)];
      if (k === "elite" && s.floor < 3) continue;
      if (used[k] && k !== "fight") continue;
      used[k] = true;
      picks.push({ kind: k });
    }
    if (!picks.some((p) => p.kind === "fight" || p.kind === "elite")) picks[0] = { kind: "fight" };
    return picks;
  }
  function choosePath(s, index) {
    if (s.phase !== "map" || !s.choices[index]) return null;
    const kind = s.choices[index].kind;
    s.choices = null;
    if (kind === "fight" || kind === "elite" || kind === "boss") { startCombat(s, kind); return kind; }
    if (kind === "rest") { s.phase = "rest"; return kind; }
    if (kind === "shop") { s.shop = rollShop(s); s.phase = "shop"; return kind; }
    if (kind === "event") { s.event = EVENTS[Math.floor(s.rng() * EVENTS.length)]; s.phase = "event"; return kind; }
    if (kind === "treasure") { s.treasureRelic = grantRelic(s); s.phase = "treasure"; return kind; }
    return kind;
  }
  function rollShop(s) {
    const discount = hasRelic(s, "merchant_seal") ? 0.75 : 1;
    const cards = rollDraft(s, false).map((card) => ({
      card: card, sold: false,
      price: Math.round((card.def.rarity === "rare" ? 150 : card.def.rarity === "uncommon" ? 85 : 50) * discount),
    }));
    const relicPool = Object.keys(RELICS).filter((id) => !hasRelic(s, id));
    const relicId = relicPool.length ? relicPool[Math.floor(s.rng() * relicPool.length)] : null;
    return { cards: cards, relicId: relicId, relicPrice: Math.round(160 * discount), relicSold: false,
             removePrice: Math.round(75 * discount), removed: false };
  }
  function buyCard(s, index) {
    const item = s.shop && s.shop.cards[index];
    if (!item || item.sold || s.gold < item.price) return false;
    s.gold -= item.price; item.sold = true;
    s.deck.push(makeCard(item.card.id, item.card.upgraded));
    return true;
  }
  function buyRelic(s) {
    if (!s.shop || !s.shop.relicId || s.shop.relicSold || s.gold < s.shop.relicPrice) return false;
    s.gold -= s.shop.relicPrice; s.shop.relicSold = true;
    s.relics.push(s.shop.relicId);
    return true;
  }
  function buyRemoval(s) {
    if (!s.shop || s.shop.removed || s.gold < s.shop.removePrice) return false;
    const before = s.deck.length;
    removeBasic(s);
    if (s.deck.length === before) return false;
    s.gold -= s.shop.removePrice; s.shop.removed = true;
    return true;
  }
  function restChoice(s, what) {
    if (s.phase !== "rest") return "";
    let msg = "";
    if (what === "heal") { const n = Math.ceil(s.maxHp * 0.3); heal(s, n); msg = "You rest by the fire and heal " + n + " HP."; }
    else msg = upgradeRandom(s);
    advanceFloor(s);
    return msg;
  }
  function eventChoice(s, index) {
    if (s.phase !== "event" || !s.event.options[index]) return "";
    const msg = s.event.options[index].apply(s);
    s.event = null;
    advanceFloor(s);
    return msg;
  }
  function leaveShop(s) { if (s.phase === "shop") { s.shop = null; advanceFloor(s); } }
  function leaveTreasure(s) { if (s.phase === "treasure") { s.treasureRelic = null; advanceFloor(s); } }
  function score(s) {
    return (s.floor - 1) * 100 + s.stats.kills * 25 + s.stats.elites * 150 +
           s.deck.length * 5 + s.relics.length * 40 + Math.max(0, s.hp) * 2 + (s.won ? 1000 : 0);
  }

  const api = { CARDS, RELICS, ENEMIES, EVENTS, makeRng, makeCard, cardText, cardCost,
                newRun, playCard, endTurn, incomingDamage, takeDraft, choosePath,
                buyCard, buyRelic, buyRemoval, restChoice, eventChoice, leaveShop,
                leaveTreasure, score, hasRelic };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.EmberEngine = api;
})(typeof window !== "undefined" ? window : globalThis);
