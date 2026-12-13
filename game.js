/* EMBERBLADE — UI layer. All rules live in engine.js; this file draws and listens. */
(function () {
  "use strict";
  const E = window.EmberEngine;
  const $ = (id) => document.getElementById(id);
  let seed = new URLSearchParams(location.search).get("seed") ||
             Math.random().toString(36).slice(2, 8).toUpperCase();
  let s = E.newRun(seed);
  let selectedCard = -1;
  let soundOn = true;
  let audioCtx = null;

  /* ---------- tiny synthesized sound effects (no audio files) ---------- */
  function beep(freq, dur, type, vol) {
    if (!soundOn) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = type || "square"; o.frequency.value = freq;
      g.gain.setValueAtTime(vol || 0.06, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + (dur || 0.12));
      o.connect(g); g.connect(audioCtx.destination);
      o.start(); o.stop(audioCtx.currentTime + (dur || 0.12));
    } catch (err) { /* sound is optional */ }
  }
  const sfx = {
    hit: () => { beep(160, 0.12, "sawtooth", 0.09); beep(90, 0.16, "square", 0.07); },
    block: () => beep(420, 0.1, "triangle", 0.08),
    heal: () => { beep(620, 0.12, "sine", 0.08); setTimeout(() => beep(880, 0.16, "sine", 0.08), 90); },
    gold: () => { beep(990, 0.09, "square", 0.05); setTimeout(() => beep(1320, 0.14, "square", 0.05), 70); },
    hurt: () => beep(120, 0.2, "sawtooth", 0.1),
    kindle: () => { beep(520, 0.1, "triangle", 0.08); setTimeout(() => beep(1040, 0.2, "triangle", 0.09), 80); },
    win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.22, "triangle", 0.09), i * 130)),
    lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => beep(f, 0.26, "triangle", 0.09), i * 160)),
    click: () => beep(700, 0.05, "square", 0.04),
  };

  /* ---------- original SVG fighter art (bold shapes, readable small) ---------- */
  function art(kind) {
    const eye = (x, y, r) => '<circle cx="' + x + '" cy="' + y + '" r="' + (r || 7) + '" fill="#fff"/><circle cx="' + x + '" cy="' + y + '" r="' + ((r || 7) / 2) + '" fill="#2a1408"/>';
    const arts = {
      hero: '<path d="M100 18 L128 60 L72 60 Z" fill="#ffb703" stroke="#2a1408" stroke-width="5"/><rect x="66" y="58" width="68" height="58" rx="16" fill="#e8ecf4" stroke="#2a1408" stroke-width="5"/><rect x="66" y="86" width="68" height="12" fill="#2a1408"/>' + eye(86, 92, 6) + eye(114, 92, 6) + '<path d="M58 122 L142 122 L152 196 L48 196 Z" fill="#1d7fd1" stroke="#2a1408" stroke-width="5"/><path d="M100 128 L116 158 L100 188 L84 158 Z" fill="#fb8500" stroke="#2a1408" stroke-width="4"/><path d="M146 108 L188 44 L196 52 L160 124 Z" fill="#e63946" stroke="#2a1408" stroke-width="5"/><circle cx="52" cy="150" r="30" fill="#ffb703" stroke="#2a1408" stroke-width="5"/><path d="M52 128 L66 150 L52 172 L38 150 Z" fill="#e63946"/>',
      slime: '<path d="M30 180 Q26 90 100 62 Q174 90 170 180 Q100 198 30 180Z" fill="#52d273" stroke="#2a1408" stroke-width="5"/><circle cx="72" cy="96" r="13" fill="#b7f4c7"/>' + eye(76, 132, 10) + eye(124, 132, 10) + '<path d="M82 162 Q100 150 118 162" stroke="#2a1408" stroke-width="6" fill="none" stroke-linecap="round"/>',
      goblin: '<path d="M58 84 L14 58 L40 108Z" fill="#7ac74f" stroke="#2a1408" stroke-width="5"/><path d="M142 84 L186 58 L160 108Z" fill="#7ac74f" stroke="#2a1408" stroke-width="5"/><circle cx="100" cy="104" r="52" fill="#95d95e" stroke="#2a1408" stroke-width="5"/>' + eye(80, 96, 9) + eye(120, 96, 9) + '<path d="M74 136 Q100 152 126 136 L118 148 L108 138 L98 150 L88 138 L80 148Z" fill="#fff" stroke="#2a1408" stroke-width="4"/><path d="M64 196 L76 154 L124 154 L136 196Z" fill="#8a5a2b" stroke="#2a1408" stroke-width="5"/><path d="M140 160 L182 116 L190 124 L152 172Z" fill="#cfd8dc" stroke="#2a1408" stroke-width="4"/>',
      skeleton: '<circle cx="100" cy="88" r="54" fill="#f4f1de" stroke="#2a1408" stroke-width="5"/><circle cx="78" cy="88" r="14" fill="#2a1408"/><circle cx="122" cy="88" r="14" fill="#2a1408"/><circle cx="78" cy="88" r="5" fill="#e63946"/><circle cx="122" cy="88" r="5" fill="#e63946"/><path d="M100 104 L92 120 L108 120Z" fill="#2a1408"/><rect x="74" y="128" width="52" height="16" rx="6" fill="#f4f1de" stroke="#2a1408" stroke-width="4"/><path d="M86 128 V144 M100 128 V144 M114 128 V144" stroke="#2a1408" stroke-width="4"/><path d="M62 196 L74 150 L126 150 L138 196Z" fill="#3d405b" stroke="#2a1408" stroke-width="5"/><path d="M146 150 L186 92 L194 100 L158 162Z" fill="#cfd8dc" stroke="#2a1408" stroke-width="4"/>',
      spider: '<g stroke="#2a1408" stroke-width="9" stroke-linecap="round"><path d="M62 110 L18 78"/><path d="M58 138 L12 138"/><path d="M62 164 L22 194"/><path d="M138 110 L182 78"/><path d="M142 138 L188 138"/><path d="M138 164 L178 194"/></g><ellipse cx="100" cy="138" rx="52" ry="48" fill="#5a189a" stroke="#2a1408" stroke-width="5"/><path d="M100 96 L114 124 L100 152 L86 124Z" fill="#e63946"/>' + eye(82, 120, 8) + eye(118, 120, 8) + '<path d="M84 156 L92 174 L100 158 L108 174 L116 156" fill="#fff" stroke="#2a1408" stroke-width="3"/>',
      cultist: '<path d="M100 16 L152 108 L48 108Z" fill="#7f1d1d" stroke="#2a1408" stroke-width="5"/><circle cx="100" cy="112" r="40" fill="#3d1530" stroke="#2a1408" stroke-width="5"/><circle cx="84" cy="108" r="7" fill="#ffb703"/><circle cx="116" cy="108" r="7" fill="#ffb703"/><path d="M52 196 L66 148 L134 148 L148 196Z" fill="#9d0208" stroke="#2a1408" stroke-width="5"/><circle cx="100" cy="172" r="13" fill="#fb8500" stroke="#2a1408" stroke-width="4"/>',
      golem: '<rect x="46" y="66" width="108" height="96" rx="22" fill="#8d99ae" stroke="#2a1408" stroke-width="5"/><rect x="66" y="26" width="68" height="52" rx="14" fill="#a8b6c8" stroke="#2a1408" stroke-width="5"/><circle cx="86" cy="52" r="7" fill="#ffb703"/><circle cx="114" cy="52" r="7" fill="#ffb703"/><path d="M80 96 L120 96 L112 122 L88 122Z" fill="#2a1408"/><circle cx="100" cy="142" r="15" fill="#fb8500" stroke="#2a1408" stroke-width="4"/><rect x="14" y="84" width="36" height="86" rx="16" fill="#8d99ae" stroke="#2a1408" stroke-width="5"/><rect x="150" y="84" width="36" height="86" rx="16" fill="#8d99ae" stroke="#2a1408" stroke-width="5"/>',
      wraith: '<path d="M52 196 L52 104 Q52 40 100 40 Q148 40 148 104 L148 196 L128 172 L110 196 L94 172 L76 196 L64 174Z" fill="#4361ee" stroke="#2a1408" stroke-width="5" opacity="0.94"/><circle cx="80" cy="102" r="11" fill="#caf0f8"/><circle cx="120" cy="102" r="11" fill="#caf0f8"/><ellipse cx="100" cy="140" rx="13" ry="19" fill="#2a1408"/>',
      ogre: '<circle cx="100" cy="96" r="56" fill="#e07a5f" stroke="#2a1408" stroke-width="5"/>' + eye(78, 88, 9) + eye(122, 88, 9) + '<path d="M70 132 Q100 146 130 132 L122 118 L112 134 L100 120 L88 134 L78 118Z" fill="#fff" stroke="#2a1408" stroke-width="4"/><path d="M46 196 L60 148 L140 148 L154 196Z" fill="#6d4c2f" stroke="#2a1408" stroke-width="5"/><path d="M150 150 L188 70 L198 78 L166 162Z" fill="#8a5a2b" stroke="#2a1408" stroke-width="5"/><circle cx="190" cy="66" r="17" fill="#6d4c2f" stroke="#2a1408" stroke-width="4"/>',
      warlock: '<path d="M100 8 L140 76 L60 76Z" fill="#3a0ca3" stroke="#2a1408" stroke-width="5"/><ellipse cx="100" cy="80" rx="62" ry="13" fill="#3a0ca3" stroke="#2a1408" stroke-width="5"/><circle cx="100" cy="116" r="38" fill="#ffd6a5" stroke="#2a1408" stroke-width="5"/>' + eye(86, 110, 7) + eye(114, 110, 7) + '<path d="M76 140 Q100 196 124 140 L114 136 Q100 158 86 136Z" fill="#e8ecf4" stroke="#2a1408" stroke-width="4"/><path d="M158 196 L166 84" stroke="#8a5a2b" stroke-width="9" stroke-linecap="round"/><circle cx="168" cy="72" r="16" fill="#b5179e" stroke="#2a1408" stroke-width="4"/>',
      hydra: '<path d="M62 196 Q50 120 66 84" stroke="#2a9d5c" stroke-width="30" fill="none" stroke-linecap="round"/><path d="M138 196 Q150 120 134 84" stroke="#2a9d5c" stroke-width="30" fill="none" stroke-linecap="round"/><ellipse cx="64" cy="70" rx="34" ry="27" fill="#52d273" stroke="#2a1408" stroke-width="5"/><ellipse cx="136" cy="70" rx="34" ry="27" fill="#52d273" stroke="#2a1408" stroke-width="5"/>' + eye(54, 62, 7) + eye(126, 62, 7) + '<path d="M36 84 L52 74 L60 88 L72 76 L84 88" fill="#fff" stroke="#2a1408" stroke-width="3"/><path d="M108 84 L124 74 L132 88 L144 76 L156 88" fill="#fff" stroke="#2a1408" stroke-width="3"/><ellipse cx="100" cy="182" rx="58" ry="22" fill="#1b6e40" stroke="#2a1408" stroke-width="5"/>',
      dragon: '<path d="M46 96 Q6 40 30 14 Q72 44 88 84Z" fill="#9d0208" stroke="#2a1408" stroke-width="5"/><path d="M154 96 Q194 40 170 14 Q128 44 112 84Z" fill="#9d0208" stroke="#2a1408" stroke-width="5"/><ellipse cx="100" cy="138" rx="56" ry="58" fill="#d00000" stroke="#2a1408" stroke-width="5"/><path d="M74 118 Q100 196 126 118 Q100 140 74 118Z" fill="#ffba08" stroke="#2a1408" stroke-width="4"/><circle cx="100" cy="66" r="42" fill="#e5383b" stroke="#2a1408" stroke-width="5"/><path d="M70 40 L54 10 L84 28Z" fill="#ffba08" stroke="#2a1408" stroke-width="4"/><path d="M130 40 L146 10 L116 28Z" fill="#ffba08" stroke="#2a1408" stroke-width="4"/><circle cx="84" cy="60" r="8" fill="#ffba08"/><circle cx="116" cy="60" r="8" fill="#ffba08"/><circle cx="84" cy="60" r="3.5" fill="#2a1408"/><circle cx="116" cy="60" r="3.5" fill="#2a1408"/><path d="M72 92 Q100 108 128 92 L120 104 L110 94 L100 106 L90 94 L80 104Z" fill="#fff" stroke="#2a1408" stroke-width="3"/><path d="M92 84 Q100 76 108 84" stroke="#2a1408" stroke-width="4" fill="none"/>',
    };
    return '<svg viewBox="0 0 200 200" role="img" aria-label="' + kind + '">' + (arts[kind] || arts.slime) + "</svg>";
  }

  /* ---------- helpers ---------- */
  function esc(t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
  function log(msg) { $("log").textContent = msg; }
  function floater(text, cls, xPct) {
    const el = document.createElement("div");
    el.className = "floater " + (cls || "");
    el.textContent = text;
    el.style.left = (xPct || 62) + "%";
    el.style.top = "30%";
    $("floaters").appendChild(el);
    setTimeout(() => el.remove(), 1100);
  }
  function intentLabel(e) {
    const it = e.intent;
    if (!it) return "";
    if (it.kind === "attack") return { cls: "", text: "⚔️ Attacks for " + it.amount };
    if (it.kind === "block") return { cls: "block", text: "🛡️ Gains " + it.amount + " Block" };
    if (it.kind === "buff") return { cls: "buff", text: "💪 Gains +" + it.amount + " Strength" };
    if (it.kind === "debuff") return { cls: "debuff", text: "🌫️ Weakens you" };
    return { cls: "buff", text: "💚 Heals " + it.amount };
  }
  function statusChips(o, isHero) {
    const chips = [];
    if (o.block > 0) chips.push('<span class="chip block">🛡️ Block ' + o.block + "</span>");
    if (o.str > 0) chips.push('<span class="chip str">💪 Strength +' + o.str + "</span>");
    if (o.weak > 0) chips.push('<span class="chip weak">🌫️ Weak ' + o.weak + "</span>");
    if (!isHero && o.vuln > 0) chips.push('<span class="chip vuln">🎯 Vulnerable ' + o.vuln + "</span>");
    if (!isHero && o.burn > 0) chips.push('<span class="chip burn">🔥 Burn ' + o.burn + "</span>");
    if (!isHero && o.poison > 0) chips.push('<span class="chip poison">🐍 Poison ' + o.poison + "</span>");
    return chips.join("");
  }
  function cardHTML(card, opts) {
    opts = opts || {};
    const d = card.def;
    return '<div class="card rarity-' + d.rarity + (opts.cls ? " " + opts.cls : "") + '"' +
      (opts.attrs || "") + ">" +
      '<div class="cost">' + E.cardCost(card) + "</div>" +
      (opts.lethal ? '<div class="lethal">LETHAL!</div>' : "") +
      '<div class="cname">' + esc(d.name) + (card.upgraded ? "+" : "") + "</div>" +
      '<div class="cicon">' + d.icon + "</div>" +
      '<div class="ctype ' + d.type + '">' + d.type.toUpperCase() + "</div>" +
      '<div class="ctext">' + E.cardText(card) + "</div>" +
      (opts.key ? '<div class="key">[' + opts.key + "]</div>" : "") +
      "</div>";
  }

  /* ---------- render ---------- */
  function renderTop() {
    $("stat-hp").innerHTML = "❤ <b>" + Math.max(0, s.hp) + "/" + s.maxHp + "</b>";
    $("stat-gold").innerHTML = "🪙 <b>" + s.gold + "</b>";
    $("stat-floor").innerHTML = "🏰 Floor <b>" + s.floor + "/" + s.maxFloor + "</b>";
    $("stat-deck").innerHTML = "🂠 Deck <b>" + s.deck.length + "</b>";
    $("stat-seed").innerHTML = "🌱 <b>" + esc(s.seed) + "</b>";
    $("relic-bar").innerHTML = s.relics.map((id) =>
      '<span class="relic-chip" title="' + esc(E.RELICS[id].name + " — " + E.RELICS[id].text) + '">' + E.RELICS[id].icon + "</span>").join("");
  }
  function renderCombat() {
    const c = s.combat;
    $("combat").classList.remove("hidden");
    $("screen").classList.add("hidden");
    const incoming = E.incomingDamage(s);
    const banner = $("incoming");
    if (incoming > 0) {
      const net = Math.max(0, incoming - c.block);
      banner.className = net === 0 ? "safe" : "";
      banner.textContent = net === 0
        ? "✅ Incoming " + incoming + " · your Block " + c.block + " covers it all!"
        : "⚠️ Incoming " + incoming + " damage · Block " + c.block + " · you would lose " + net + " HP";
    } else {
      banner.className = "safe";
      banner.textContent = "✅ No attack incoming this turn — go all-out!";
    }
    $("hero-art").innerHTML = art("hero");
    $("hero-hp-fill").style.width = Math.max(0, (s.hp / s.maxHp) * 100) + "%";
    $("hero-hp-text").textContent = "❤ " + Math.max(0, s.hp) + " / " + s.maxHp;
    $("hero-status").innerHTML = statusChips(c, true);
    let pips = "";
    for (let i = 0; i < 6; i++) pips += '<span class="pip' + (i < Math.min(6, c.kindle) ? " lit" : "") + '"></span>';
    $("kindle-pips").innerHTML = pips;
    $("kindle-wrap").className = c.kindleReady ? "ready" : "";
    $("kindle-label").textContent = c.kindleReady ? "🔥 KINDLE READY! Next attack ×2" : "🔥 KINDLE " + Math.min(6, c.kindle) + "/6";

    $("enemy-side").innerHTML = c.enemies.map((e, i) => {
      const it = intentLabel(e);
      return '<div class="enemy' + (e.boss ? " boss" : "") + (e.hp <= 0 ? " dead" : " targetable") + '" data-enemy="' + i + '">' +
        (e.hp > 0 ? '<div class="intent ' + it.cls + '">' + it.text + "</div>" : '<div class="intent debuff">💀 Defeated</div>') +
        '<div class="fighter-art">' + art(e.def.art) + "</div>" +
        '<div class="fighter-name">' + (e.elite ? "⭐ ELITE · " : "") + esc(e.name) + "</div>" +
        '<div class="hpbar"><div style="width:' + Math.max(0, (e.hp / e.maxHp) * 100) + '%"></div><span>❤ ' + Math.max(0, e.hp) + " / " + e.maxHp + "</span></div>" +
        '<div class="status-row">' + statusChips(e, false) + "</div></div>";
    }).join("");

    $("energy-text").textContent = c.energy + "/" + c.maxEnergy;
    $("draw-count").textContent = c.drawPile.length;
    $("discard-count").textContent = c.discard.length;
    const weakest = Math.min.apply(null, c.enemies.filter((e) => e.hp > 0).map((e) => e.hp).concat([9999]));
    $("hand").innerHTML = c.hand.map((card, i) => {
      const playable = E.cardCost(card) <= c.energy;
      const dmg = card.def.dmg ? (card.def.dmg + (card.upgraded ? 3 : 0) + c.str) * (card.def.hits || 1) * (c.kindleReady ? 2 : 1) : 0;
      return cardHTML(card, {
        cls: (playable ? "playable" : "unplayable") + (i === selectedCard ? " selected" : ""),
        attrs: ' data-hand="' + i + '" title="Click to play"',
        key: i + 1, lethal: dmg >= weakest && dmg > 0,
      });
    }).join("") || '<div style="font-size:20px;font-weight:800;color:#fff;text-shadow:1px 1px 0 #7f1d1d;align-self:center">No cards left — END TURN ▶</div>';
    $("hint").textContent = selectedCard >= 0
      ? "🎯 Now click the enemy you want to hit!"
      : "👉 Click a glowing card to play it. Block the red intent, then strike. Keys 1–5 play cards, E ends your turn.";
    bindCombat();
  }
  function mapTrack() {
    let html = '<div class="map-track">';
    for (let f = 1; f <= s.maxFloor; f++) {
      if (f > 1) html += '<span class="map-line"></span>';
      const cls = f < s.floor ? "done" : f === s.floor ? "now" : f === s.maxFloor ? "boss" : "";
      html += '<span class="map-dot ' + cls + '">' + (f === s.maxFloor ? "🐉" : f < s.floor ? "✓" : f) + "</span>";
    }
    return html + "</div>";
  }
  const PATH_INFO = {
    fight:  { icon: "⚔️", title: "Battle", text: "A foe blocks the stairs. Win gold and draft a new card.", tag: "FIGHT" },
    elite:  { icon: "⭐", title: "ELITE Battle", text: "A much tougher foe — but it guards a powerful relic.", tag: "ELITE · RELIC" },
    rest:   { icon: "🔥", title: "Campfire", text: "Rest and heal 30% HP, or upgrade one of your cards.", tag: "REST" },
    shop:   { icon: "🛒", title: "Merchant", text: "Spend gold on cards, a relic, or removing a weak card.", tag: "SHOP" },
    event:  { icon: "❓", title: "Mystery", text: "Something strange glimmers ahead. Risk and reward…", tag: "EVENT" },
    treasure:{ icon: "💎", title: "Treasure", text: "A glowing chest! A free relic waits inside.", tag: "TREASURE" },
    boss:   { icon: "🐉", title: "THE ASHEN DRAGON", text: "The final floor. Slay the dragon and free the castle!", tag: "FINAL BOSS" },
  };
  function showScreen(html) {
    $("combat").classList.add("hidden");
    const scr = $("screen");
    scr.classList.remove("hidden");
    scr.innerHTML = html;
  }
  function renderScreen() {
    if (s.phase === "draft") {
      showScreen("<h1>🏆 Victory!</h1><h2>" + (s.pendingRelic ? "The elite drops " + esc(s.pendingRelic) + "! " : "") +
        "Choose 1 card to add to your deck — or skip to keep it lean.</h2>" +
        '<div class="draft-row">' + s.draft.map((card, i) =>
          cardHTML(card, { attrs: ' data-draft="' + i + '"' })).join("") + "</div>" +
        '<button class="big-btn" id="btn-skip">Skip — take no card</button>');
      document.querySelectorAll("[data-draft]").forEach((el) => el.addEventListener("click", () => {
        const taken = E.takeDraft(s, Number(el.dataset.draft));
        sfx.gold(); log(taken ? "Added " + taken.def.name + " to your deck." : "");
        render();
      }));
      $("btn-skip").addEventListener("click", () => { E.takeDraft(s, -1); render(); });
    } else if (s.phase === "map") {
      showScreen("<h1>🏰 Floor " + s.floor + " of " + s.maxFloor + "</h1>" + mapTrack() +
        "<h2>Choose your path up the castle. Every floor, the foes hit harder.</h2>" +
        '<div class="choice-row">' + s.choices.map((ch, i) => {
          const info = PATH_INFO[ch.kind];
          return '<button class="choice" data-path="' + i + '"><div class="big-icon">' + info.icon + "</div><h3>" +
            info.title + "</h3><p>" + info.text + '</p><span class="tag ' + ch.kind + '">' + info.tag + "</span></button>";
        }).join("") + "</div>");
      document.querySelectorAll("[data-path]").forEach((el) => el.addEventListener("click", () => {
        sfx.click(); E.choosePath(s, Number(el.dataset.path)); render();
      }));
    } else if (s.phase === "rest") {
      showScreen('<h1>🔥 Campfire</h1><h2>The fire crackles. Your HP is ' + s.hp + "/" + s.maxHp + ". What do you do?</h2>" +
        '<div class="choice-row">' +
        '<button class="choice" id="rest-heal"><div class="big-icon">💚</div><h3>Rest</h3><p>Heal ' + Math.ceil(s.maxHp * 0.3) + ' HP.</p><span class="tag rest">HEAL</span></button>' +
        '<button class="choice" id="rest-upgrade"><div class="big-icon">🔨</div><h3>Sharpen</h3><p>Upgrade a random card in your deck (+).</p><span class="tag shop">UPGRADE</span></button></div>');
      $("rest-heal").addEventListener("click", () => { log(E.restChoice(s, "heal")); sfx.heal(); render(); });
      $("rest-upgrade").addEventListener("click", () => { log(E.restChoice(s, "upgrade")); sfx.gold(); render(); });
    } else if (s.phase === "shop") {
      const shop = s.shop;
      showScreen('<h1>🛒 The Merchant</h1><h2>“Fine cards, brave knight!” You have 🪙 ' + s.gold + " gold.</h2>" +
        '<div class="draft-row">' + shop.cards.map((item, i) =>
          '<div>' + cardHTML(item.card, { cls: item.sold ? "unplayable" : "playable", attrs: ' data-buy="' + i + '"' }) +
          '<div style="font-size:20px;font-weight:900;color:#fff;text-shadow:1px 1px 0 #7f1d1d;margin-top:8px">' +
          (item.sold ? "SOLD" : "🪙 " + item.price) + "</div></div>").join("") + "</div>" +
        '<div class="choice-row">' +
        (shop.relicId ? '<button class="choice" id="buy-relic" ' + (shop.relicSold || s.gold < shop.relicPrice ? "disabled" : "") +
          '><div class="big-icon">' + E.RELICS[shop.relicId].icon + "</div><h3>" + esc(E.RELICS[shop.relicId].name) +
          "</h3><p>" + esc(E.RELICS[shop.relicId].text) + '</p><span class="tag treasure">' +
          (shop.relicSold ? "SOLD" : "🪙 " + shop.relicPrice) + "</span></button>" : "") +
        '<button class="choice" id="buy-remove" ' + (shop.removed || s.gold < shop.removePrice ? "disabled" : "") +
        '><div class="big-icon">🗑️</div><h3>Remove a Card</h3><p>The merchant takes one basic card off your hands.</p><span class="tag event">' +
        (shop.removed ? "DONE" : "🪙 " + shop.removePrice) + "</span></button></div>" +
        '<button class="big-btn green" id="btn-leave-shop">Leave shop ▶</button>');
      document.querySelectorAll("[data-buy]").forEach((el) => el.addEventListener("click", () => {
        if (E.buyCard(s, Number(el.dataset.buy))) { sfx.gold(); log("Card added to your deck."); }
        render();
      }));
      const rb = $("buy-relic");
      if (rb) rb.addEventListener("click", () => { if (E.buyRelic(s)) sfx.gold(); render(); });
      $("buy-remove").addEventListener("click", () => { if (E.buyRemoval(s)) sfx.click(); render(); });
      $("btn-leave-shop").addEventListener("click", () => { E.leaveShop(s); render(); });
    } else if (s.phase === "event") {
      showScreen("<h1>" + s.event.icon + " " + esc(s.event.title) + "</h1><h2>" + esc(s.event.text) + "</h2>" +
        '<div class="choice-row">' + s.event.options.map((opt, i) =>
          '<button class="choice" data-event="' + i + '"><div class="big-icon">' + s.event.icon + "</div><h3>" +
          esc(opt.label) + "</h3></button>").join("") + "</div>");
      document.querySelectorAll("[data-event]").forEach((el) => el.addEventListener("click", () => {
        log(E.eventChoice(s, Number(el.dataset.event))); sfx.gold(); render();
      }));
    } else if (s.phase === "treasure") {
      showScreen('<h1>💎 Treasure!</h1><h2>Inside the chest you find ' + esc(s.treasureRelic || "a relic") + ".</h2>" +
        '<div style="font-size:110px">🎁</div><button class="big-btn green" id="btn-treasure">Take it and climb ▶</button>');
      $("btn-treasure").addEventListener("click", () => { sfx.gold(); E.leaveTreasure(s); render(); });
    } else if (s.phase === "summary") {
      const won = s.won;
      showScreen("<h1>" + (won ? "👑 THE DRAGON IS SLAIN!" : "💀 The climb ends on floor " + s.floor) + "</h1>" +
        "<h2>" + (won ? "The castle is free, the hoard is yours, and songs will be sung of the Ember Knight."
                     : "The castle keeps its secrets… this time. Shuffle up and climb again!") + "</h2>" +
        '<div class="summary-box"><div class="score">Score ' + E.score(s) + "</div>" +
        "🏰 Floors climbed: " + s.floor + "/" + s.maxFloor + " &nbsp; ⚔️ Foes slain: " + s.stats.kills +
        "<br>⭐ Elites beaten: " + s.stats.elites + " &nbsp; 🂠 Deck size: " + s.deck.length +
        " &nbsp; ✨ Relics: " + s.relics.length +
        "<br>🪙 Gold earned: " + s.stats.goldEarned + " &nbsp; ❤ HP left: " + Math.max(0, s.hp) +
        "<br>🌱 Seed: " + esc(s.seed) + "</div>" +
        '<button class="big-btn" id="btn-again">↻ New Run — climb again!</button>');
      $("btn-again").addEventListener("click", () => newRun());
      if (won) sfx.win(); else sfx.lose();
    }
  }
  function render() {
    renderTop();
    if (s.phase === "combat") renderCombat(); else renderScreen();
  }

  /* ---------- combat interaction ---------- */
  function describe(events) {
    const lines = [];
    for (const ev of events) {
      if (ev.type === "hit") { lines.push("💥 " + ev.amount + " damage to " + ev.target + (ev.blocked ? " (" + ev.blocked + " blocked)" : "") + (ev.killed ? " — SLAIN!" : "")); floater("-" + ev.amount, "", 66); sfx.hit(); }
      else if (ev.type === "block") { lines.push("🛡️ +" + ev.amount + " Block"); floater("🛡️ +" + ev.amount, "block", 22); sfx.block(); }
      else if (ev.type === "heal") { lines.push("💚 Healed " + ev.amount + " HP"); floater("+" + ev.amount + " ❤", "heal", 22); sfx.heal(); }
      else if (ev.type === "buff") lines.push("💪 " + ev.text);
      else if (ev.type === "kindleReady") { lines.push("🔥 KINDLE READY! Your next attack deals DOUBLE damage!"); floater("🔥 KINDLE!", "gold", 44); sfx.kindle(); }
      else if (ev.type === "kindleBlast") lines.push("🔥 KINDLE BLAST! Double damage and every enemy Burns!");
      else if (ev.type === "playerHit") { lines.push("🩸 " + ev.source + " hits you for " + ev.amount + (ev.blocked ? " (" + ev.blocked + " blocked)" : "")); floater("-" + ev.amount + " ❤", "", 20); sfx.hurt(); document.querySelector("#hero-side").classList.add("shake"); }
      else if (ev.type === "enemyBlock") lines.push("🛡️ " + ev.target + " gains " + ev.amount + " Block");
      else if (ev.type === "enemyBuff") lines.push("💪 " + ev.target + " gains +" + ev.amount + " Strength — kill it fast!");
      else if (ev.type === "playerWeak") lines.push("🌫️ " + ev.source + " weakens you");
      else if (ev.type === "enemyHeal") lines.push("💚 " + ev.target + " heals " + ev.amount);
      else if (ev.type === "burn") lines.push("🔥 " + ev.target + " burns for " + ev.amount);
      else if (ev.type === "poison") lines.push("🐍 " + ev.target + " takes " + ev.amount + " poison damage");
      else if (ev.type === "victory") { lines.push("🏆 Victory! +" + ev.gold + " gold"); floater("+🪙 " + ev.gold, "gold", 50); sfx.gold(); }
      else if (ev.type === "revive") { lines.push("🪶 The Phoenix Feather saves you! You rise at 30% HP!"); sfx.heal(); }
      else if (ev.type === "newTurn") lines.push("— Turn " + ev.turn + ": your move, knight! —");
    }
    if (lines.length) log(lines[lines.length - 1]);
    return lines;
  }
  function tryPlay(handIndex, targetIndex) {
    const card = s.combat.hand[handIndex];
    if (!card) return;
    if (E.cardCost(card) > s.combat.energy) { log("⚡ Not enough Energy for " + card.def.name + " (costs " + E.cardCost(card) + ")."); return; }
    const needsTarget = Boolean(card.def.dmg && !card.def.all);
    const alive = s.combat.enemies.filter((e) => e.hp > 0);
    if (needsTarget && alive.length > 1 && targetIndex === undefined) {
      selectedCard = handIndex; sfx.click(); render(); return;
    }
    selectedCard = -1;
    document.querySelector("#hero-side").classList.add("lunge");
    const res = E.playCard(s, handIndex, targetIndex || 0);
    if (!res.ok) { log("⚠️ " + res.reason); render(); return; }
    describe(res.events);
    render();
  }
  function bindCombat() {
    document.querySelectorAll("[data-hand]").forEach((el) => el.addEventListener("click", () => {
      tryPlay(Number(el.dataset.hand));
    }));
    document.querySelectorAll("[data-enemy]").forEach((el) => el.addEventListener("click", () => {
      if (selectedCard >= 0) tryPlay(selectedCard, Number(el.dataset.enemy));
    }));
  }
  $("btn-end").addEventListener("click", () => {
    if (s.phase !== "combat") return;
    selectedCard = -1;
    const res = E.endTurn(s);
    describe(res.events);
    render();
  });
  document.addEventListener("keydown", (ev) => {
    if (s.phase !== "combat") return;
    if (ev.key >= "1" && ev.key <= "9") tryPlay(Number(ev.key) - 1);
    else if (ev.key.toLowerCase() === "e") $("btn-end").click();
    else if (ev.key === "Escape") { selectedCard = -1; render(); }
  });
  function newRun() {
    seed = Math.random().toString(36).slice(2, 8).toUpperCase();
    s = E.newRun(seed);
    selectedCard = -1;
    log("⚔️ A new climb begins! Floor 1 — play your glowing cards.");
    render();
  }
  $("btn-new").addEventListener("click", newRun);
  $("btn-sound").addEventListener("click", () => {
    soundOn = !soundOn;
    $("btn-sound").textContent = soundOn ? "🔊" : "🔇";
    if (soundOn) sfx.click();
  });
  $("btn-help").addEventListener("click", () => {
    log("📖 How to play: click glowing cards (⚡ Energy refills each turn). The red pill shows what each enemy will do next — Block it or kill first! Every card adds 🔥 Kindle; at 6/6 your next attack deals DOUBLE. Win fights, draft cards, choose paths, slay the dragon on floor 12.");
    sfx.click();
  });

  log("⚔️ Floor 1 — a foe blocks the castle stairs. Play your glowing cards!");
  render();
})();
