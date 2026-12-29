(function () {
  'use strict';
  const D = window.FUSION_DATA;
  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  // 生成圖檔資產（js/assets.js base64內嵌）：地牢背景/騎士/五角色怪物，未載入時退回程序繪圖。
  const ART = {};
  if (typeof Image !== 'undefined' && window.FUSION_ASSETS) {
    Object.keys(window.FUSION_ASSETS).forEach((k) => { const img = new Image(); img.src = window.FUSION_ASSETS[k]; ART[k] = img; });
  }
  function artReady(k) { const img = ART[k]; return img && img.complete && img.naturalWidth > 0; }
  // Mixamo 模型預渲染精靈幀（assets/sprites/）：四職業＋怪物，走/攻/待機逐幀，不再單張圖跳躍。
  const SPRITES = {};
  if (typeof Image !== 'undefined') {
    ['knight-walk','knight-slash','knight-idle','mage-cast','mage-walk','archer-shoot','archer-walk','cleric-heal','cleric-walk','demon-walk','demon-attack','skeleton-walk','skeleton-attack']
      .forEach((name) => { SPRITES[name] = []; for (let i = 0; i < 8; i++) { const img = new Image(); img.src = 'assets/sprites/' + name + '-' + i + '.png'; SPRITES[name].push(img); } });
  }
  function spriteReady(name) { const a = SPRITES[name]; return a && a[0] && a[0].complete && a[0].naturalWidth > 0; }
  function drawSprite(name, x, yGround, h, face, phase, flash, tint) {
    const frames = SPRITES[name]; if (!frames) return false;
    const img = frames[Math.abs(Math.floor(phase)) % 8];
    if (!img || !img.complete || !img.naturalWidth) return false;
    const w = h * img.naturalWidth / img.naturalHeight;
    ctx.save(); ctx.translate(x, yGround); ctx.scale(face || 1, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.ellipse(0, 2, w * 0.3, h * 0.055, 0, 0, Math.PI * 2); ctx.fill();
    if (flash) ctx.filter = 'brightness(1.9)';
    else if (tint) ctx.filter = tint;
    ctx.drawImage(img, -w / 2, -h, w, h);
    ctx.restore(); return true;
  }
  function trackMove(o, speedScale) {
    if (o._lx === undefined) { o._lx = o.x; o._ly = o.y; o._phase = Math.random() * 8; o._moving = false; }
    const d = Math.hypot(o.x - o._lx, o.y - o._ly);
    o._moving = d > 0.4;
    if (o._moving) o._phase += d / (speedScale || 16);
    o._lx = o.x; o._ly = o.y;
    return o._moving;
  }
  const SAVE_KEY = 'fusion-knight-prototype-v1';
  let W = 960, H = 540; // 畫面視口（依舞台比例動態調整，填滿全螢幕不留黑邊）
  const WORLD_W = 1920, WORLD_H = 1080; // 地牢地圖比畫面大（2x2），鏡頭跟隨；村莊固定一畫面
  const camera = { x: 0, y: 0 };
  function worldW() { return inMap ? WORLD_W : W; }
  function worldH() { return inMap ? WORLD_H : H; }
  function updateCamera(dt) {
    if (!inMap) { camera.x = 0; camera.y = 0; return; }
    const lookX = (joy.active ? joy.x * 90 : player.face * 45);
    const lookY = (joy.active ? joy.y * 55 : 0);
    const tx = clamp(player.x + lookX - W / 2, 0, WORLD_W - W);
    const ty = clamp(player.y + lookY - H / 2, 0, WORLD_H - H);
    const k = dt ? 1 - Math.pow(0.0015, dt) : 1; // 平滑跟隨
    camera.x += (tx - camera.x) * k; camera.y += (ty - camera.y) * k;
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const rand = (a, b) => a + Math.random() * (b - a);
  const choice = (arr) => arr[Math.floor(Math.random() * arr.length)];
  function rarityOf(id) { return D.rarities.find((r) => r.id === id) || D.rarities[0]; }
  function setNameOf(rarityId) { return D.setsByRarity[rarityId] || ''; } // 白色無套裝，其餘全色可套裝
  function itemKind(it) {
    const name = (it && it.name) || '';
    if (name.includes('守望盾牌') || name.includes('盾牌')) return 'shield';
    if (name.includes('雙手巨劍')) return 'greatsword';
    if (name.includes('單手劍') || name.includes('裂痕長劍')) return 'oneHand';
    return null;
  }
  function partFromName(name) {
    return D.setParts.find((part) => part.items.concat(part.aliases || [])
      .some((base) => (name || '').includes(base))) || null;
  }
  function itemFamily(it) {
    const name = (it && it.name) || '';
    if (name.includes('獵手戒指')) return 'ring';
    if (name.includes('星輝耳環')) return 'earring';
    return null;
  }
  function familySlots(family) {
    return family === 'ring' ? ['ringLeft', 'ringRight'] : family === 'earring' ? ['earringLeft', 'earringRight'] : [];
  }
  function familyLabel(family) { return family === 'ring' ? '戒指（左／右任一）' : '耳環（左／右任一）'; }
  function legacyRoll(it) {
    const text = (it.name || '') + (it.affix || '');
    let h = 0; for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) % 997;
    return 35 + (h % 56); // 舊存檔無Roll欄位：穩定推估35~90%，不冒充滿Roll
  }
  function normalizeItem(it) {
    if (!it || typeof it !== 'object') return it;
    const rarity = rarityOf(it.rarity);
    it.rarity = rarity.id; it.rarityName = rarity.name; it.color = rarity.color;
    if (typeof it.rollPct !== 'number') it.rollPct = legacyRoll(it);
    it.baseTier = clamp(Math.round(Number(it.baseTier) || 1), 1, 5);
    if (!Array.isArray(it.affixes)) it.affixes = [];
    it.affixes.forEach((a) => { if (a && a.value < 0) a.negative = true; });
    if (typeof it.name === 'string') it.name = it.name.replace(/裂痕長劍/g, '裂痕單手劍'); // 舊名正名為單手劍
    it.weaponType = itemKind(it);
    // 穿戴部位與套裝部位分開：白胚子不做套裝，但一樣有部位、可以穿戴。
    // 盾牌獨立成槽；舊存檔把盾牌放在武器槽的，依名稱校正到盾牌槽。
    const kindPart = it.weaponType === 'shield' ? D.setParts.find((x) => x.id === 'shield')
      : it.weaponType ? D.setParts.find((x) => x.id === 'weapon') : null;
    const family = itemFamily(it);
    const specificFamilyPart = family && familySlots(family).includes(it.equipPart)
      ? D.setParts.find((x) => x.id === it.equipPart) : null;
    const equipPart = kindPart || specificFamilyPart || partFromName(it.name) || D.setParts.find((x) => x.id === it.equipPart) ||
      D.setParts.find((x) => x.id === it.setPart) || D.setParts[0];
    if (family && !specificFamilyPart) {
      it.equipPart = family; it.equipPartLabel = familyLabel(family);
    } else {
      it.equipPart = equipPart.id; it.equipPartLabel = equipPart.label;
    }
    if (it.rarity !== 'white') {
      it.setName = it.setName || setNameOf(it.rarity);
      it.setPart = it.equipPart; it.setPartLabel = it.equipPartLabel;
      if (!it.name.includes(it.setName)) it.name = it.setName + '・' + it.name.replace(/^灰燼守望套・/, '');
    } else {
      delete it.setName; delete it.setPart; delete it.setPartLabel;
      if (typeof it.materialValue !== 'number') it.materialValue = (2 + Math.floor(it.rollPct / 34)) * it.baseTier;
    }
    return it;
  }

  function emptyEquipped() {
    const equipped = {};
    D.setParts.forEach((part) => { equipped[part.id] = null; });
    return equipped;
  }
  function defaultState() {
    return {
      created: false, name: '騎士', mode: 'open', level: 1, xp: 0, coins: 120, materials: 0,
      stats: Object.assign({}, D.knightStats), freePoints: 0,
      behavior: { str: 0, vit: 0, dex: 0, spi: 0, int: 0, cha: 0 },
      behaviorXp: { str: 0, vit: 0, dex: 0, spi: 0, int: 0, cha: 0 },
      weapon: 'shield', oneClickMode: 'power', supports: ['chain', 'lifesteal', 'crit', 'split'],
      skillCasts: 0, kills: 0, mageKills: 0, clears: 0, deaths: 0,
      hpPotions: 8, mpPotions: 6, hpThreshold: 50, mpThreshold: 30,
      beamFilterColors: { white: true, green: true, blue: true, yellow: true, purple: true, orange: true, gold: true }, mfGem: false, loot: [], equipped: emptyEquipped(), setFragments: 0, elementUse: { fire: 0, poison: 0, ice: 0 },
      progressionVersion: 2, unlockedMap: 1, unlockedStage: 1, clearedMaps: [], clearedStages: [], hardUnlocked: false, hardClearedMaps: [], hardClearedStages: [], nightmareUnlocked: false, nightmareClearedMaps: [], nightmareClearedStages: [], selectedDifficulty: 'normal', selectedDensity: 'mid', overLevelConfirmed: [],
      elementMaterials: { fire: 0, ice: 0, lightning: 0, poison: 0, dark: 0 },
      // 世界線段落狀態（每區4層共用；第1區seg1、第2區seg2）：腐敗分數-100~100，預設-35重生線。
      worldlines: { seg1: { score: -35, runs: 0, clears: 0, deaths: 0, abandons: 0, purify: 0, absorb: 0, momentumDir: 0, momentumRuns: 0, elementMemory: { fire: 0, poison: 0, ice: 0 } }, seg2: { score: -35, runs: 0, clears: 0, deaths: 0, abandons: 0, purify: 0, absorb: 0, momentumDir: 0, momentumRuns: 0, elementMemory: { fire: 0, poison: 0, ice: 0 } } },
      worldlineMaterials: { purify: 0, repair: 0, relic: 0, mutant: 0, corruption: 0, rift: 0 }
    };
  }
  let S = defaultState();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      S = Object.assign(defaultState(), parsed);
      S.stats = Object.assign({}, D.knightStats, parsed.stats || {});
      S.behavior = Object.assign(defaultState().behavior, parsed.behavior || {});
      S.behaviorXp = Object.assign(defaultState().behaviorXp, parsed.behaviorXp || {});
      S.elementUse = Object.assign({ fire: 0, poison: 0, ice: 0 }, parsed.elementUse || {});
      S.elementMaterials = Object.assign({ fire: 0, ice: 0, lightning: 0, poison: 0, dark: 0 }, parsed.elementMaterials || {});
      // 世界線遷移：舊存檔無此欄位預設重生線（-35），進度不倒退；數值夾制防壞存檔。
      S.worldlines = {};
      ['seg1', 'seg2'].forEach((key) => {
        const defSeg = defaultState().worldlines[key];
        const savedSeg = (parsed.worldlines && parsed.worldlines[key]) || {};
        S.worldlines[key] = Object.assign({}, defSeg, savedSeg);
        S.worldlines[key].score = clamp(Number(S.worldlines[key].score) || -35, -100, 100);
        S.worldlines[key].elementMemory = Object.assign({ fire: 0, poison: 0, ice: 0 }, savedSeg.elementMemory || {});
        ['fire', 'poison', 'ice'].forEach((el) => { S.worldlines[key].elementMemory[el] = clamp(Number(S.worldlines[key].elementMemory[el]) || 0, 0, 0.35); });
      });
      S.worldlineMaterials = Object.assign(defaultState().worldlineMaterials, parsed.worldlineMaterials || {});
      Object.keys(S.worldlineMaterials).forEach((k) => { S.worldlineMaterials[k] = Math.max(0, Math.floor(Number(S.worldlineMaterials[k]) || 0)); });
      // 25區×4層遷移（2026-12-26）：舊01-08直接映射第1-2區共8層，存檔key不變、進度不倒退。
      // unlockedMap/clearedMaps保留相容，unlockedStage/clearedStages為正式版基礎欄位，兩者同步。
      const legacyCleared = Array.isArray(parsed.normalClearedFloors) ? parsed.normalClearedFloors.filter((f) => f >= 1 && f <= 5) : [];
      if (!Array.isArray(S.clearedMaps)) S.clearedMaps = [];
      S.clearedMaps = S.clearedMaps.filter((f) => f >= 1 && f <= D.openMapMax);
      legacyCleared.forEach((f) => { const m = Math.min(4, f); if (!S.clearedMaps.includes(m)) S.clearedMaps.push(m); }); // 更舊五層版第5層=第1區IV，不映射成第2區I
      if ((S.clears || 0) > 0 && !S.clearedMaps.includes(1)) S.clearedMaps.push(1);
      const legacyUnlock = clamp(parsed.normalUnlockedFloor || 1, 1, 5);
      const migratedUnlock = S.clearedMaps.length
        ? Math.min(D.openMapMax, Math.max.apply(null, S.clearedMaps) + (S.clearedMaps.includes(D.openMapMax) ? 0 : 1)) : 1;
      S.unlockedMap = clamp(Math.max(S.unlockedMap || 1, Math.min(4, legacyUnlock), migratedUnlock), 1, D.openMapMax);
      // 已通關第1區IV（舊04）更新後第2區I（舊05）直接解鎖可進，等級未到走越級提示。
      if (S.clearedMaps.includes(4)) S.unlockedMap = Math.max(S.unlockedMap, 5);
      S.progressionVersion = 2;
      S.clearedStages = [...new Set([].concat(S.clearedMaps, Array.isArray(parsed.clearedStages) ? parsed.clearedStages : []).filter((f) => f >= 1 && f <= D.openStageMax))].sort((a, b) => a - b);
      S.clearedMaps = S.clearedStages.slice();
      S.unlockedStage = clamp(Math.max(S.unlockedMap || 1, Number(parsed.unlockedStage) || 1), 1, D.openStageMax);
      S.unlockedMap = S.unlockedStage;
      S.hardUnlocked = !!S.hardUnlocked || legacyCleared.includes(5) || S.clearedMaps.includes(4);
      S.nightmareUnlocked = !!S.nightmareUnlocked || S.clearedMaps.includes(8);
      if (!Array.isArray(S.hardClearedMaps)) S.hardClearedMaps = [];
      S.hardClearedMaps = [...new Set([].concat(S.hardClearedMaps, Array.isArray(parsed.hardClearedStages) ? parsed.hardClearedStages : []).filter((f) => f >= 1 && f <= D.openStageMax))];
      S.hardClearedStages = S.hardClearedMaps.slice();
      if (!Array.isArray(S.nightmareClearedMaps)) S.nightmareClearedMaps = [];
      S.nightmareClearedMaps = [...new Set([].concat(S.nightmareClearedMaps, Array.isArray(parsed.nightmareClearedStages) ? parsed.nightmareClearedStages : []).filter((f) => f >= 1 && f <= D.openStageMax))];
      S.nightmareClearedStages = S.nightmareClearedMaps.slice();
      if (!['normal', 'hard', 'nightmare'].includes(S.selectedDifficulty) ||
        (S.selectedDifficulty === 'hard' && !S.hardUnlocked) ||
        (S.selectedDifficulty === 'nightmare' && !S.nightmareUnlocked)) S.selectedDifficulty = 'normal';
      if (!D.densities.some((d) => d.id === S.selectedDensity)) S.selectedDensity = 'mid';
      // 越級提示已確認組合（地圖:難度）；舊存檔無此欄位預設空陣列，進度不倒退。
      S.overLevelConfirmed = Array.isArray(S.overLevelConfirmed) ? [...new Set(S.overLevelConfirmed.filter((k) => /^[1-9][0-9]*:(normal|hard|nightmare|hell|chaos)$/.test(k)))] : [];
      delete S.normalUnlockedFloor; delete S.normalClearedFloors; // 舊五層欄位遷移完成後移除
      if (!Array.isArray(S.supports) || S.supports.length !== 4) S.supports = defaultState().supports;
      if (S.oneClickMode !== 'set' && S.oneClickMode !== 'power') S.oneClickMode = 'power'; // 舊存檔預設最高戰力，存檔 key 不變
      if (!Array.isArray(S.loot)) S.loot = [];
      S.beamFilterColors = Object.assign(defaultState().beamFilterColors, parsed.beamFilterColors || {});
      delete S.lootFilter; delete S.lootFilterColors; // 移除自動分解：舊勾選不遷移，光柱預設全顯示，存檔 key 不變
      S.loot = S.loot.map(normalizeItem); // 舊裝備補套裝/Roll/穿戴部位欄位，進度保留
      // 舊存檔遷移：補十二部位空槽；舊盾牌校正到盾牌槽、舊戒指耳環放空邊，存檔 key 不變、進度不倒退。
      const savedEquipped = (parsed.equipped && typeof parsed.equipped === 'object') ? parsed.equipped : {};
      S.equipped = emptyEquipped();
      Object.keys(savedEquipped).forEach((savedPartId) => {
        const it = savedEquipped[savedPartId];
        if (!it || typeof it !== 'object') return;
        normalizeItem(it);
        const family = itemFamily(it);
        if (family && !familySlots(family).includes(it.equipPart)) {
          const emptySlot = familySlots(family).find((slot) => !S.equipped[slot]);
          if (emptySlot) {
            const part = D.setParts.find((x) => x.id === emptySlot);
            it.equipPart = part.id; it.equipPartLabel = part.label;
            if (it.rarity !== 'white') { it.setPart = part.id; it.setPartLabel = part.label; }
          }
        }
        if (S.equipped[it.equipPart] === null) S.equipped[it.equipPart] = it;
        else S.loot.unshift(it); // 槽位衝突不消失，回背包
      });
      // 雙手巨劍不可配盾：若舊存檔同時有巨劍與盾，盾牌回背包。
      if (S.equipped.weapon && itemKind(S.equipped.weapon) === 'greatsword' && S.equipped.shield) {
        S.loot.unshift(S.equipped.shield); S.equipped.shield = null;
      }
      S.weapon = S.equipped.weapon && itemKind(S.equipped.weapon) === 'greatsword' ? 'greatsword' : 'shield';
    }
  } catch (e) { console.warn('存檔讀取失敗，使用新狀態', e); }

  const player = { x: 210, y: 330, r: 30, hp: 120, mp: 48, shield: 40, face: 1, atkCd: 0, skillCd: 0, potionCd: 0, hurtT: 0, swingT: 0, elementT: {}, elementDotT: 0, atkDownT: 0, atkDownFactor: 1 };
  let monsters = [], projectiles = [], drops = [], effects = [], floaters = [];
  let inMap = false, wave = 0, mapLoot = [], mapKills = 0, auto = false, moveTarget = null, autoSkillT = 0;
  let currentMap = 1, currentDifficulty = 'normal', currentDensity = 'mid', mapElementMaterials = 0, mapWorldlineMaterials = 0;
  let teleportChapterId = null, teleportRegionId = null; // 傳送三層選單：章節→區域→I-IV，保留瀏覽位置
  let lastWorldlineShift = null; // 本場結算推移（from/to/raw/effective/lineBefore/lineAfter）
  function mapData(mapId) { return D.stages[clamp(mapId || currentMap, 1, D.stages.length) - 1]; }
  function mapUnlocked(mapId) { return mapId <= clamp(S.unlockedStage || S.unlockedMap || 1, 1, D.openStageMax); }
  function difficultyData(id) { return D.difficulties.find((d) => d.id === (id || currentDifficulty)) || D.difficulties[0]; }
  function densityData(id) { return D.densities.find((d) => d.id === (id || currentDensity)) || D.densities[1]; }
  function stageLabel(stageId) {
    const f = mapData(stageId);
    return '第' + f.regionId + '區' + f.layerName + '（第' + f.id + '層）';
  }
  function lootTierText(stageId, difficultyId) {
    const f = mapData(stageId); const diff = difficultyData(difficultyId);
    if (f.tier >= 5) return 'T5底材（已最高階，難度提高Roll與灌注核心追求）';
    if (!diff.nextTierMix) return 'T' + f.tier + '底材（純本章T階）';
    return 'T' + f.tier + '底材（混' + Math.round(diff.nextTierMix * 100) + '% T' + (f.tier + 1) + '）';
  }
  function dropInfoText(stageId, difficultyId) {
    const f = mapData(stageId); const diff = difficultyData(difficultyId);
    return '怪物 Lv' + f.monsterLevel + '｜' + lootTierText(stageId, difficultyId) +
      '｜下一階混入 ' + Math.round(diff.nextTierMix * 100) + '%｜最高可掉 ' + diff.maxColorName + '｜金不直掉';
  }
  function rollDropTier() {
    const f = mapData(); const diff = difficultyData();
    return f.tier < 5 && Math.random() < (diff.nextTierMix || 0) ? f.tier + 1 : f.tier;
  }
  function syncProgressionAliases() {
    S.unlockedStage = clamp(S.unlockedMap || S.unlockedStage || 1, 1, D.openStageMax);
    S.unlockedMap = S.unlockedStage;
    S.clearedStages = [...new Set(S.clearedMaps || [])].sort((a, b) => a - b);
    S.clearedMaps = S.clearedStages.slice();
    S.hardClearedStages = [...new Set(S.hardClearedMaps || [])];
    S.nightmareClearedStages = [...new Set(S.nightmareClearedMaps || [])];
    S.progressionVersion = 2;
  }
  function difficultyUnlocked(id) {
    return id === 'normal' || (id === 'hard' && S.hardUnlocked) || (id === 'nightmare' && S.nightmareUnlocked);
  }
  function resolveDifficulty(id) { return difficultyUnlocked(id) ? id : 'normal'; }
  // 世界線演化（2026-12-26 Zhang 拍板）：每區4層共用腐敗分數，六線改組成/詞綴/材料/王招式，數值壓小。
  // 推移公式（慢、慣性）：raw = 通關-2（區域王圖再-2）／死亡+4／放棄+3，密度中+0.5高+1.5，困難+1.5；
  // 區域王結算淨化-6／吸收腐敗+6。慣性：同方向連續第1場x0.7、第2場x0.85、第3場起x1.0，反向第一場x0.5。
  // 例：普通中密度通關 raw-1.5，約19場由重生(-35)推到光(<=-70)；困難高密度通關 raw+1，約18場推到廢墟(>=-19)。
  function segmentKey(mapId) { return 'seg' + mapData(mapId).regionId; }
  function segmentState(mapId) {
    if (!S.worldlines) S.worldlines = defaultState().worldlines;
    const key = segmentKey(mapId);
    if (!S.worldlines[key]) S.worldlines[key] = { score: -35, runs: 0, clears: 0, deaths: 0, abandons: 0, purify: 0, absorb: 0, momentumDir: 0, momentumRuns: 0, elementMemory: { fire: 0, poison: 0, ice: 0 } };
    return S.worldlines[key];
  }
  function worldlineOf(score) { return D.worldlines.find((w) => score <= w.maxScore) || D.worldlines[D.worldlines.length - 1]; }
  function currentWorldline(mapId) { return worldlineOf(segmentState(mapId).score); }
  function worldlineShiftRaw(outcome, mapId, difficultyId, densityId) {
    let raw = outcome === 'clear' ? -2 : outcome === 'death' ? 4 : outcome === 'abandon' ? 3 : 0;
    if (outcome === 'clear' && (mapId % 4 === 0)) raw -= 2; // 區域王圖通關淨化力更強
    if (outcome === 'purify') raw = -6;
    if (outcome === 'absorb') raw = 6;
    if (outcome === 'clear' || outcome === 'death') {
      raw += densityId === 'high' ? 1.5 : densityId === 'mid' ? 0.5 : 0;
      if (difficultyId === 'hard') raw += 1.5;
      if (difficultyId === 'nightmare') raw += 2.5;
    }
    return raw;
  }
  function applyWorldlineShift(outcome, mapId, difficultyId, densityId) {
    const seg = segmentState(mapId);
    const before = seg.score; const lineBefore = worldlineOf(before);
    const raw = worldlineShiftRaw(outcome, mapId, difficultyId, densityId);
    const dir = Math.sign(raw) || 0;
    let factor = 1;
    if (dir !== 0) {
      if (seg.momentumDir === dir) { seg.momentumRuns = (seg.momentumRuns || 0) + 1; factor = seg.momentumRuns >= 3 ? 1 : seg.momentumRuns === 2 ? 0.85 : 0.7; }
      else if (seg.momentumDir === -dir) { seg.momentumDir = dir; seg.momentumRuns = 1; factor = 0.5; }
      else { seg.momentumDir = dir; seg.momentumRuns = 1; factor = 0.7; }
    }
    const effective = Math.round(raw * factor * 10) / 10;
    seg.score = clamp(Math.round((before + effective) * 10) / 10, -100, 100);
    if (outcome === 'clear') { seg.runs++; seg.clears++; }
    if (outcome === 'death') { seg.runs++; seg.deaths++; }
    if (outcome === 'abandon') { seg.runs++; seg.abandons++; }
    if (outcome === 'purify') seg.purify++;
    if (outcome === 'absorb') seg.absorb++;
    const result = { outcome, raw, factor, effective, from: before, to: seg.score, lineBefore, lineAfter: worldlineOf(seg.score) };
    if (outcome !== 'purify' && outcome !== 'absorb') lastWorldlineShift = result;
    return result;
  }
  function elementMemoryText(mapId) {
    const mem = segmentState(mapId).elementMemory || {};
    const names = { fire: '火抗', poison: '毒抗', ice: '冰抗' };
    const parts = ['fire', 'poison', 'ice'].filter((el) => mem[el] >= 0.02)
      .map((el) => names[el] + '演化中 +' + Math.round(mem[el] * 100) + '%');
    return parts.length ? parts.join('、') : '段落元素記憶尚淺';
  }
  function worldlineBarHtml(mapId) {
    const seg = segmentState(mapId); const line = currentWorldline(mapId);
    const pct = clamp((seg.score + 100) / 200 * 100, 0, 100);
    const stage = mapData(mapId);
    return '<div class="worldlineBox"><p><b style="color:' + line.color + '">世界線：' + line.name + '</b>（第' + stage.regionId + '區「' + stage.regionName + '」4層共用，腐敗分數 ' +
      seg.score + '／-100淨化～100腐敗）</p>' +
      '<div class="worldlineBar"><i style="left:' + pct + '%"></i></div>' +
      '<div class="worldlineScale"><span>光</span><span>重生</span><span>廢墟</span><span>混沌</span><span>災厄</span><span>裂隙</span></div>' +
      '<p class="muted">' + line.note + '｜王招式：' + line.bossMove + '｜' + elementMemoryText(mapId) +
      '。通關與淨化推向光/重生，死亡、放棄、吸收腐敗、高密度高難度刷推向廢墟/混沌/災厄/裂隙；推移慢，十幾場才明顯移動。</p></div>';
  }
  function worldlineMaterialsText() {
    return D.worldlines.map((w) => w.materialName + ' ' + ((S.worldlineMaterials || {})[w.material] || 0)).join('、');
  }
  // 越級提示（2026-12-26 Zhang 拍板）：通關/傳送進已解鎖地圖時，等級未到建議下限先告知等級差與怪物強度，
  // 玩家同意才進、不硬擋；同圖同難度確認過一次不再跳，換更高難度再跳。達標直接進。
  function overLevelKey(mapId, difficultyId) { return mapId + ':' + difficultyId; }
  function needsOverLevelPrompt(mapId, difficultyId) {
    const f = mapData(mapId);
    return mapId <= D.openStageMax && mapUnlocked(mapId) && (S.level || 1) < f.monsterLevel &&
      !(S.overLevelConfirmed || []).includes(overLevelKey(mapId, difficultyId));
  }
  function densityEliteText(densityId) {
    if (densityId === 'high') return '高級區：單波5-7隻含2隻精英加小王高頻出現，越級再加高密度，精英圍毆風險明顯提高';
    if (densityId === 'mid') return '中級區：單波3-4隻含1隻精英';
    return '初級區：單波1-2隻白怪（尾波小王），密度最低';
  }
  // 戰力參考（Zhang 補充）：有些玩家戰力足夠、等級不足也想拼，有些想等戰力/等級夠留在原圖。
  // 玩家指數沿用遇強則強 computeAdaptation().power（攻擊/血盾池/防禦合成）；
  // 建議區間以等級帶基準面板（攻擊23+1.4/級、血盾池160+10/級、防禦14+0.25/級）推估，
  // 再乘難度因子 sqrt(血倍率x傷倍率)x(1+|全抗懲罰|x0.5) 與密度因子（初1/中1.08/高1.18），標明估算非精確門檻。
  function baselinePower(level) {
    const n = Math.max(0, level - 1);
    return Math.pow((23 + n * 1.4) / 23, 0.45) * Math.pow((160 + n * 10) / 160, 0.30) * Math.pow((14 + n * 0.25) / 14, 0.25);
  }
  function powerReference(mapId, difficultyId, densityId) {
    const f = mapData(mapId); const diff = difficultyData(difficultyId);
    const densityFactor = densityId === 'high' ? 1.18 : densityId === 'mid' ? 1.08 : 1;
    const difficultyFactor = Math.sqrt(diff.hpMult * diff.dmgMult) * (1 + Math.abs(diff.resistPenalty) * 0.5);
    const low = baselinePower(f.minLevel) * difficultyFactor * densityFactor;
    const high = baselinePower(f.maxLevel) * difficultyFactor * densityFactor;
    const d = derived(); const playerPower = computeAdaptation().power;
    const ratio = playerPower / low;
    const rating = ratio >= 1 ? '足夠' : ratio >= 0.85 ? '吃力' : '危險';
    const advice = rating === '足夠'
      ? '戰力已達建議下限，等級不足也可越級拼；想穩一點留在原圖等升級也行。'
      : rating === '吃力'
        ? '戰力接近建議下限，越級會吃力、藥水消耗高；可拼，也可留在原圖練到戰力或等級夠。'
        : '戰力明顯低於建議下限，越級危險；建議留在原圖換裝練功，等戰力或等級夠再進。';
    return { playerPower, low, high, ratio, rating, advice, attack: d.attack, defence: d.defence, pool: d.maxHp + d.maxShield };
  }
  // 等級懲罰（2026-12-26 Zhang 拍板，力度設計）：自身等級低於地圖最低標準觸發。
  // 等級差=地圖下限-玩家等級，寬限1級無懲罰；超出每級造成傷害-4%（上限-85%）、承受傷害+5%（上限+150%）。
  // Zhang校準：越5恰當、越10看裝備。15級打圖04無懲罰好打；圖05差6→-20%/+25%吃力；圖06差11→-40%/+50%看裝備；圖08差21→-80%/+100%不應撐到王（2026-12-26實測舊封頂-70/+90仍撐到第三波王，封頂拉高）。
  // 經驗安全帶衰減保留，不再疊加經驗懲罰。HP錨定用未懲罰預期傷害，懲罰才真的拉長下數。
  function levelPenalty(mapId) {
    const f = mapData(mapId || currentMap);
    const gap = Math.max(0, f.minLevel - (S.level || 1));
    const eff = Math.max(0, gap - 1);
    const outPct = Math.min(85, eff * 4), inPct = Math.min(150, eff * 5); // 封頂拉高：越21級 eff20→-80%/+100%，不再與越19級同壓制
    return { gap, eff, outPct, inPct, outMult: 1 - outPct / 100, inMult: 1 + inPct / 100, active: eff > 0 };
  }
  function levelPenaltyText(mapId) {
    const p = levelPenalty(mapId);
    if (!p.active) return '等級懲罰：無（寬限1級內）';
    return '等級懲罰：等級差' + p.gap + '級（寬限1級，有效' + p.eff + '級）→造成傷害-' + p.outPct + '%、承受傷害+' + p.inPct + '%';
  }
  let overLevelCancelAction = null; // 提示框叉叉等同取消鈕，避免關掉後遺失傳送選單/結算去向
  function requestEnterMap(mapId, difficultyId, densityId, context, fromMapId) {
    const diffId = resolveDifficulty(difficultyId);
    const densId = densityData(densityId || S.selectedDensity).id;
    if (mapId > D.openStageMax) { toast(stageLabel(mapId) + '未開放（鎖定預覽），不可進入'); return; }
    if (!mapUnlocked(mapId)) { toast(stageLabel(mapId) + '尚未解鎖：先通關' + stageLabel(mapId - 1)); return; }
    if (!needsOverLevelPrompt(mapId, diffId)) { hideModal(); startMap(mapId, diffId, densId); return; }
    const f = mapData(mapId); const diff = difficultyData(diffId); const dens = densityData(densId);
    const level = S.level || 1; const gapMin = f.monsterLevel - level; const gapMax = gapMin;
    const fromText = context === 'settlement' && fromMapId
      ? '<p>你已通過' + stageLabel(fromMapId) + '「' + mapData(fromMapId).name + '」。</p>' : '';
    const warning = gapMin >= 5
      ? '<p class="overLevelWarning">警告：等級差達 ' + gapMin + ' 級以上，怪物強度明顯高於你，藥水與裝備不足很容易倒下。</p>' : '';
    const cancelLabel = context === 'settlement' ? '留在本圖練功' : '留在傳送選單';
    const power = powerReference(mapId, diffId, densId);
    const ratingClass = power.rating === '足夠' ? 'powerEnough' : power.rating === '吃力' ? 'powerTough' : 'powerDanger';
    showModal('<h2>越級進入提示</h2>' + fromText +
      '<div class="overLevelBox"><p>下一層' + stageLabel(mapId) + '「' + f.name + '」怪物 Lv' + f.monsterLevel +
      '，你目前 Lv' + level + '，尚未達到怪物等級。</p><p>' + dropInfoText(mapId, diffId) + '</p>' +
      '<p>怪物強度約高你 ' + gapMin + ' 級；' + diff.name + '難度：怪物血量x' + diff.hpMult + '、傷害x' + diff.dmgMult +
      '、玩家全抗' + Math.round(diff.resistPenalty * 100) + '%、精英詞綴' + diff.eliteAffixes[0] + '～' + diff.eliteAffixes[1] + '條。</p>' +
      '<p>目前密度：' + dens.name + '。' + densityEliteText(densId) + '。</p>' +
      '<p class="overLevelWarning">' + levelPenaltyText(mapId) + '。敢越級挑戰，就要承受壓力；經驗照安全帶衰減，不再疊加經驗懲罰。</p>' +
      '<p>當前世界線：<b style="color:' + currentWorldline(mapId).color + '">' + currentWorldline(mapId).name + '</b>（腐敗分數 ' +
      segmentState(mapId).score + '，' + currentWorldline(mapId).note + '；王招式' + currentWorldline(mapId).bossMove + '）。災厄/裂隙線越級比光線更危險。</p>' +
      '<p>戰力參考：你目前綜合戰力指數 <b>' + power.playerPower.toFixed(2) + '</b>（攻擊 ' + power.attack.toFixed(1) +
      '／防禦 ' + power.defence.toFixed(1) + '／血盾池 ' + power.pool + '，與遇強則強同一合成指標）；' +
      '下一層建議戰力約 <b>' + power.low.toFixed(2) + '</b>（估算：依怪物等級基準成長，乘難度與密度因子，非精確門檻）。</p>' +
      '<p>相對評級：<b class="' + ratingClass + '">' + power.rating + '</b>（約建議下限的 ' + Math.round(power.ratio * 100) + '%）。' + power.advice + '</p>' + warning +
      '<p class="muted">不硬擋越級挑戰：同意後同圖同難度不再重複提示，換更高難度會再提示。</p></div>',
      '<button id="overLevelEnter" type="button" class="primary modalBigBtn">越級進入</button>' +
      '<button id="overLevelCancel" type="button" class="modalBigBtn">' + cancelLabel + '</button>');
    const cancel = () => {
      overLevelCancelAction = null;
      if (context === 'settlement' && fromMapId) { hideModal(); startMap(fromMapId, diffId, densId); }
      else showTeleport();
    };
    overLevelCancelAction = cancel;
    $('overLevelEnter').addEventListener('click', () => {
      overLevelCancelAction = null;
      if (!Array.isArray(S.overLevelConfirmed)) S.overLevelConfirmed = [];
      const key = overLevelKey(mapId, diffId);
      if (!S.overLevelConfirmed.includes(key)) S.overLevelConfirmed.push(key);
      save(false); hideModal(); startMap(mapId, diffId, densId);
    });
    $('overLevelCancel').addEventListener('click', cancel);
  }
  function showNextMapUnopened(finishedMap, difficultyId, densityId) {
    const next = mapData(finishedMap + 1);
    showModal('<h2>下一層未開放</h2><p>你已通過' + stageLabel(finishedMap) + '「' + mapData(finishedMap).name + '」。</p>' +
      '<div class="overLevelBox"><p>下一層' + stageLabel(next.id) + '「' + next.name + '」' + dropInfoText(next.id, difficultyId) +
      '，但場景美術與怪物尚未完成（鎖定預覽），目前不可進入，也不會用越級提示繞過。</p>' +
      '<p class="muted">可重刷本圖練功，或回村莊換難度與密度。</p></div>',
      '<button id="unopenedAgain" type="button" class="primary modalBigBtn">留在本圖練功</button>' +
      '<button id="unopenedVillage" type="button" class="modalBigBtn">回村莊</button>');
    overLevelCancelAction = () => { overLevelCancelAction = null; hideModal(); };
    $('unopenedAgain').addEventListener('click', () => { overLevelCancelAction = null; hideModal(); startMap(finishedMap, difficultyId, densityId); });
    $('unopenedVillage').addEventListener('click', () => { overLevelCancelAction = null; hideModal(); });
  }
  function densityEffectiveBonus() { return 0.7 * Math.log(1 + densityData().bonus); } // 密度名義加成進邊際遞減池
  function combinedMf() { // 打寶總池：面板MF + 密度名義加成x100，同走 1+0.7ln 遞減，不破顏色閘門
    const panel = derived().mfPanel + densityData().bonus * 100;
    return 1 + 0.7 * Math.log(1 + Math.max(0, panel) / 100);
  }
  function unlockProgressText() {
    const cleared = (S.clearedMaps || []).slice().sort((a, b) => a - b);
    return '進度：已解鎖至' + stageLabel(clamp(S.unlockedMap || 1, 1, D.openStageMax)) + '（目前可玩第1-2區共8層，第9-100層鎖定預覽）' +
      (cleared.length ? '｜已通關 ' + cleared.map((f) => stageLabel(f)).join('、') : '｜尚未通關') +
      (S.hardUnlocked ? '｜困難已解鎖' : '｜打贏第1區IV區域王解鎖困難') +
      (S.nightmareUnlocked ? '｜惡夢已解鎖（血x2.5 傷x1.9 全抗-30%）' : '｜打贏第2區IV區域王墮落主教馬拉基解鎖惡夢');
  }
  let mapAdaptation = null; // 本輪遇強則強/遇弱則弱倍率（進圖時依玩家戰力計算）
  let actionSeq = 0; // 玩家動作編號：同一招的連鎖/分裂/持續傷害對同一隻怪只算一下
  let mapHitStats = {}; // 本輪各角色預期下數 vs 實際下數（結算顯示）
  const TARGET_HITS = { front: 4, ranged: 4, mage: 3, elite: 10, boss: 25 }; // 預期下數地板目標（基準，實際依樓層表）
  // 現有8層整體難度：沿用已實測壓力表；怪物等級改為每層固定1-8級，正式平衡仍待Zhang真機驗證。
  // hits=預期下數、pressure=單擊淨傷佔血盾池比例、lifestealFactor=屬性侵蝕吸血倍率、mageBuff=法師增益、aura=精英光環。
  // 困難倍率（血x1.6/傷x1.4/全抗-15%/精英詞綴1-2條）疊在此表與預期下數錨定之上。
  const MAP_BALANCE = {
    1: { hits: { front: 4.5, ranged: 4.5, mage: 3.5, elite: 11, boss: 28 },
         pressure: { front: 0.024, ranged: 0.034, elite: 0.048, boss: 0.075 }, lifestealFactor: 0.85,
         mageBuff: { cd: 3.0, shield: 16, cap: 60, duration: 4, melee: 1.32, ranged: 1.29 },
         aura: { damage: 1.16, slow: 0.75 } },
    2: { hits: { front: 5.5, ranged: 5.5, mage: 4, elite: 13, boss: 32 },
         pressure: { front: 0.030, ranged: 0.042, elite: 0.060, boss: 0.095 }, lifestealFactor: 0.65,
         mageBuff: { cd: 2.8, shield: 24, cap: 85, duration: 4.5, melee: 1.36, ranged: 1.33 },
         aura: { damage: 1.20, slow: 0.73 } },
    3: { hits: { front: 6, ranged: 6, mage: 4.5, elite: 14, boss: 34 },
         pressure: { front: 0.033, ranged: 0.046, elite: 0.066, boss: 0.105 }, lifestealFactor: 0.55,
         mageBuff: { cd: 2.6, shield: 30, cap: 100, duration: 4.5, melee: 1.38, ranged: 1.35 },
         aura: { damage: 1.24, slow: 0.72 } },
    4: { hits: { front: 6, ranged: 6, mage: 4.5, elite: 16, boss: 36 },
         pressure: { front: 0.033, ranged: 0.046, elite: 0.066, boss: 0.090 }, lifestealFactor: 0.5,
         mageBuff: { cd: 2.2, shield: 50, cap: 140, duration: 5, melee: 1.42, ranged: 1.38 },
         aura: { damage: 1.30, slow: 0.70 } },
    5: { hits: { front: 6.5, ranged: 6.5, mage: 5, elite: 17, boss: 42 },
         pressure: { front: 0.040, ranged: 0.055, elite: 0.072, boss: 0.100 }, lifestealFactor: 0.45,
         mageBuff: { cd: 2.1, shield: 58, cap: 160, duration: 5, melee: 1.44, ranged: 1.40 },
         aura: { damage: 1.32, slow: 0.69 } },
    6: { hits: { front: 6.5, ranged: 6.5, mage: 5, elite: 18, boss: 34 },
         pressure: { front: 0.036, ranged: 0.050, elite: 0.070, boss: 0.098 }, lifestealFactor: 0.42,
         mageBuff: { cd: 2.0, shield: 66, cap: 180, duration: 5, melee: 1.46, ranged: 1.42 },
         aura: { damage: 1.34, slow: 0.68 } },
    7: { hits: { front: 7, ranged: 7, mage: 5.5, elite: 19, boss: 42 },
         pressure: { front: 0.038, ranged: 0.052, elite: 0.072, boss: 0.102 }, lifestealFactor: 0.40,
         mageBuff: { cd: 1.9, shield: 76, cap: 205, duration: 5.5, melee: 1.48, ranged: 1.44 },
         aura: { damage: 1.38, slow: 0.66 } },
    8: { hits: { front: 7, ranged: 7, mage: 5.5, elite: 20, boss: 60 },
         pressure: { front: 0.038, ranged: 0.052, elite: 0.074, boss: 0.115 }, lifestealFactor: 0.38,
         mageBuff: { cd: 1.8, shield: 90, cap: 240, duration: 5.5, melee: 1.52, ranged: 1.47 },
         aura: { damage: 1.42, slow: 0.64 } }
  };
  function mapBalance() { return MAP_BALANCE[clamp(currentMap || 1, 1, D.openStageMax)]; }
  const ROLE_NAMES = { front: '前排', ranged: '遠程', mage: '怪物法師', elite: '精英', boss: '小王' };
  let keys = {}, joy = { x: 0, y: 0, active: false };
  let last = performance.now(), toastTimer = 0;

  function stanceForEquipped(equipped, fallback) {
    const main = equipped && equipped.weapon;
    if (main) return itemKind(main) === 'greatsword' ? 'greatsword' : 'shield';
    return fallback === 'greatsword' && !(equipped && equipped.shield) ? 'greatsword' : 'shield';
  }
  function equipmentBonuses(equipped, stanceOverride) {
    // 已穿戴裝備詞綴＋部位底材＋套裝共鳴，全部即時進面板與戰鬥。
    // 雙手巨劍姿態不吃盾牌槽（穿巨劍時盾牌已卸下回背包，這裡再防一層舊存檔）。
    const stance = stanceForEquipped(equipped, stanceOverride || S.weapon);
    const b = {
      str: 0, vit: 0, attack: 0, defence: 0, hp: 0, shield: 0, crit: 0, block: 0,
      lifesteal: 0, attackSpeed: 0, mfPanel: 0, attackPct: 0, hpPct: 0, moveSpeed: 0, mp: 0,
      resistances: { fire: 0, ice: 0, poison: 0 }, setCounts: {}
    };
    const tierOf = { white: 0, blue: 1, green: 2, yellow: 3, purple: 4, orange: 6, gold: 8 };
    D.setParts.forEach((part) => {
      const it = equipped && equipped[part.id];
      if (!it) return;
      if (part.id === 'shield' && stance === 'greatsword') return;
      const tier = tierOf[it.rarity] || 0;
      const baseTierScale = 1 + (clamp(it.baseTier || 1, 1, 5) - 1) * 0.30; // T階每階基礎值約+30%
      const scale = (0.7 + clamp(it.rollPct || 0, 0, 100) / 100 * 0.6) * baseTierScale; // Roll越高底材越好
      if (part.id === 'weapon') {
        if (itemKind(it) === 'greatsword') {
          b.attack += (3 + tier * 1.8) * scale; b.crit += (0.01 + tier * 0.004) * scale;
        } else { // 單手劍：攻擊較低但攻速快，可配盾
          b.attack += (1 + tier * 1.2) * scale; b.attackSpeed += 0.03 * scale;
        }
      } else if (part.id === 'shield') {
        b.defence += (2 + tier * 1.1) * scale;
        b.shield += (6 + tier * 4) * scale;
        b.block += clamp((0.06 + tier * 0.015) * scale, 0, 0.35); // 格擋率進戰鬥減傷
      } else if (part.id === 'head') {
        b.defence += (0.5 + tier * 0.6) * scale; b.shield += (2 + tier * 2) * scale;
      } else if (part.id === 'chest') {
        b.defence += (1 + tier) * scale; b.hp += (4 + tier * 5) * scale;
      } else if (part.id === 'gloves') {
        b.attack += (0.4 + tier * 0.5) * scale; b.attackSpeed += (0.015 + tier * 0.006) * scale;
      } else if (part.id === 'belt') {
        b.hp += (3 + tier * 4) * scale; b.defence += (0.4 + tier * 0.5) * scale;
      } else if (part.id === 'shoes') {
        b.moveSpeed += (4 + tier * 2.5) * scale; b.defence += (0.3 + tier * 0.4) * scale;
      } else if (part.id === 'necklace') {
        b.shield += (2 + tier * 2.5) * scale; b.mp += (2 + tier * 2) * scale; b.mfPanel += (0.4 + tier * 0.5) * scale;
      } else if ((part.id === 'ringLeft' || part.id === 'ringRight')) {
        b.crit += (0.005 + tier * 0.003) * scale; b.mfPanel += (0.5 + tier * 0.7) * scale;
      } else if ((part.id === 'earringLeft' || part.id === 'earringRight')) {
        b.crit += (0.004 + tier * 0.0025) * scale; b.mp += (1.5 + tier * 1.5) * scale; b.mfPanel += (0.4 + tier * 0.6) * scale;
      }
      (it.affixes || []).forEach((a) => {
        const v = a.value * baseTierScale;
        if (a.name === '力量') b.str += v;
        else if (a.name === '體質') b.vit += v;
        else if (a.name === '暴擊') b.crit += v / 100;
        else if (a.name === '吸血') b.lifesteal += v / 100;
        else if (a.name === '掉寶') b.mfPanel += v;
        else if (a.name === '攻速') b.attackSpeed += v / 100;
        else if (a.name === '護盾') b.shield += v;
        else if (a.name === '火抗') b.resistances.fire += v;
        else if (a.name === '冰抗') b.resistances.ice += v;
        else if (a.name === '毒抗') b.resistances.poison += v;
      });
      if (it.rarity !== 'white' && it.setName) b.setCounts[it.setName] = (b.setCounts[it.setName] || 0) + 1;
    });
    // 套裝共鳴（十二部位已穿戴件數）：3/6/9/12件累計生效。
    // 雙手巨劍穿不了盾，同套最多11件；單手劍＋盾才湊得到12件全套，這是姿態取捨。
    // 藍裝定位是單項特化（上限+20%），共鳴刻意弱於綠專門套裝與黃六詞綴工藝套，
    // 避免全藍靠共鳴直接碾過普通守關；綠/黃維持完整共鳴，紫以上同完整共鳴。
    const rarityBySetName = {};
    Object.keys(D.setsByRarity).forEach((rarity) => { rarityBySetName[D.setsByRarity[rarity]] = rarity; });
    Object.keys(b.setCounts).forEach((setName) => {
      const count = b.setCounts[setName];
      const scale = rarityBySetName[setName] === 'blue' ? 0.42 : 1;
      if (count >= 3) { b.attackPct += 0.03 * scale; b.hpPct += 0.03 * scale; }
      if (count >= 6) { b.crit += 0.03 * scale; b.lifesteal += 0.02 * scale; }
      if (count >= 9) { b.attackPct += 0.05 * scale; b.hpPct += 0.05 * scale; b.defence += 3 * scale; }
      if (count >= 12) { b.attackPct += 0.04 * scale; b.hpPct += 0.04 * scale; b.crit += 0.02 * scale; b.block += 0.04 * scale; }
    });
    return b;
  }
  function derived(equippedOverride, weaponOverride) {
    const st = S.stats;
    const equipped = equippedOverride || S.equipped;
    const weapon = stanceForEquipped(equipped, weaponOverride || S.weapon);
    const eq = equipmentBonuses(equipped, weapon);
    const str = st.str + eq.str, vit = st.vit + eq.vit;
    const mfPanel = clamp(Math.max(0, st.cha - 10) * 1.5 + (S.mfGem ? D.mfGemPanel : 0) + eq.mfPanel, -50, 999); // 負掉寶詞綴實際扣除
    return {
      maxHp: Math.round((60 + vit * 5 + (S.level - 1) * 8 + eq.hp) * (1 + eq.hpPct)),
      maxShield: Math.round(16 + st.spi * 3 + (S.level - 1) * 2 + eq.shield),
      maxMp: Math.round(24 + st.spi * 3 + (S.level - 1) * 3 + eq.mp),
      attack: (8 + str * 1.15 + (S.level - 1) * 1.4 + (weapon === 'greatsword' ? 7 : 0) + eq.attack) * (1 + eq.attackPct),
      defence: 3 + vit * 0.45 + (weapon === 'shield' ? 3 : 0) + eq.defence,
      crit: clamp(0.08 + st.dex * 0.004 + (hasSupport('crit') ? 0.16 : 0) + (weapon === 'greatsword' ? 0.03 : 0) + eq.crit, 0, 0.75),
      block: weapon === 'shield' ? clamp(eq.block, 0, 0.45) : 0,
      stance: weapon,
      lifesteal: eq.lifesteal,
      attackSpeed: clamp(eq.attackSpeed, -0.35, 1.5),
      resistances: eq.resistances,
      speed: 175 + st.dex * 2.2 + eq.moveSpeed,
      effectiveStats: Object.assign({}, st, { str, vit }),
      equipBonuses: eq,
      // 面板MF：魅力每點+1.5、打寶石+10、裝備掉寶詞綴；實際倍率邊際遞減，面板100約1.49倍。
      mfPanel,
      mf: 1 + 0.7 * Math.log(1 + mfPanel / 100)
    };
  }
  function xpNeed() { const n = S.level - 1; return 500 + n * 320 + n * n * 13; } // 微調放慢：中段需求約+30%，普通全破期望15～20級，不再幾輪衝等
  function xpSafetyMultiplier(monsterLevel) {
    // 經驗安全帶：等級差±5全額，超出每級-10%，保底20%，防虐菜也防越級蹭。
    const excess = Math.max(0, Math.abs(S.level - monsterLevel) - 5);
    return Math.max(0.2, 1 - excess * 0.1);
  }
  function elementResist(el) {
    // 常用屬性累積後怪物長抗性：用滿約84次達45%上限；換未常用屬性即無抗性（解除）。
    return clamp((S.elementUse[el] - 12) / 160, 0, 0.45);
  }
  function mapElementResist(el) {
    // 本層主屬性怪抗同屬性：玩家同屬性技能/持續傷害被壓 30%，逼換搭配；非本層屬性不受影響。
    return inMap && mapData().element === el ? 0.30 : 0;
  }
  function segmentElementMemory(el) {
    // 地圖段記憶：長期同元素流派刷同段，該元素抗性緩慢成長（每場+2%、封頂35%），換流派舊記憶每場衰退1.5%。
    if (!inMap) return 0;
    return clamp((segmentState(currentMap).elementMemory || {})[el] || 0, 0, 0.35);
  }
  function combinedElementResist(el) {
    const total = 1 - (1 - elementResist(el)) * (1 - mapElementResist(el)) * (1 - segmentElementMemory(el));
    return clamp(total, 0, 0.55); // 總抗封頂55%，防無解
  }
  function equippedResist() {
    const els = elements(); if (!els.length) return 0;
    return els.reduce((sum, g) => sum + combinedElementResist(g.element), 0) / els.length;
  }
  function resistLabel() {
    const names = { fire: '抗火', poison: '抗毒', ice: '抗冰' };
    const parts = elements().map((g) => ({ n: names[g.element], r: combinedElementResist(g.element) })).filter((x) => x.r >= 0.05);
    return parts.length ? parts.map((x) => x.n + Math.round(x.r * 100) + '%').join(' ') : '';
  }
  function computeAdaptation() {
    // 遇強則強、遇弱則弱：綜合等級已含在攻/防/血盾成長；縮放幅度小於玩家成長，強者仍打得較快。
    const d = derived();
    const power = Math.pow(d.attack / 23, 0.45) * Math.pow((d.maxHp + d.maxShield) / 160, 0.30) * Math.pow(d.defence / 14, 0.25);
    return {
      power,
      hp: clamp(0.85 + (power - 1) * 0.38, 0.72, 1.55),
      atk: clamp(0.88 + (power - 1) * 0.30, 0.78, 1.42),
      def: clamp(0.86 + (power - 1) * 0.34, 0.75, 1.50)
    };
  }
  function expectedActionDamage(monsterDef) {
    // 預期單次有效傷害：輪替模型 = 每 3 個動作 1 次裂地斬 + 2 次普攻（冷卻/MP 近似）。
    // 裂地斬含主目標、連鎖期望分攤（2 跳總傷的 18% 計入單目標）、分裂期望（約 1 支劍氣命中主目標）、
    // 暴擊期望、屬性抗性後（技能屬性部分吃 35% 抗性、持續傷害吃全抗性且只計 55% 實現率）。
    const d = derived();
    const critMult = hasSupport('crit') ? 1.85 : 1.55;
    const critExp = 1 + d.crit * (critMult - 1);
    const defFactor = 100 / (100 + Math.max(0, monsterDef || 0));
    const basic = d.attack * 1.05 * critExp * defFactor; // 普攻隨機 0.95~1.15 期望 1.05
    const skillBase = skillDamage(false);
    const resistFactor = 1 - equippedResist() * 0.35;
    const main = skillBase * critExp * resistFactor;
    const chain = hasSupport('chain') ? skillBase * 0.18 * critExp * resistFactor : 0;
    const split = hasSupport('split') ? skillBase * 0.30 * critExp * resistFactor : 0;
    let dot = 0;
    elements().forEach((g) => {
      if (g.element === 'fire' || g.element === 'poison') dot += d.attack * 1.12 * (1 - combinedElementResist(g.element)) * 0.55;
    });
    const skillTotal = (main + chain + split) * defFactor + dot * defFactor;
    return { avg: (skillTotal + basic * 2) / 3, basic, skillTotal };
  }
  function underLevelGap(monsterLevel) {
    // 越級壓制：怪物高玩家3級內不壓制（層級曲線平滑，第三層越2級仍可挑戰），
    // 超出部分每級增加下數與傷害壓力。12級打Lv20守關王 gap=5，明顯吃力；
    // 18級打守關王 gap=0，回到正常預期下數與壓力，黃/綠裝可穩定通關。
    return Math.max(0, (monsterLevel || S.level) - S.level - 3);
  }
  function targetHitsFor(role, monsterLevel) {
    // 強玩家下數略減、弱玩家略增但不爆增：戰力指數每偏離 1，下數只動 8%，夾在 0.88~1.08。
    const power = (mapAdaptation || computeAdaptation()).power;
    const adj = clamp(1 - (power - 1) * 0.08, 0.88, 1.08);
    // 五層預期下數逐層上調（見FLOOR_BALANCE）：一層小王28下→四層34下→五層守關王56下。
    // 再乘越級壓制，12級全藍打守關王預期約65下，戰鬥拉長到藥水見底；
    // 18級黃/綠裝回到約53下預期，穩定但要喝水走位。
    const baseHits = mapBalance().hits[role] || TARGET_HITS[role];
    const underMult = 1 + Math.min(0.90, underLevelGap(monsterLevel) * 0.045); // 封頂+90%（舊+45%越13級即封頂，圖08與圖06同壓制）
    return baseHits * adj * underMult;
  }
  function pressureAttack(role, baseAtk, ad, monsterLevel) {
    // 怪物傷害壓力地板：單擊淨傷害（扣玩家防禦後）約佔玩家血盾池的固定比例，強者略高、弱者略低。
    // 適應縮放保留，地板優先取大，避免只厚血不痛、強玩家無感。
    // 五層傷害壓力逐層上調（見FLOOR_BALANCE），再乘越級壓制：
    // 一層新手會掉血但打得贏，二三層吃力需換裝，四五層黃/綠裝才站得住。
    if (role === 'mage') return baseAtk * ad.atk * difficultyData().dmgMult; // 法師靠增益，不靠直傷；難度傷倍率照表
    const d = derived();
    const pct = mapBalance().pressure[role] || mapBalance().pressure.front;
    const adj = clamp(1 + (ad.power - 1) * 0.10, 0.90, 1.12);
    const underMult = 1 + Math.min(1.10, underLevelGap(monsterLevel) * 0.055); // 封頂+110%（舊+50%）
    const floorRaw = (d.maxHp + d.maxShield) * pct * 0.82 * adj * underMult + d.defence * 0.45; // 同級壓力x0.82抵銷續航校準，同級帶維持好打、長戰越級靠續航衰減擋
    return Math.max(baseAtk * ad.atk, floorRaw) * difficultyData().dmgMult; // 難度傷倍率：普通x1.0、困難x1.4
  }
  function hasSupport(id) { return S.supports.includes(id); }
  function elements() { return S.supports.map((id) => D.supports[id]).filter((g) => g && g.element); }
  function weaponColor() {
    const els = elements();
    if (els.length >= 2) return '#c792ff';
    if (els.length === 1) return els[0].color;
    return S.weapon === 'greatsword' ? '#ffd36e' : '#d9e6ff';
  }
  function save(show) {
    syncProgressionAliases();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); if (show) toast('已存檔到本機瀏覽器'); }
    catch (e) { toast('存檔失敗：瀏覽器不允許 localStorage'); }
  }
  function log(msg) {
    const el = $('log'); const div = document.createElement('div'); div.textContent = msg;
    el.prepend(div); while (el.children.length > 40) el.lastChild.remove();
  }
  function toast(msg) {
    const el = $('toast'); el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }
  function objective(msg) { $('objective').textContent = msg; }
  function floater(x, y, text, color) { floaters.push({ x: x + (Math.random() * 44 - 22), y: y - (floaters.length % 3) * 16, text, color: color || '#fff', t: 0 }); }

  let gemPickerSlot = 0;
  const gemGlyph = { none: '○', chain: '⚡', lifesteal: '♥', crit: '◎', split: '✦', fire: '炎', poison: '毒', ice: '冰' };
  function buildSupportUI() {
    const wrap = $('supportSlots'); wrap.innerHTML = '';
    const board = document.createElement('div'); board.className = 'gemBoard';
    const slots = document.createElement('div'); slots.className = 'gemSlots';
    const center = document.createElement('div'); center.className = 'gemCenter';
    center.innerHTML = '<span class="gemOrb" style="background:radial-gradient(circle at 35% 30%,#fff,#3d8bff 48%,#14100a);color:#7dd7ff">⚡</span>' +
      '<b>主技能・裂地斬</b><small>主技能＋輔助寶石・即時生效<br>熟練 ' + S.skillCasts + ' 次</small>';
    slots.appendChild(center);
    S.supports.forEach((value, i) => {
      const gem = D.supports[value];
      const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'gemSlot slotPos' + i;
      btn.setAttribute('aria-label', '輔助寶石槽 ' + (i + 1) + '：' + gem.name + '，點選更換');
      btn.innerHTML = '<span class="gemOrb" style="background:radial-gradient(circle at 35% 30%,#fff,' + gem.color + ' 48%,#14100a);color:' + gem.color + '">' + (gemGlyph[value] || '◆') + '</span>' +
        '<small>輔助 ' + (i + 1) + '<br>' + gem.name.replace('輔助', '') + '</small>';
      btn.addEventListener('click', () => openGemPicker(i));
      slots.appendChild(btn);
    });
    board.appendChild(slots); wrap.appendChild(board);
  }
  function openGemPicker(slot) {
    setPanel(false);
    gemPickerSlot = slot;
    $('gemPickerTitle').textContent = '選擇輔助寶石・槽 ' + (slot + 1) + '（1帶4）';
    const grid = $('gemPickerGrid'); grid.innerHTML = '';
    Object.keys(D.supports).forEach((id) => {
      const gem = D.supports[id];
      const duplicate = id !== 'none' && S.supports.some((v, j) => j !== slot && v === id);
      const btn = document.createElement('button'); btn.type = 'button';
      btn.className = 'gemChoice' + (S.supports[slot] === id ? ' selected' : '');
      btn.disabled = duplicate;
      btn.innerHTML = '<span class="gemOrb" style="background:radial-gradient(circle at 35% 30%,#fff,' + gem.color + ' 48%,#14100a);color:' + gem.color + '">' + (gemGlyph[id] || '◆') + '</span>' +
        '<b>' + gem.name + '</b><small>' + (duplicate ? '已鑲在其他槽' : gem.desc) + '</small>';
      btn.addEventListener('click', () => {
        S.supports[slot] = id; save(false); buildSupportUI(); refreshUI(); closeGemPicker();
        toast('寶石連結已更新：' + gem.name); log('換輔助 ' + (slot + 1) + '：' + gem.name);
      });
      grid.appendChild(btn);
    });
    $('gemPicker').classList.remove('hidden');
  }
  function closeGemPicker() { $('gemPicker').classList.add('hidden'); }
  function buildLootFilterUI() {
    const wrap = $('lootFilterColors'); wrap.innerHTML = '';
    D.rarities.forEach((r) => {
      const label = document.createElement('label'); label.title = r.name + '：' + r.func;
      label.innerHTML = '<input type="checkbox" data-filter-color="' + r.id + '"><i style="background:' + r.color + ';color:' + r.color + '"></i>' + r.short;
      const input = label.querySelector('input'); input.checked = !!S.beamFilterColors[r.id];
      input.addEventListener('change', () => { S.beamFilterColors[r.id] = input.checked; save(false); refreshUI(); });
      wrap.appendChild(label);
    });
  }

  function affixText(a) {
    const signed = (a.value > 0 ? '+' : '') + a.value;
    return (a.value < 0 ? '【負詞綴】' : '') + a.name + ' ' + signed + a.unit +
      '（' + a.min + '～' + a.max + a.unit + '，Roll ' + a.roll + '%' + (a.value >= 0 && a.roll >= 95 ? '・滿Roll' : '') + '）';
  }
  function affixHtml(a) {
    const text = affixText(a);
    return a.value < 0 ? '<span class="negativeAffix">' + text + '</span>' : text;
  }
  function negativeAffixScore(it) {
    const weight = { '力量': 1, '體質': 1, '暴擊': 1.5, '吸血': 1.5, '掉寶': 0.7, '火抗': 0.5, '冰抗': 0.5, '毒抗': 0.5, '攻速': 1.2, '護盾': 0.4 };
    return (it.affixes || []).filter((a) => a.value < 0)
      .reduce((sum, a) => sum + Math.abs(a.value) * (weight[a.name] || 1), 0);
  }
  function negativeAffixText(it) {
    const negatives = (it.affixes || []).filter((a) => a.value < 0);
    return negatives.length ? negatives.map(affixText).join('、') : '';
  }
  function itemRollText(it) {
    const roll = Math.round(it.rollPct || 0);
    return 'Roll ' + roll + '%' + (roll >= 95 ? '・極品' : '');
  }
  function itemDetailText(it) {
    const kind = itemKind(it);
    const kindText = kind === 'greatsword' ? '・雙手巨劍（輸出姿態，不可配盾）'
      : kind === 'oneHand' ? '・單手劍（可配盾牌）'
      : kind === 'shield' ? '・盾牌（格擋／護盾／防禦，坦克姿態）' : '';
    const setText = '部位：' + (it.equipPartLabel || it.setPartLabel || '主手武器') + kindText + '｜' + (it.rarity === 'white'
      ? '白胚子（可穿戴／鐵匠材料價值 ' + (it.materialValue || 2) + '）'
      : it.setName + '・共鳴（穿3/6/9/12件）');
    const affixTextAll = it.affixes && it.affixes.length ? it.affixes.map(affixText).join('、') : it.affix;
    return 'T' + (it.baseTier || 1) + '底材｜' + setText + '｜' + affixTextAll + '｜' + itemRollText(it);
  }
  function itemDetailHtml(it) {
    const plain = itemDetailText(it);
    if (!it.affixes || !it.affixes.length) return plain;
    const affixPlain = it.affixes.map(affixText).join('、');
    const affixHtmlAll = it.affixes.map(affixHtml).join('、');
    return plain.replace(affixPlain, affixHtmlAll);
  }
  function itemLineHtml(it) {
    return '<span class="r-' + it.rarity + '">' + it.rarityName + '｜' + it.name + '</span>（' + itemDetailHtml(it) + '）';
  }
  function ownedSetPartsByRarity(rarityId) {
    const owned = new Set();
    D.setParts.forEach((part) => { // 已穿戴先算集齊進度
      const it = S.equipped && S.equipped[part.id];
      if (it && it.rarity === rarityId) owned.add(part.id);
    });
    (S.loot || []).forEach((it) => {
      if (it.rarity !== rarityId) return;
      const family = itemFamily(it);
      if (family) { // 背包戒指耳環可任一邊，自動補缺的那邊
        const missingSlot = familySlots(family).find((slot) => !owned.has(slot));
        if (missingSlot) owned.add(missingSlot);
      } else if (it.setPart) owned.add(it.setPart);
    });
    return owned;
  }
  function setProgressTextFor(rarityId) {
    const owned = ownedSetPartsByRarity(rarityId);
    const parts = D.setParts.map((part) => (owned.has(part.id) ? '✓' : '○') + part.label).join(' ');
    return setNameOf(rarityId) + ' ' + owned.size + '/12（' + parts + '）' + (owned.size >= 12 ? '・12件全套' : '');
  }
  function allSetProgressText() {
    return ['green', 'blue', 'yellow', 'purple'].map(setProgressTextFor).join('｜') +
      '｜橘傳說套（困難以上）／金神話套（融合）正式版追求';
  }
  function weaponStanceForItem(it) {
    return itemKind(it) === 'greatsword' ? 'greatsword' : 'shield';
  }
  function stanceLabel(stance) { return stance === 'greatsword' ? '雙手巨劍（輸出）' : '單手劍＋盾牌（坦克）'; }
  function panelScore(d) {
    return d.attack * 2 + d.defence * 2 + d.maxHp / 8 + d.maxShield / 8 + d.maxMp / 10 +
      d.crit * 120 + d.block * 120 + d.lifesteal * 100 + d.attackSpeed * 80 + d.speed / 10 + d.mfPanel;
  }
  function candidateForEquip(it) {
    // 穿戴候選狀態：戒指耳環自動放空邊、兩邊滿比較面板換較弱邊；
    // 雙手巨劍卸盾、穿盾卸巨劍。比較與實際穿戴共用同一套邏輯。
    const build = (targetSlot) => {
      const candidate = Object.assign({}, S.equipped);
      const removed = [];
      const old = candidate[targetSlot] || null;
      if (old && old !== it) removed.push(old);
      candidate[targetSlot] = it;
      if (itemKind(it) === 'greatsword' && candidate.shield) {
        removed.push(candidate.shield); candidate.shield = null;
      }
      if (targetSlot === 'shield' && candidate.weapon && itemKind(candidate.weapon) === 'greatsword') {
        removed.push(candidate.weapon); candidate.weapon = null;
      }
      return { equipped: candidate, removed, targetSlot, stance: stanceForEquipped(candidate, weaponStanceForItem(it)) };
    };
    const family = itemFamily(it);
    if (!family) return build(it.equipPart);
    const slots = familySlots(family);
    const emptySlot = slots.find((slot) => !S.equipped[slot]);
    if (emptySlot) return build(emptySlot);
    const options = slots.map(build);
    options.sort((a, b) => panelScore(derived(b.equipped, b.stance)) - panelScore(derived(a.equipped, a.stance)));
    return options[0];
  }
  function panelDiffText(before, after) {
    const fields = [
      ['attack', '攻擊', 1], ['defence', '防禦', 1], ['maxHp', 'HP', 0], ['maxShield', '護盾', 0],
      ['maxMp', 'MP', 0], ['speed', '移速', 1],
      ['crit', '暴擊%', 100], ['block', '格擋%', 100], ['lifesteal', '吸血%', 100],
      ['attackSpeed', '攻速%', 100], ['mfPanel', '掉寶', 1]
    ];
    const parts = fields.map(([key, label, scale]) => {
      const diff = (after[key] - before[key]) * (scale || 1);
      if (Math.abs(diff) < 0.05) return '';
      const shown = (diff > 0 ? '+' : '') + (Math.round(diff * 10) / 10);
      return '<span class="' + (diff > 0 ? 'up' : 'down') + '">' + label + ' ' + shown + '</span>';
    }).filter(Boolean);
    [['fire', '火抗'], ['ice', '冰抗'], ['poison', '毒抗']].forEach(([key, label]) => {
      const diff = (after.resistances[key] || 0) - (before.resistances[key] || 0);
      if (Math.abs(diff) < 0.05) return;
      parts.push('<span class="' + (diff > 0 ? 'up' : 'down') + '">' + label + ' ' + (diff > 0 ? '+' : '') + diff + '</span>');
    });
    return parts.length ? parts.join('、') : '面板無變化';
  }
  function itemCompareText(it, current) {
    const before = current || derived();
    const cand = candidateForEquip(it);
    const after = derived(cand.equipped, cand.stance);
    const removedText = cand.removed.length ? '，換下 ' + cand.removed.map((x) => x.name).join('、') + ' 回背包' : '，目前空槽';
    const stanceText = before.stance !== after.stance
      ? '｜姿態 ' + stanceLabel(before.stance) + ' → ' + stanceLabel(after.stance) : '｜姿態 ' + stanceLabel(after.stance);
    const targetPart = D.setParts.find((part) => part.id === cand.targetSlot);
    const negativeText = negativeAffixText(it);
    return '穿戴比較（' + (targetPart ? targetPart.label : it.equipPartLabel) + removedText + stanceText + '）：' + panelDiffText(before, after) +
      (negativeText ? '｜<span class="negativeWarning">注意負詞綴：' + negativeText + '</span>' : '');
  }
  function resonanceText() {
    const counts = derived().equipBonuses.setCounts;
    const names = Object.keys(counts);
    if (!names.length) return '套裝共鳴：尚未穿戴套裝（白胚子無套裝，其餘顏色穿3/6/9/12件觸發）';
    return '套裝共鳴：' + names.map((name) => name + ' 已穿 ' + counts[name] + '/12' +
      (counts[name] >= 12 ? '（12件全套共鳴）' : counts[name] >= 9 ? '（9件共鳴）' : counts[name] >= 6 ? '（6件共鳴）' : counts[name] >= 3 ? '（3件共鳴）' : '（再' + (3 - counts[name]) + '件觸發3件共鳴）')).join('｜');
  }
  function applyMaxDelta(before, after) {
    // 上限增加時當前HP/護盾同步補上差額；上限減少由 refreshUI 夾回。
    if (after.maxHp > before.maxHp) player.hp += after.maxHp - before.maxHp;
    if (after.maxShield > before.maxShield) player.shield += after.maxShield - before.maxShield;
  }
  function equipItem(index) {
    const it = S.loot[index]; if (!it) return;
    normalizeItem(it);
    const before = derived();
    const cand = candidateForEquip(it);
    S.loot.splice(index, 1);
    S.equipped = cand.equipped;
    const targetPart = D.setParts.find((part) => part.id === cand.targetSlot);
    if (targetPart) {
      it.equipPart = targetPart.id; it.equipPartLabel = targetPart.label;
      if (it.rarity !== 'white') { it.setPart = targetPart.id; it.setPartLabel = targetPart.label; }
    }
    cand.removed.forEach((old) => {
      const oldFamily = itemFamily(old);
      if (oldFamily) { // 換下來的戒指耳環回背包後恢復左右任一
        old.equipPart = oldFamily; old.equipPartLabel = familyLabel(oldFamily);
        if (old.rarity !== 'white') { old.setPart = oldFamily; old.setPartLabel = old.equipPartLabel; }
      }
      S.loot.unshift(old);
    }); // 舊裝／被姿態卸下的盾或巨劍回背包，不消失
    S.weapon = cand.stance;
    const after = derived(); applyMaxDelta(before, after);
    toast('已穿戴 ' + it.name + '（' + it.equipPartLabel + '）・' + stanceLabel(after.stance));
    log('穿戴裝備：' + it.rarityName + ' ' + it.name + '（' + itemDetailText(it) + '）' +
      (cand.removed.length ? '，換下 ' + cand.removed.map((x) => x.name).join('、') + ' 回背包' : '') +
      '｜姿態 ' + stanceLabel(before.stance) + ' → ' + stanceLabel(after.stance) +
      '｜面板變化：' + panelDiffText(before, after).replace(/<[^>]+>/g, ''));
    save(false); refreshUI();
    if (!$('modal').classList.contains('hidden') && $('modalContent').dataset.view === 'blacksmith') showBlacksmith();
  }
  function unequipItem(partId) {
    const it = S.equipped[partId]; if (!it) return;
    const before = derived();
    S.equipped[partId] = null;
    const family = itemFamily(it);
    if (family) {
      it.equipPart = family; it.equipPartLabel = familyLabel(family);
      if (it.rarity !== 'white') { it.setPart = family; it.setPartLabel = it.equipPartLabel; }
    }
    S.loot.unshift(it);
    S.weapon = stanceForEquipped(S.equipped, 'shield');
    const after = derived();
    toast('已卸下 ' + it.name + '，回背包');
    log('卸下裝備：' + it.name + '（' + it.equipPartLabel + '）｜面板變化：' + panelDiffText(before, after).replace(/<[^>]+>/g, ''));
    save(false); refreshUI();
  }

  function switchWeaponStance() {
    // 姿態切換以背包裝備為準：切雙手要背包有雙手巨劍；切劍盾要背包有單手劍（盾牌再從背包穿）。
    const stance = derived().stance;
    const wantKind = stance === 'shield' ? 'greatsword' : 'oneHand';
    let best = -1, bestScore = -1;
    S.loot.forEach((it, idx) => {
      normalizeItem(it);
      if (itemKind(it) !== wantKind) return;
      const score = (it.value || 0) + (it.rollPct || 0);
      if (score > bestScore) { bestScore = score; best = idx; }
    });
    if (best < 0) {
      toast(wantKind === 'greatsword' ? '背包沒有雙手巨劍，刷圖或鐵匠打造取得' : '背包沒有單手劍，刷圖或鐵匠打造取得');
      return;
    }
    equipItem(best);
    if (wantKind === 'oneHand' && !S.equipped.shield) {
      const shieldIdx = S.loot.findIndex((it) => itemKind(normalizeItem(it)) === 'shield');
      if (shieldIdx >= 0) equipItem(shieldIdx); // 有盾自動配上，完整劍盾姿態
    }
  }
  let lastOneClickText = '';
  function oneClickMode() { return S.oneClickMode === 'set' ? 'set' : 'power'; }
  function oneClickModeLabel(mode) { return mode === 'set' ? '同套裝優先' : '最高戰力'; }
  function oneClickCandidatePool() {
    const pool = [];
    D.setParts.forEach((part) => { if (S.equipped[part.id]) pool.push(normalizeItem(S.equipped[part.id])); });
    (S.loot || []).forEach((it) => pool.push(normalizeItem(it)));
    return pool;
  }
  function itemAffixScore(it) {
    const weight = { '力量': 2.2, '體質': 2.2, '暴擊': 1.3, '吸血': 1.1, '掉寶': 0.35, '火抗': 0.8, '冰抗': 0.8, '毒抗': 0.8, '攻速': 0.9, '護盾': 1 / 7 };
    return (it.affixes || []).reduce((sum, a) => sum + a.value * (weight[a.name] || 1), 0);
  }
  function itemTierRank(it) {
    return { white: 0, blue: 1, green: 2, yellow: 3, purple: 4, orange: 6, gold: 8 }[it.rarity] || 0;
  }
  function detectHighestTier(pool) {
    const rank = pool.reduce((max, it) => Math.max(max, itemTierRank(it)), 0);
    const items = pool.filter((it) => itemTierRank(it) === rank);
    const rarity = items.length ? rarityOf(items[0].rarity) : rarityOf('white');
    return { rank, rarity, count: items.length };
  }
  function itemCraftScore(it) {
    // 顏色工藝價值：黃六詞綴工藝基底、綠專門套裝、紫技能改造、橘核心、金融合都高於藍單項特化。
    // 工藝分隨 Roll 放大；藍滿 Roll 另給特化獎勵，讓極品藍有機會勝過普通黃，但不再靠件數硬壓全黃。
    const colorValue = { white: 0, blue: 7, green: 20, yellow: 24, purple: 34, orange: 48, gold: 64 };
    const roll = clamp(it.rollPct || 0, 0, 100);
    let score = (colorValue[it.rarity] || 0) * (0.3 + roll / 100 * 0.7);
    if (it.rarity === 'blue' && roll >= 95) score += 18;
    else if (it.rarity === 'blue' && roll >= 90) score += 8;
    return score;
  }
  function itemOneClickScore(it) {
    const tier = { white: 0, blue: 1, green: 2, yellow: 3, purple: 4, orange: 6, gold: 8 }[it.rarity] || 0;
    return tier * 4 + itemAffixScore(it) + itemCraftScore(it) +
      ((it.rollPct || 0) - 50) * 0.08 - negativeAffixScore(it) * 5;
  }
  function combatPanelScore(d) {
    const resist = (d.resistances.fire || 0) + (d.resistances.ice || 0) + (d.resistances.poison || 0);
    return d.attack * 2.2 + d.defence * 2.4 + d.maxHp / 7 + d.maxShield / 7 + d.maxMp / 12 +
      d.crit * 130 + d.block * 130 + d.lifesteal * 110 + d.attackSpeed * 90 +
      d.speed / 20 + d.mfPanel * 0.35 + resist * 0.8;
  }
  function resonanceScore(setCounts) {
    // 共鳴實際效果已進 derived 面板（攻擊/HP%/暴擊/吸血/防禦/格擋）；這裡再依觸發門檻給選擇權重。
    // 綠專門套裝與黃工藝套完整權重，藍共鳴只有 42%，和實際共鳴縮放一致。
    const rarityBySetName = {};
    Object.keys(D.setsByRarity).forEach((rarity) => { rarityBySetName[D.setsByRarity[rarity]] = rarity; });
    return Object.keys(setCounts || {}).reduce((sum, setName) => {
      const count = setCounts[setName];
      const scale = rarityBySetName[setName] === 'blue' ? 0.42 : 1;
      let value = 0;
      if (count >= 3) value += 18;
      if (count >= 6) value += 22;
      if (count >= 9) value += 30;
      if (count >= 12) value += 26;
      return sum + value * scale;
    }, 0);
  }
  function evaluateOneClickLoadout(loadout, stance, seedSetName) {
    const selected = Object.values(loadout).filter(Boolean);
    const panelData = derived(loadout, stance);
    const setCounts = Object.assign({}, panelData.equipBonuses.setCounts);
    const dominant = Object.keys(setCounts).sort((a, b) => setCounts[b] - setCounts[a])[0] || null;
    const dominantCount = dominant ? setCounts[dominant] : 0;
    const colorCounts = {};
    const tierCounts = {};
    selected.forEach((it) => {
      colorCounts[it.rarity] = (colorCounts[it.rarity] || 0) + 1;
      const rank = itemTierRank(it);
      tierCounts[rank] = (tierCounts[rank] || 0) + 1;
    });
    const panel = combatPanelScore(panelData);
    const craft = selected.reduce((sum, it) => sum + itemCraftScore(it), 0);
    const resonance = resonanceScore(setCounts);
    const rollBonus = selected.reduce((sum, it) => sum + ((it.rollPct || 0) - 50) * 0.08, 0);
    const negativeTotal = selected.reduce((sum, it) => sum + negativeAffixScore(it), 0);
    const negativePenalty = negativeTotal * 5;
    const filledBonus = selected.length * 8;
    // 最高戰力模式同套裝只加權、不先比件數：每件主套 +2.2 分，湊套有價值但壓不過黃六詞綴的面板與工藝差距。
    const setWeight = dominantCount * 2.2;
    const score = panel + craft + resonance + rollBonus + filledBonus + setWeight - negativePenalty;
    return {
      equipped: loadout, stance, seedSetName,
      setName: dominant, setCount: dominantCount, setCounts, colorCounts, tierCounts,
      filled: selected.length,
      negativeTotal,
      severeNegatives: selected.filter((it) => negativeAffixScore(it) >= 4),
      rollTotal: selected.reduce((sum, it) => sum + (it.rollPct || 0), 0),
      panel, craft, resonance, rollBonus, negativePenalty, setWeight, score,
      signature: D.setParts.map((part) => {
        const it = loadout[part.id];
        return it ? poolItemSignature(it) : '-';
      }).join('|')
    };
  }
  function poolItemSignature(it) {
    return [it.rarity, it.name, it.rollPct, (it.affixes || []).map((a) => a.name + a.value).join(',')].join(':');
  }
  function compareOneClickOptions(a, b, mode) {
    // 階級基準優先於模式：逐階比較件數（金>橘>紫>黃>綠>藍>白）。
    // 有黃裝的部位就先換黃裝，缺黃才依序用綠/藍/白補；低階藍套件數再多也不能壓高階黃裝。
    for (const rank of [8, 6, 4, 3, 2, 1, 0]) {
      const diff = (b.tierCounts[rank] || 0) - (a.tierCounts[rank] || 0);
      if (diff) return diff;
    }
    if (mode === 'set') {
      return (b.setCount - a.setCount) || (b.filled - a.filled) || (b.score - a.score) || (b.panel - a.panel);
    }
    return (b.score - a.score) || (b.filled - a.filled) || (b.panel - a.panel) || (b.setCount - a.setCount);
  }
  function oneClickCandidatesFor(pool, partId, stance) {
    return pool.filter((it) => {
      if (partId === 'weapon') return itemKind(it) === (stance === 'greatsword' ? 'greatsword' : 'oneHand');
      if (partId === 'shield') return stance === 'shield' && itemKind(it) === 'shield';
      if (partId === 'ringLeft' || partId === 'ringRight') return itemFamily(it) === 'ring';
      if (partId === 'earringLeft' || partId === 'earringRight') return itemFamily(it) === 'earring';
      return it.equipPart === partId;
    });
  }
  function buildOneClickLoadout(pool, setName, stance, mode) {
    const loadout = emptyEquipped();
    const sortCandidates = (items) => items.slice().sort((a, b) => {
      const tierDiff = itemTierRank(b) - itemTierRank(a);
      if (tierDiff) return tierDiff; // 同部位先取最高階，缺高階才自然落到次階
      if (mode === 'set') {
        const aSet = setName && a.setName === setName ? 1 : 0;
        const bSet = setName && b.setName === setName ? 1 : 0;
        if (aSet !== bSet) return bSet - aSet;
      }
      const aScore = itemOneClickScore(a) + (mode === 'power' && setName && a.setName === setName ? 5 : 0);
      const bScore = itemOneClickScore(b) + (mode === 'power' && setName && b.setName === setName ? 5 : 0);
      return bScore - aScore;
    });
    ['ring', 'earring'].forEach((family) => {
      const topTwo = sortCandidates(oneClickCandidatesFor(pool, familySlots(family)[0], stance)).slice(0, 2);
      familySlots(family).forEach((slot, i) => { loadout[slot] = topTwo[i] || null; });
    });
    D.setParts.forEach((part) => {
      if (part.id.startsWith('ring') || part.id.startsWith('earring')) return;
      loadout[part.id] = sortCandidates(oneClickCandidatesFor(pool, part.id, stance))[0] || null;
    });
    return improveOneClickLoadout(pool, loadout, stance, setName, mode);
  }
  function improveOneClickLoadout(pool, loadout, stance, seedSetName, mode) {
    // 局部搜尋：逐部位試換背包每一件，以完整配裝綜合分決定，避免單部位貪心或套裝件數先行造成全藍壓全黃。
    let current = evaluateOneClickLoadout(loadout, stance, seedSetName);
    for (let round = 0; round < 8; round++) {
      let best = current;
      D.setParts.forEach((part) => {
        if (part.id === 'shield' && stance === 'greatsword') return;
        const usedElsewhere = new Set(D.setParts
          .filter((other) => other.id !== part.id)
          .map((other) => current.equipped[other.id]).filter(Boolean));
        const candidates = [null].concat(oneClickCandidatesFor(pool, part.id, stance)
          .filter((it) => !usedElsewhere.has(it)));
        candidates.forEach((candidate) => {
          if (candidate === current.equipped[part.id]) return;
          const trial = Object.assign({}, current.equipped);
          trial[part.id] = candidate;
          const evaluated = evaluateOneClickLoadout(trial, stance, seedSetName);
          if (compareOneClickOptions(evaluated, best, mode) < 0) best = evaluated;
        });
      });
      if (best === current) break;
      current = best;
    }
    return current;
  }
  function oneClickCompositionText(option) {
    const labels = { white: '白', green: '綠', blue: '藍', yellow: '黃', purple: '紫', orange: '橘', gold: '金' };
    return Object.keys(labels).filter((rarity) => option.colorCounts[rarity])
      .map((rarity) => labels[rarity] + option.colorCounts[rarity]).join('、') || '無裝備';
  }
  function oneClickScoreText(option) {
    const n = (v) => Math.round(v);
    return '綜合戰力 ' + n(option.score) + '（面板 ' + n(option.panel) + '＋工藝 ' + n(option.craft) +
      '＋共鳴 ' + n(option.resonance) + '＋Roll ' + n(option.rollBonus) + '＋同套加權 ' + n(option.setWeight) +
      '－負詞綴 ' + n(option.negativePenalty) + '）';
  }
  function refreshOneClickModeUI() {
    const mode = oneClickMode();
    document.querySelectorAll('[data-one-click-mode]').forEach((btn) => {
      const active = btn.dataset.oneClickMode === mode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    const equipBtn = $('oneClickEquipBtn');
    if (equipBtn) equipBtn.textContent = '一鍵換裝（' + oneClickModeLabel(mode) + '）';
  }
  function oneClickEquip() {
    if (!S.created) { showCreate(); return; }
    const pool = oneClickCandidatePool();
    if (!pool.length) { toast('背包與已穿戴都沒有裝備，先刷圖掉落'); return; }
    const mode = oneClickMode();
    const detectedTier = detectHighestTier(pool);
    const before = derived();
    const setNames = Array.from(new Set(pool.map((it) => it.setName).filter(Boolean)));
    const seeds = [null].concat(setNames);
    const options = [];
    seeds.forEach((setName) => {
      options.push(buildOneClickLoadout(pool, setName, 'shield', mode));
      options.push(buildOneClickLoadout(pool, setName, 'greatsword', mode));
    });
    options.sort((a, b) => compareOneClickOptions(a, b, mode));
    const best = options[0];
    const runnerUp = options.find((option) => option.signature !== best.signature) || null;
    const selected = new Set(Object.values(best.equipped).filter(Boolean));
    S.loot = pool.filter((it) => !selected.has(it));
    S.loot.forEach((it) => {
      const family = itemFamily(it);
      if (family) {
        it.equipPart = family; it.equipPartLabel = familyLabel(family);
        if (it.rarity !== 'white') { it.setPart = family; it.setPartLabel = it.equipPartLabel; }
      }
    });
    S.equipped = best.equipped;
    D.setParts.forEach((part) => {
      const it = S.equipped[part.id];
      if (!it) return;
      it.equipPart = part.id; it.equipPartLabel = part.label;
      if (it.rarity !== 'white') { it.setPart = part.id; it.setPartLabel = part.label; }
    });
    S.weapon = best.stance;
    const after = derived(); applyMaxDelta(before, after);
    const diff = panelDiffText(before, after);
    const negativeWarning = (best.negativeTotal >= 8 || best.severeNegatives.length)
      ? '警告：負詞綴偏重（總負分 ' + Math.round(best.negativeTotal * 10) / 10 + '）：' +
        Object.values(best.equipped).filter((it) => it && negativeAffixScore(it) > 0)
          .map((it) => it.name + ' ' + negativeAffixText(it)).join('；') + '。可手動換掉嚴重件。'
      : best.negativeTotal > 0 ? '含輕微負詞綴（總負分 ' + Math.round(best.negativeTotal * 10) / 10 + '），已在評分與面板差異扣除。' : '';
    const tierReason = '偵測最高階級：' + detectedTier.rarity.name + '（背包＋已穿戴共 ' + detectedTier.count +
      ' 件），以此階為基準逐部位換裝，缺部位才依下一階逐級補；同階同套裝優先，再比 Roll、負詞綴與綜合戰力。';
    const modeReason = mode === 'set'
      ? '同套裝優先模式在階級基準內先比主套件數，再比綜合戰力。'
      : '最高戰力模式在階級基準內比綜合戰力，同套裝另加權；低階藍套不能壓過高階黃裝。';
    const runnerText = runnerUp
      ? '次選為 ' + oneClickCompositionText(runnerUp) + '（' + (runnerUp.setName || '無主套') + ' ' + runnerUp.setCount + '/12，' +
        oneClickScoreText(runnerUp) + '），' + (mode === 'set'
          ? '主套件數' + (best.setCount === runnerUp.setCount ? '相同、綜合戰力較低' : '較少') + '。'
          : '階級基準或綜合戰力較低（綜合戰力差 ' + Math.round(best.score - runnerUp.score) + ' 分）。')
      : '';
    const headline = '一鍵換裝完成（' + oneClickModeLabel(mode) + '）：' + oneClickCompositionText(best) +
      '｜主套 ' + (best.setName ? best.setName + ' ' + best.setCount + '/12件' : '無') +
      '｜已填 ' + best.filled + '/12部位｜姿態 ' + stanceLabel(after.stance);
    lastOneClickText = headline + '｜' + tierReason + oneClickScoreText(best) + '。' + modeReason + runnerText +
      '｜換裝前後面板差異：' + diff.replace(/<[^>]+>/g, '') + '。' + negativeWarning;
    const resultHtml = headline + '<br>選擇理由：' + tierReason + oneClickScoreText(best) + '。' + modeReason + runnerText +
      '<br>換裝前後面板差異：' + diff +
      (negativeWarning ? '<br><span class="negativeWarning">' + negativeWarning + '</span>' : '');
    const resultEl = $('oneClickResult');
    if (resultEl) resultEl.innerHTML = resultHtml;
    toast('一鍵換裝完成（' + oneClickModeLabel(mode) + '）：' + oneClickCompositionText(best) + '・' + stanceLabel(after.stance) +
      (best.negativeTotal >= 8 || best.severeNegatives.length ? '・注意負詞綴偏重' : ''));
    log(lastOneClickText);
    save(false); refreshUI();
    if (resultEl) resultEl.innerHTML = resultHtml;
  }
  function starterEquipment() {
    // 新騎士起始單手劍＋盾牌（白胚子），一開始就是坦克姿態；雙手巨劍靠掉落／打造取得。
    const mk = (baseName, partId) => normalizeItem({
      rarity: 'white', name: baseName, equipPart: partId, affixes: [], rollPct: 50,
      affix: '底材固有・鍛造胚子（鐵匠材料）', materialValue: 3, value: 6
    });
    const equipped = emptyEquipped();
    equipped.weapon = mk('裂痕單手劍', 'weapon');
    equipped.shield = mk('守望盾牌', 'shield');
    return equipped;
  }
  function refreshUI() {
    refreshOneClickModeUI();
    const d = derived();
    S.weapon = d.stance; // 姿態以已穿戴主手武器為準：巨劍輸出、單手劍＋盾坦克
    player.hp = clamp(player.hp, 0, d.maxHp); player.mp = clamp(player.mp, 0, d.maxMp); player.shield = clamp(player.shield, 0, d.maxShield);
    $('hpFill').style.width = (player.hp / d.maxHp * 100) + '%';
    $('mpFill').style.width = (player.mp / d.maxMp * 100) + '%';
    $('xpFill').style.width = clamp(S.xp / xpNeed() * 100, 0, 100) + '%';
    $('hpOrbFill').style.height = (player.hp / d.maxHp * 100) + '%';
    $('mpOrbFill').style.height = (player.mp / d.maxMp * 100) + '%';
    $('hpOrbText').textContent = Math.ceil(player.hp) + '/' + d.maxHp;
    $('mpOrbText').textContent = Math.ceil(player.mp) + '/' + d.maxMp;
    $('hpText').textContent = 'HP ' + Math.ceil(player.hp) + ' / ' + d.maxHp;
    $('shieldFill').style.width = (d.maxShield ? player.shield / d.maxShield * 100 : 0) + '%';
    $('shieldText').textContent = '盾 ' + Math.ceil(player.shield) + ' / ' + d.maxShield;
    $('mpText').textContent = 'MP ' + Math.ceil(player.mp) + ' / ' + d.maxMp;
    $('xpText').textContent = 'Lv' + S.level + '　EXP ' + Math.floor(S.xp) + ' / ' + xpNeed();
    $('hudInfo').textContent = S.created ? (S.name + ' Lv' + S.level + ' 騎士｜金幣 ' + S.coins + '｜盾 ' + Math.ceil(player.shield) + '/' + d.maxShield + '｜EXP ' + Math.floor(S.xp) + '/' + xpNeed()) : '未創角';
    $('weaponBtn').textContent = d.stance === 'shield' ? '切換雙手巨劍' : '切換單手劍＋盾';
    $('autoBtn').textContent = '自動戰鬥：' + (auto ? '開' : '關');
    $('potionBtn').textContent = '喝紅水（' + S.hpPotions + '）';
    $('skillMeta').textContent = '熟練 ' + S.skillCasts + ' 次' + proficiencyLabel();
    const names = S.supports.map((id) => D.supports[id].name).join('＋');
    $('buildSummary').textContent = '裂地斬＋' + names + '｜預估技能傷害約 ' + Math.round(skillDamage(false)) + '｜暴擊 ' + Math.round(d.crit * 100) + '%';
    if ($('estimateBox')) $('estimateBox').innerHTML =
      '<div>預估傷害<b>' + Math.round(skillDamage(false)).toLocaleString() + '</b></div>' +
      '<div>連鎖跳躍<b>' + (hasSupport('chain') ? 2 : 0) + '</b></div>' +
      '<div>吸血<b>' + Math.round(((hasSupport('lifesteal') ? 0.12 : 0) + d.lifesteal) * 100) + '%</b></div>' +
      '<div>暴擊率<b>' + Math.round(d.crit * 100) + '%</b></div>';
    $('statGrid').innerHTML = Object.keys(D.statNames).map((k) => {
      const bonus = Math.round((d.effectiveStats[k] - S.stats[k]) * 10) / 10;
      return '<div class="stat"><span>' + D.statNames[k] + '</span><b>' + (Math.round(d.effectiveStats[k] * 10) / 10) +
        (bonus ? '<small style="color:#7dff9a">（裝備+' + bonus + '）</small>' : '') + '</b></div>';
    }).join('');
    $('equippedList').innerHTML = D.setParts.map((part) => {
      const it = S.equipped[part.id];
      if (!it) return '<div class="equippedRow empty"><span class="slot">' + part.label + '</span><span>' +
        (part.id === 'shield' && d.stance === 'greatsword' ? '雙手巨劍姿態不可配盾（盾牌在背包）' : '空槽（去背包點穿戴）') +
        '</span><span></span></div>';
      return '<div class="equippedRow"><span class="slot">' + part.label + '</span><span>' + itemLineHtml(it) + '</span>' +
        '<button type="button" class="miniBtn" data-unequip="' + part.id + '">卸下</button></div>';
    }).join('') + '<div class="resonanceLine">' + resonanceText() + '</div>';
    document.querySelectorAll('[data-unequip]').forEach((btn) =>
      btn.addEventListener('click', () => unequipItem(btn.dataset.unequip)));
    $('panelSummary').innerHTML = [
      ['姿態', stanceLabel(d.stance)],
      ['攻擊', Math.round(d.attack * 10) / 10], ['防禦', Math.round(d.defence * 10) / 10],
      ['HP上限', d.maxHp], ['護盾上限', d.maxShield], ['暴擊', Math.round(d.crit * 100) + '%'],
      ['格擋', Math.round(d.block * 100) + '%'], ['MP上限', d.maxMp], ['移速', Math.round(d.speed)],
      ['吸血', Math.round(d.lifesteal * 1000) / 10 + '%'], ['攻速', (d.attackSpeed >= 0 ? '+' : '') + Math.round(d.attackSpeed * 100) + '%'],
      ['火/冰/毒抗', d.resistances.fire + '/' + d.resistances.ice + '/' + d.resistances.poison],
      ['面板掉寶', Math.round(d.mfPanel)]
    ].map(([label, value]) => '<div>' + label + '<b>' + value + '</b></div>').join('');
    let fp = '<p class="muted">自由點：' + S.freePoints + '（每級 +2）</p>';
    if (S.freePoints > 0) {
      fp += '<div class="pointBtns">' + Object.keys(D.statNames).map((k) =>
        '<button type="button" data-point="' + k + '">' + D.statNames[k] + ' +1</button>').join('') + '</div>';
    }
    $('freePoints').innerHTML = fp;
    document.querySelectorAll('[data-point]').forEach((btn) => btn.addEventListener('click', () => {
      if (S.freePoints <= 0) return;
      S.freePoints--; S.stats[btn.dataset.point]++; save(false); refreshUI(); toast(D.statNames[btn.dataset.point] + ' +1');
    }));
    $('behaviorBox').textContent = '行為成長：' + Object.keys(D.statNames).map((k) => D.statNames[k] + ' +' + S.behavior[k].toFixed(1)).join('、') +
      '。揮砍長力量、挨打長體質、移動閃避長敏捷、施技長智力／精神、撿寶長魅力。';
    $('hpPotionRange').value = S.hpThreshold; $('mpPotionRange').value = S.mpThreshold;
    $('hpPotionOut').textContent = S.hpThreshold + '%'; $('mpPotionOut').textContent = S.mpThreshold + '%';
    $('potionInfo').textContent = '紅水 ' + S.hpPotions + ' 瓶、藍水 ' + S.mpPotions + ' 瓶。系統偵測低於門檻自動喝，手動鈕可緊急喝。';
    document.querySelectorAll('[data-filter-color]').forEach((input) => { input.checked = !!S.beamFilterColors[input.dataset.filterColor]; });
    $('mfGem').checked = S.mfGem;
    $('lootInfo').textContent = '不自動分解，全部進背包自行判斷；勾選只控制光柱顯示。面板MF ' + Math.round(d.mfPanel) +
      '（魅力＋打寶石+10），實際掉寶倍率 ' + d.mf.toFixed(2) + 'x（1+0.7ln遞減，面板100約1.49x）；密度加成進同一總池，只加數量與黃以下升階，綠紫橘閘門不突破。' +
      '章節定底材T階、難度混入下一階並定顏色上限：普通純本章T階、最高紫（王約5%、精英約1%，橘0%）；困難混30%下一階、橘極低；惡夢混50%下一階、紫常見；金融合不直接掉。綠套只精英/王。' + unlockProgressText() + '。屬性材料：' + [...new Map(D.stages.slice(0, D.openStageMax).map((f) => [f.element, f])).values()].map((f) => f.material + ' ' + ((S.elementMaterials || {})[f.element] || 0)).join('、') + '。套裝全色白除外：' +
      allSetProgressText() + '。綠套碎片 ' + (S.setFragments || 0) + '/' + D.setFragmentCost + '。世界線：第1區' + currentWorldline(1).name + '（腐敗' + segmentState(1).score + '）、第2區' + currentWorldline(5).name + '（腐敗' + segmentState(5).score + '），材料：' + worldlineMaterialsText() + '（鐵匠兌換/洗煉）。紫/橘自動拾取，其餘走近拾取。';
    $('lootList').innerHTML = S.loot.map((it, idx) =>
      '<li>' + itemLineHtml(it) + '<span class="compareText">' + itemCompareText(it, d) + '</span>' +
      '<span class="lootActions"><button type="button" class="equipBtn" data-equip="' + idx + '">穿戴（' + it.equipPartLabel + '）</button>' +
      '<button type="button" data-manual-decompose="' + idx + '">手動分解</button></span></li>').join('') ||
      '<li class="muted">尚無裝備掉落</li>';
    document.querySelectorAll('[data-equip]').forEach((btn) => btn.addEventListener('click', () => equipItem(Number(btn.dataset.equip))));
    document.querySelectorAll('[data-manual-decompose]').forEach((btn) => btn.addEventListener('click', () => manualDecompose(Number(btn.dataset.manualDecompose))));
  }
  function proficiencyLabel() {
    if (S.skillCasts >= 10000) return '・滿級';
    if (S.skillCasts >= 2000) return '・3級';
    if (S.skillCasts >= 500) return '・2級';
    if (S.skillCasts >= 100) return '・1級';
    return '・下一階 100 次';
  }

  function setPanel(open) {
    const panel = $('sidePanel'); if (!panel) return;
    panel.classList.toggle('collapsed', !open);
    panel.setAttribute('aria-hidden', open ? 'false' : 'true');
    const btn = $('panelToggle');
    if (btn) { btn.textContent = open ? '關閉面板' : '寶石面板'; btn.setAttribute('aria-expanded', open ? 'true' : 'false'); }
    setTimeout(fitCanvas, 240);
  }
  function panelOpen() { const p = $('sidePanel'); return p && !p.classList.contains('collapsed'); }
  function showModal(html, footerHtml) {
    setPanel(false);
    $('modalContent').innerHTML = html;
    $('modalContent').dataset.view = '';
    $('modalContent').scrollTop = 0;
    const footer = $('modalFooter');
    footer.innerHTML = footerHtml || '';
    footer.classList.toggle('hidden', !footerHtml);
    $('modalClose').classList.toggle('hidden', !S.created); // 未創角時不給叉叉，選明牌/盲盒即關閉
    $('modal').classList.remove('hidden');
  }
  function hideModal() { $('modal').classList.add('hidden'); $('modalFooter').innerHTML = ''; }

  function showCreate() {
    showModal(
      '<h1>創建騎士</h1><p>測試雛形只開放騎士。六維總和 60；明牌照騎士面板，盲盒亂數配比、賭形狀不賭強弱。</p>' +
      '<label>角色名稱<input id="createName" type="text" maxlength="12" value="Zhang"></label>' +
      '<div class="choiceGrid">' +
      '<button class="choice" id="createOpen" type="button"><strong>明牌騎士</strong><p>力13 體12 敏9 精8 智8 魅10<br>HP120、護盾40、MP48，穩定掌控。</p></button>' +
      '<button class="choice" id="createBlind" type="button"><strong>盲盒騎士</strong><p>總和60亂數分布，創角後揭曉。<br>可能力高、魅高或精神高，行為成長慢慢扳。</p></button>' +
      '</div><p class="muted">存檔只存在這台裝置的瀏覽器 localStorage，不上傳、不發布。</p>'
    );
    $('createOpen').addEventListener('click', () => createCharacter('open'));
    $('createBlind').addEventListener('click', () => createCharacter('blind'));
  }
  function blindStats() {
    const keys = Object.keys(D.knightStats); const stats = {};
    keys.forEach((k) => { stats[k] = 6; });
    let left = 60 - 36;
    while (left > 0) { const k = choice(keys); if (stats[k] < 18) { stats[k]++; left--; } }
    return stats;
  }
  function createCharacter(mode) {
    const name = ($('createName').value || '騎士').trim().slice(0, 12) || '騎士';
    S = defaultState(); S.created = true; S.name = name; S.mode = mode;
    S.equipped = starterEquipment(); S.weapon = 'shield';
    S.stats = mode === 'open' ? Object.assign({}, D.knightStats) : blindStats();
    resetPlayer(true); buildSupportUI(); buildLootFilterUI(); save(false); hideModal(); refreshUI();
    objective('村莊：傳送商人選地圖｜鐵匠分解/打造/洗煉');
    toast(mode === 'open' ? '明牌騎士創建完成' : '盲盒揭曉：' + Object.keys(D.statNames).map((k) => D.statNames[k] + S.stats[k]).join(' '));
    log('創角完成：' + name + '（' + (mode === 'open' ? '明牌' : '盲盒') + '）');
  }
  function resetPlayer(full) {
    const d = derived(); player.x = 210; player.y = 330;
    if (full) { player.hp = d.maxHp; player.mp = d.maxMp; player.shield = d.maxShield; }
    player.atkCd = 0; player.skillCd = 0; player.potionCd = 0; moveTarget = null;
  }

  function continueStageId() {
    const unlocked = clamp(S.unlockedStage || S.unlockedMap || 1, 1, D.openStageMax);
    const cleared = S.clearedStages || S.clearedMaps || [];
    if (!cleared.includes(unlocked)) return unlocked;
    return clamp(unlocked + 1, 1, D.openStageMax);
  }
  function showTeleport() {
    if (!S.created) { showCreate(); return; }
    const selDiff = resolveDifficulty(S.selectedDifficulty);
    const selDensity = densityData(S.selectedDensity).id;
    const continueId = continueStageId();
    const continueStage = mapData(continueId);
    if (!D.chapters.some((c) => c.id === teleportChapterId)) teleportChapterId = continueStage.chapterId;
    let chapter = D.chapters.find((c) => c.id === teleportChapterId) || D.chapters[0];
    let regions = D.regions.filter((r) => r.chapterId === chapter.id);
    if (!regions.some((r) => r.id === teleportRegionId)) {
      teleportRegionId = (continueStage.chapterId === chapter.id ? continueStage.regionId : regions[0].id);
    }
    const region = regions.find((r) => r.id === teleportRegionId) || regions[0];
    const clearedSet = new Set(S.clearedStages || S.clearedMaps || []);
    const chapterTabs = D.chapters.map((c) => {
      const total = 20;
      const done = D.stages.filter((f) => f.chapterId === c.id && clearedSet.has(f.id)).length;
      const openRegions = D.regions.filter((r) => r.chapterId === c.id && r.open).length;
      return '<button type="button" class="teleportTab' + (c.id === chapter.id ? ' selectedCard' : '') + '" data-chapter="' + c.id + '">' +
        '<b>' + c.name.split('・')[0] + '</b><small>Lv' + c.levelRange[0] + '-' + c.levelRange[1] + '｜T' + c.tier + '<br>' +
        (openRegions ? '可玩' + openRegions + '區' : '鎖定預覽') + '｜通關' + done + '/' + total + '</small></button>';
    }).join('');
    const regionTabs = regions.map((r) => {
      const done = D.stages.filter((f) => f.regionId === r.id && clearedSet.has(f.id)).length;
      const state = r.open ? (done === 4 ? '已通關' : '可玩') : '鎖定預覽';
      return '<button type="button" class="teleportRegion' + (r.id === region.id ? ' selectedCard' : '') + (r.open ? '' : ' locked') +
        '" data-region="' + r.id + '" style="border-color:' + r.elementColor + '">' +
        '<b>第' + r.id + '區・' + r.name + '</b><small>怪物 Lv' + r.levelRange[0] + '-' + r.levelRange[1] +
        '｜T' + r.tier + '<br>' + state + '｜通關' + done + '/4</small></button>';
    }).join('');
    const diffCards = D.difficulties.map((d) => {
      const unlocked = difficultyUnlocked(d.id);
      const selected = d.id === selDiff;
      return '<button type="button" class="teleportChip' + (unlocked ? '' : ' locked') + (selected ? ' selectedCard' : '') + '" data-diff="' + d.id + '">' +
        '<b>' + d.name + (selected ? ' ●' : unlocked ? '' : ' 🔒') + '</b><small>混下一T階 ' + Math.round(d.nextTierMix * 100) +
        '%｜最高' + d.maxColorName.split('・')[0] + '</small></button>';
    }).join('');
    const densityCards = D.densities.map((d) => {
      const selected = d.id === selDensity;
      return '<button type="button" class="teleportChip' + (selected ? ' selectedCard' : '') + '" data-density="' + d.id + '">' +
        '<b>' + d.name + (selected ? ' ●' : '') + '</b><small>' + d.note.split('，')[0] + '</small></button>';
    }).join('');
    const stageCard = (f) => {
      const open = f.id <= D.openStageMax;
      const unlocked = open && mapUnlocked(f.id);
      const cleared = clearedSet.has(f.id);
      const hardCleared = (S.hardClearedStages || S.hardClearedMaps || []).includes(f.id);
      const nightmareCleared = (S.nightmareClearedStages || S.nightmareClearedMaps || []).includes(f.id);
      const status = !open ? '🔒 鎖定預覽（美術未完成）' : unlocked
        ? (cleared ? '✓ 已通關，可重刷' + (hardCleared ? '｜困難✓' : '') + (nightmareCleared ? '｜惡夢✓' : '')
          : '可挑戰' + (S.level < f.monsterLevel ? '｜可越級' : ''))
        : '🔒 通關' + stageLabel(f.id - 1) + '解鎖';
      return '<button type="button" class="teleportStage' + (unlocked ? '' : ' locked') + (f.id === continueId ? ' continueStage' : '') +
        '" data-map="' + f.id + '" style="border-color:' + f.elementColor + '">' +
        '<span class="stageRoman">' + f.layerName + '</span><b>' + f.name + (f.id === continueId ? '・進度' : '') + '</b>' +
        '<small>' + dropInfoText(f.id, selDiff) +
        '<br><span style="color:' + f.elementColor + '">' + f.elementName + '屬性</span>・掉' + f.material +
        (f.bossName ? '<br>' + f.bossName : '') +
        '<br><strong>' + status + '</strong></small></button>';
    };
    const stageCards = D.stages.filter((f) => f.regionId === region.id).map(stageCard).join('');
    const worldlineHtml = region.open ? worldlineBarHtml((region.id - 1) * 4 + 1)
      : '<div class="worldlineBox"><p><b>第' + region.id + '區「' + region.name + '」鎖定預覽</b></p>' +
        '<p class="muted">100層資料已建立；本區場景美術、怪物與區域王尚未完成，目前不可進入。下方仍可查看怪物等級、T階、下一階混入比例與最高可掉顏色。</p></div>';
    showModal('<div class="teleportUI"><h2>傳送商人・25區×4層</h2>' +
      '<button type="button" id="continueProgress" class="continueProgress"><span>▶ 繼續上次進度</span>' +
      '<b>' + stageLabel(continueId) + '「' + continueStage.name + '」</b>' +
      '<small>' + difficultyData(selDiff).name + '・' + densityData(selDensity).name + '｜' + dropInfoText(continueId, selDiff) + '</small></button>' +
      '<p class="teleportProgress">' + unlockProgressText() + '</p>' +
      '<div class="teleportControls"><section><h3>難度</h3><div class="teleportChips difficultyChips">' + diffCards + '</div></section>' +
      '<section><h3>密度</h3><div class="teleportChips densityChips">' + densityCards + '</div></section></div>' +
      '<h3><span class="stepNo">1</span>選章節</h3><div class="teleportTabs">' + chapterTabs + '</div>' +
      '<h3><span class="stepNo">2</span>選區域｜' + chapter.name + '・T' + chapter.tier + '底材</h3><div class="teleportRegions">' + regionTabs + '</div>' +
      '<h3><span class="stepNo">3</span>選層數｜第' + region.id + '區・' + region.name + '</h3>' +
      '<div class="teleportStages">' + stageCards + '</div>' + worldlineHtml +
      '<p class="muted teleportNote">每層全部同等級怪；章節決定T階，難度混入下一階（困難30%、惡夢50%、地獄70%、混亂90%）並決定顏色上限。普通最高紫、橘0%；困難以上才掉橘；金靠融合不直接掉。等級未到會跳越級提示，同意就進。</p></div>',
      '<button id="closeModal" type="button" class="modalBigBtn">回村莊</button>');
    $('continueProgress').addEventListener('click', () => requestEnterMap(continueId, S.selectedDifficulty, S.selectedDensity, 'teleport'));
    document.querySelectorAll('[data-chapter]').forEach((btn) => btn.addEventListener('click', () => {
      teleportChapterId = Number(btn.dataset.chapter);
      const nextRegions = D.regions.filter((r) => r.chapterId === teleportChapterId);
      teleportRegionId = (continueStage.chapterId === teleportChapterId ? continueStage.regionId : nextRegions[0].id);
      showTeleport();
    }));
    document.querySelectorAll('[data-region]').forEach((btn) => btn.addEventListener('click', () => {
      teleportRegionId = Number(btn.dataset.region); showTeleport();
    }));
    document.querySelectorAll('[data-diff]').forEach((btn) => btn.addEventListener('click', () => {
      const d = difficultyData(btn.dataset.diff);
      if (d.id === 'hard' && !S.hardUnlocked) { toast('困難尚未解鎖：先打贏第1區IV區域王處刑者戈爾'); return; }
      if (d.id === 'nightmare' && !S.nightmareUnlocked) { toast('惡夢尚未解鎖：先打贏第2區IV區域王墮落主教馬拉基'); return; }
      if (!difficultyUnlocked(d.id)) { toast(d.name + '原型未開放：' + d.note); return; }
      S.selectedDifficulty = d.id; save(false); showTeleport();
    }));
    document.querySelectorAll('[data-density]').forEach((btn) => btn.addEventListener('click', () => {
      S.selectedDensity = btn.dataset.density; save(false); showTeleport();
    }));
    document.querySelectorAll('[data-map]').forEach((btn) => btn.addEventListener('click', () => {
      const mapId = Number(btn.dataset.map);
      if (mapId > D.openStageMax) { toast(stageLabel(mapId) + '未開放（鎖定預覽），不可進入'); return; }
      if (!mapUnlocked(mapId)) { toast(stageLabel(mapId) + '尚未解鎖：先通關' + stageLabel(mapId - 1)); return; }
      requestEnterMap(mapId, S.selectedDifficulty, S.selectedDensity, 'teleport');
    }));
    $('closeModal').addEventListener('click', hideModal);
  }

  function startMap(mapId, difficultyId, densityId) {
    if (inMap && monsters.length) { // 未通關就換圖＝放棄，世界線往腐敗推
      const ab = applyWorldlineShift('abandon', currentMap, currentDifficulty, currentDensity);
      log('放棄本輪：世界線腐敗 ' + ab.from + '→' + ab.to + '（' + ab.lineAfter.name + '）');
    }
    currentMap = clamp(mapId || currentMap || 1, 1, D.openStageMax);
    currentDifficulty = resolveDifficulty(difficultyId);
    currentDensity = densityData(densityId || S.selectedDensity).id;
    S.selectedDifficulty = currentDifficulty; S.selectedDensity = currentDensity;
    if (!mapUnlocked(currentMap)) { toast(stageLabel(currentMap) + '尚未解鎖'); showTeleport(); return; }
    inMap = true; wave = 0; mapLoot = []; mapKills = 0; mapHitStats = {}; mapElementMaterials = 0; mapWorldlineMaterials = 0; lastWorldlineShift = null;
    mapAdaptation = computeAdaptation();
    monsters = []; projectiles = []; drops = []; effects = [];
    resetPlayer(false); player.x = 300; player.y = 540; player.elementT = {}; updateCamera(0);
    const d = derived(); player.hp = Math.max(player.hp, d.maxHp * 0.85); player.mp = d.maxMp; player.shield = d.maxShield;
    spawnWave(); refreshUI(); save(false);
    const f = mapData(); const diff = difficultyData(); const dens = densityData();
    log('傳送進' + diff.name + stageLabel(f.id) + ' ' + f.name + '・' + dens.name + '（' + dropInfoText(f.id, currentDifficulty) + '，' + f.elementName + '屬性，' +
      currentWorldline().name + '腐敗' + segmentState().score + '，' + elementMemoryText() + '）' +
      '｜難度血x' + diff.hpMult + ' 傷x' + diff.dmgMult + ' 全抗' + Math.round(diff.resistPenalty * 100) + '% 精英詞綴' + diff.eliteAffixes[0] + '-' + diff.eliteAffixes[1] + '條' +
      '｜適應倍率 血x' + mapAdaptation.hp.toFixed(2) + ' 攻x' + mapAdaptation.atk.toFixed(2) + ' 防x' + mapAdaptation.def.toFixed(2) +
      '｜預期下數（含難度血倍率）前排約' + (targetHitsFor('front', f.monsterLevel) * diff.hpMult).toFixed(1) + '下 精英約' + (targetHitsFor('elite', f.monsterLevel) * diff.hpMult).toFixed(1) + '下 ' + (f.bossName || '小王') + '約' + (targetHitsFor('boss', f.monsterLevel) * diff.hpMult).toFixed(1) + '下');
  }
  function totalWaves() { return 3; }
  function spawnWave() {
    wave++;
    // 初/中/高密度（定案）：初1-2隻白怪；中3-4隻含1精英；高5-7隻含2精英加小王高頻。
    const packsByDensity = {
      low: [
        ['front'],
        ['front', 'ranged'],
        ['front', 'boss']
      ],
      mid: [
        ['front', 'ranged', 'mage'],
        ['front', 'ranged', 'mage', 'elite'],
        ['front', 'mage', 'elite', 'boss']
      ],
      high: [
        ['front', 'front', 'ranged', 'mage', 'elite', 'elite'],
        ['front', 'front', 'ranged', 'mage', 'elite', 'elite', 'boss'],
        ['front', 'ranged', 'mage', 'elite', 'elite', 'boss']
      ]
    };
    const packs = packsByDensity[currentDensity] || packsByDensity.mid;
    let pack = packs[Math.min(wave - 1, packs.length - 1)].slice();
    // 世界線改組成：光線精英退為前排（溫和）、裂隙法師增援、混沌變異在spawnMonster處理。
    const wl = currentWorldline();
    if (wl.id === 'light' && wave < totalWaves()) pack = pack.map((r) => r === 'elite' ? 'front' : r);
    if (wl.id === 'rift' && wave === 2 && !pack.includes('mage')) pack.push('mage');
    pack.forEach((role, i) => spawnMonster(role, i));
    const ad = mapAdaptation || computeAdaptation(); const rl = resistLabel(); const f = mapData();
    const diff = difficultyData(); const dens = densityData();
    const lp = levelPenalty();
    objective(stageLabel(f.id) + ' ' + f.name + '・' + diff.name + '・' + dens.name + ' 第' + wave + '/' + totalWaves() + '波｜' + wl.name + ' 腐敗' + segmentState().score + '｜' + dropInfoText(f.id, currentDifficulty) + (lp.active ? '｜等級懲罰 輸出-' + lp.outPct + '% 承傷+' + lp.inPct + '%' : '') + (rl ? '｜怪已' + rl : '') + '｜先殺法師');
    toast(wave === totalWaves() && f.bossName ? f.bossName + '與群落出現' : '第 ' + wave + ' 波群落出現');
  }
  function monsterLevelFor(role) {
    // 25區×4層：每一層全部同等級怪，精英與王同級但血量、詞綴與招式更強。
    return mapData().monsterLevel;
  }
  function spawnMonster(role, i) {
    const f = mapData();
    const level = monsterLevelFor(role);
    const xpUnit = 20 + level * 2; // 經驗隨怪物等級走；階級倍率小怪1x、精英3x、首領8x
    const scale = 1 + (level - 1) * 0.16;
    const atkScale = 1 + (level - 1) * 0.12;
    // 現有場景主題族群（第2區I-IV）：名稱與組成主題不同。
    const themeNames = {
      5: { front: '腐化樹精', ranged: '荊棘弓手', mage: '霧語祭司', elite: '荊棘守衛精英', boss: '小王・荊棘母樹' },
      6: { front: '巢穴蛛群', ranged: '毒液噴吐者', mage: '織網者', elite: '女王禁衛精英', boss: '小王・育母蜘蛛' },
      7: { front: '祭壇守衛', ranged: '符文弓手', mage: '祭壇祭司', elite: '符文光環精英', boss: '小王・祭壇看守者' },
      8: { front: '鮮血侍僧', ranged: '血弩手', mage: '鮮血祭司', elite: '大教堂騎士精英', boss: f.bossName }
    }[currentMap] || {};
    const templates = {
      front: { name: themeNames.front || '前排骸兵', hp: 72, atk: 9, def: 6, speed: 62, r: 23, xp: xpUnit, color: '#9aa3ad' },
      ranged: { name: themeNames.ranged || '遠程腐弓手', hp: 48, atk: 12, def: 4, speed: 52, r: 20, xp: xpUnit, color: '#b7d977' },
      mage: { name: themeNames.mage || '怪物法師', hp: 42, atk: 5, def: 3, speed: 48, r: 21, xp: xpUnit, color: '#c792ff' },
      elite: { name: themeNames.elite || '光環精英', hp: 150, atk: 14, def: 10, speed: 58, r: 28, xp: xpUnit * 3, color: '#ffb84d' },
      boss: { name: themeNames.boss || f.bossName || '小王・灰燼督軍', hp: 430, atk: 20, def: 14, speed: 54, r: 38, xp: xpUnit * 8, color: '#ff6b57' }
    };
    const t = templates[role];
    const base = {
      name: f.elementName + t.name, hp: t.hp * scale, atk: t.atk * atkScale,
      def: t.def + (level - 1) * 1.1, speed: t.speed + Math.min(10, level * 0.4),
      r: t.r, xp: Math.round(t.xp), level, color: role === 'boss' || role === 'elite' ? t.color : f.elementColor
    };
    // 適應型併入精英詞綴池（難度表條數：普通0-1、困難1-2）；小怪35%輕量版、王1條疊世界線招式。
    // 弱玩家（戰力指數<0.9）適應池加入遲緩型且權重高，遇弱則弱；低等但裝備強不算弱。
    const diff = difficultyData();
    const wl = currentWorldline();
    const weakPlayer = computeAdaptation().power < 0.9; // 只看戰力：全身黃低等越級不是弱玩家，不出遲緩型送頭（舊版等級<下限即弱，誤判）
    const adaptPool = () => {
      const pool = D.adaptTypes.slice();
      if (weakPlayer) pool.push(D.adaptWeakType, D.adaptWeakType, D.adaptWeakType);
      // 世界線詞綴池偏向：廢墟多高防、災厄多高傷/破盾、裂隙多抗淨化/高命中、光線少破盾/降攻。
      if (wl.id === 'ruins') pool.push('高防', '高防');
      if (wl.id === 'disaster') pool.push('高傷', '破盾');
      if (wl.id === 'rift') pool.push('抗淨化', '高命中');
      if (wl.id === 'light') return pool.filter((a) => a !== '破盾' && a !== '降攻');
      return pool;
    };
    let affixNames = []; let adaptLight = false;
    const rollAdapt = (count) => {
      const pool = adaptPool(); const picked = [];
      for (let k = 0; k < count && pool.length; k++) {
        const name = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
        if (!picked.includes(name)) picked.push(name);
        // 去掉同名權重複本，避免重複條
        for (let i = pool.length - 1; i >= 0; i--) if (pool[i] === name) pool.splice(i, 1);
      }
      return picked;
    };
    if (role === 'elite') {
      const count = diff.eliteAffixes[0] + Math.floor(Math.random() * (diff.eliteAffixes[1] - diff.eliteAffixes[0] + 1));
      affixNames = rollAdapt(count);
      if (wl.id === 'chaosline' && Math.random() < 0.5) { const extra = rollAdapt(1).filter((a) => !affixNames.includes(a)); affixNames = affixNames.concat(extra); }
    } else if (role === 'boss') {
      affixNames = rollAdapt(1);
    } else if (Math.random() < (wl.id === 'chaosline' ? 0.55 : 0.35)) {
      affixNames = rollAdapt(1); adaptLight = true;
    }
    const adaptScale = adaptLight ? 0.5 : 1; // 輕量版效果減半
    if (affixNames.includes('高傷')) base.atk *= 1 + 0.2 * adaptScale;
    if (affixNames.includes('高防')) base.def *= 1 + 0.3 * adaptScale;
    if (affixNames.includes(D.adaptWeakType)) { base.speed *= 0.65; base.atk *= 0.85; }
    if (wl.id === 'ruins' && role === 'front') { base.name = '遺物守衛'; base.def *= 1.25; }
    if (currentMap === 7 && role === 'elite') { base.def *= 1.15; base.hp *= 1.12; } // 第2區III精英自帶基礎光環（光環減速另計）
    if (wl.id === 'chaosline' && Math.random() < 0.3) base.name = '變異' + base.name;
    const back = role === 'mage' || role === 'ranged';
    const ad = mapAdaptation || computeAdaptation();
    const def = base.def * ad.def;
    // 血量預期下數地板優先：HP = 預期單次有效傷害 × 目標下數，與適應縮放血量取大。
    // 只乘適應倍率跟不上強玩家輸出，會被秒刀；地板直接錨定下數，全層適用。
    const expected = expectedActionDamage(def);
    const targetHits = targetHitsFor(role, level);
    const floorHp = Math.round(expected.avg * targetHits * diff.hpMult); // 難度血倍率疊在預期下數錨定上
    let scaledHp = Math.max(Math.round(base.hp * ad.hp * diff.hpMult), floorHp);
    scaledHp = Math.round(scaledHp * wl.hpMult); // 世界線數值壓小：光0.92～裂隙1.18
    if (affixNames.includes('厚血')) scaledHp = Math.round(scaledHp * (1 + 0.25 * adaptScale));
    monsters.push({
      role, name: base.name + (affixNames.length ? '【適應・' + affixNames.join('・') + (adaptLight ? '（輕）' : '') + '】' : '') +
        (role === 'boss' ? '【' + wl.bossMove + '】' : ''), affixes: affixNames, adaptLight, worldline: wl.id,
      x: clamp((back ? 240 : 0) + [1480, 1620, 1180][Math.min(wave - 1, 2)] + rand(-90, 90), 80, WORLD_W - 80),
      y: clamp([320, 760, 540][Math.min(wave - 1, 2)] + (i - 2) * 64 + rand(-24, 24), 110, WORLD_H - 80),
      r: base.r, hp: scaledHp, maxHp: scaledHp,
      atk: pressureAttack(role, base.atk, ad, level) * wl.dmgMult * (affixNames.includes('高傷') ? 1 + 0.1 * adaptScale : 1), def,
      speed: base.speed, xp: base.xp, monsterLevel: base.level, color: base.color,
      element: f.element, elementName: f.elementName, elementColor: f.elementColor,
      atkCd: rand(0.3, 1) * (affixNames.includes(D.adaptWeakType) ? 1.5 : 1), buffCd: rand(1.2, 2.2), buffT: 0, buffStacks: 0,
      shield: role === 'boss' && wl.id === 'ruins' ? Math.round(scaledHp * 0.15) : 0,
      dot: { fire: 0, poison: 0, ice: 0 }, dotAction: {}, dotT: 0, summoned: false, hitT: 0,
      expectedHits: targetHits * diff.hpMult * wl.hpMult * (affixNames.includes('厚血') ? 1 + 0.25 * adaptScale : 1), expectedDamage: expected.avg, hitsTaken: 0, lastActionId: 0
    });
  }

  function behaviorGain(key, amount) {
    S.behaviorXp[key] += amount;
    const need = 30 + S.behavior[key] * 18;
    if (S.behaviorXp[key] >= need) {
      S.behaviorXp[key] -= need; S.behavior[key] = Math.round((S.behavior[key] + 0.1) * 10) / 10;
      S.stats[key] = Math.round((S.stats[key] + 0.1) * 10) / 10;
      floater(player.x, player.y - 48, D.statNames[key] + '行為成長 +0.1', '#ffe36e');
    }
  }
  function gainXp(amount) {
    S.xp += amount;
    while (S.xp >= xpNeed()) {
      S.xp -= xpNeed(); S.level++; S.freePoints += 2;
      const d = derived(); player.hp = d.maxHp; player.mp = d.maxMp; player.shield = d.maxShield;
      toast('升級 Lv' + S.level + '，自由點 +2' + (S.level === 35 ? '｜副職業門檻已達（原型未實作）' : '')); log('升級 Lv' + S.level + '，自由點 +2' + (S.level === 35 ? '｜35級副職業門檻已達，原型尚未實作副職業，不假裝開放' : ''));
      effects.push({ type: 'ring', x: player.x, y: player.y, r: 20, t: 0, color: '#f4c95d' });
    }
  }
  function skillDamage(isCrit) {
    let dmg = derived().attack * playerAtkFactor() * (S.weapon === 'greatsword' ? 2.15 : 1.75);
    if (hasSupport('split')) dmg *= 1.12;
    if (elements().length) dmg *= 1 + elements().length * 0.08;
    if (isCrit) dmg *= hasSupport('crit') ? 1.85 : 1.55;
    return dmg;
  }
  function nearestMonster(maxDist, preferMage) {
    let best = null, bestScore = Infinity;
    monsters.forEach((m) => {
      const d = dist(player, m); if (d > maxDist) return;
      const score = d - (preferMage && m.role === 'mage' ? 260 : 0) - (m.role === 'boss' ? 25 : 0); // 自動強優先切法師（舊-90常被前排擋住先打前排，法師增益疊滿）
      if (score < bestScore) { bestScore = score; best = m; }
    });
    return best;
  }
  function damageMonster(m, raw, opts) {
    opts = opts || {};
    if (!monsters.includes(m)) return 0;
    let dmg = raw * rand(0.9, 1.1);
    dmg *= levelPenalty().outMult; // 等級懲罰：越級造成傷害降低
    dmg *= 100 / (100 + (m.def || 0)); // 怪物防禦（已含適應縮放）
    if (opts.element) dmg *= 1 - combinedElementResist(opts.element); // 持續傷害吃演化抗性＋本層同屬性抗性＋段落記憶
    if (opts.element && (m.affixes || []).includes('抗淨化')) dmg *= m.adaptLight ? 0.8 : 0.6; // 抗淨化適應：持續傷害再減
    else if (opts.applyElements && elements().length) dmg *= 1 - equippedResist() * 0.35; // 技能屬性部分吃抗性
    const isCrit = opts.canCrit && Math.random() < derived().crit;
    if (isCrit && !opts.critApplied) dmg *= hasSupport('crit') ? 1.85 : 1.55;
    if (opts.actionId && m.lastActionId !== opts.actionId) { m.lastActionId = opts.actionId; m.hitsTaken = (m.hitsTaken || 0) + 1; }
    if (m.shield > 0) { const absorbed = Math.min(m.shield, dmg); m.shield -= absorbed; dmg -= absorbed; }
    m.hp -= dmg; m.hitT = 0.12;
    floater(m.x, m.y - m.r - 8, Math.round(dmg) + (isCrit ? ' 暴擊' : ''), isCrit ? '#ffe36e' : (opts.color || '#fff'));
    if (opts.applyElements) {
      elements().forEach((g) => {
        const dur = (g.element === 'ice' ? 2.5 : 3.5) * (1 - combinedElementResist(g.element) * 0.6) *
          ((m.affixes || []).includes('抗淨化') ? (m.adaptLight ? 0.75 : 0.5) : 1);
        m.dot[g.element] = Math.max(m.dot[g.element], dur);
        if (!m.dotAction) m.dotAction = {};
        m.dotAction[g.element] = opts.actionId || m.lastActionId;
        S.elementUse[g.element]++;
      });
    }
    // 吸血續航校準（2026-12-26 自動練功實測）：全身黃裝備吸血可疊到20%+、加寶石12%，
    // 舊版有效吸血13~16%且隨怪物錨定血量等比回血，自動站樁長戰磨穿越21級。
    // 有效吸血封頂12%，再乘越級續航衰減 sqrt(輸出倍率)：越5約x0.89、越10約x0.77、越21約x0.45。
    const lifestealRate = Math.min(0.12, ((opts.lifesteal && hasSupport('lifesteal') ? 0.12 : 0) +
      (opts.noLifesteal ? 0 : derived().lifesteal)) * mapBalance().lifestealFactor) * Math.sqrt(levelPenalty().outMult);
    // 裝備吸血詞綴普攻/技能都生效；各層屬性侵蝕逐層壓吸血，不能靠吸血站樁磨王
    if (lifestealRate > 0 && dmg > 0) {
      const heal = dmg * lifestealRate; player.hp = clamp(player.hp + heal, 0, derived().maxHp);
      if (heal >= 1) floater(player.x, player.y - 42, '+' + Math.round(heal), '#7dff9a');
    }
    if (m.hp <= 0) killMonster(m);
    return dmg;
  }
  function killMonster(m) {
    monsters = monsters.filter((x) => x !== m);
    S.kills++; mapKills++; if (m.role === 'mage') S.mageKills++;
    const hs = mapHitStats[m.role] || (mapHitStats[m.role] = { count: 0, expected: 0, actual: 0 });
    hs.count++; hs.expected += m.expectedHits || TARGET_HITS[m.role] || 4; hs.actual += Math.max(1, m.hitsTaken || 1);
    const xpMult = xpSafetyMultiplier(m.monsterLevel || S.level);
    const xpGain = Math.max(1, Math.round(m.xp * xpMult * (1 + densityEffectiveBonus()))); // 密度經驗進邊際遞減池
    gainXp(xpGain); S.coins += Math.round(rand(4, 12) * (1 + ((m.monsterLevel || 1) - 1) * 0.18) * (m.role === 'boss' ? 12 : m.role === 'elite' ? 4 : 1));
    grantElementMaterial(m); grantWorldlineMaterial(m);
    behaviorGain('str', m.role === 'boss' ? 8 : 2);
    rollDrop(m);
    if (m.role === 'boss' && wave >= totalWaves()) grantSetFragment(); // 高密度小王高頻不刷碎片，碎片只尾波王
    log('擊殺 ' + m.name + ' Lv' + (m.monsterLevel || '?') + '，經驗 +' + xpGain +
      (xpMult < 1 ? '（安全帶外 x' + xpMult.toFixed(1) + '，等級差±5全額）' : '（安全帶內全額）'));
    effects.push({ type: 'burst', x: m.x, y: m.y, r: 8, t: 0, color: m.color });
    if (inMap && monsters.length === 0) {
      if (wave < totalWaves()) setTimeout(() => { if (inMap && monsters.length === 0) spawnWave(); }, 700);
      else finishMap(true);
    }
    save(false); refreshUI();
  }
  function grantElementMaterial(m) {
    const f = mapData();
    const chance = m.role === 'boss' || m.role === 'elite' ? 1 : m.role === 'mage' ? 0.7 : 0.35;
    if (Math.random() > chance) return;
    const amount = m.role === 'boss' ? (currentMap % 4 === 0 ? 6 : 4) : m.role === 'elite' ? 2 : 1;
    if (!S.elementMaterials) S.elementMaterials = { fire: 0, ice: 0, lightning: 0, poison: 0, dark: 0 };
    S.elementMaterials[f.element] = (S.elementMaterials[f.element] || 0) + amount;
    mapElementMaterials += amount;
    floater(m.x, m.y - m.r - 26, f.material + ' +' + amount, f.elementColor);
    log('取得' + f.material + ' +' + amount + '（累計 ' + S.elementMaterials[f.element] + '）');
  }
  function grantWorldlineMaterial(m) {
    // 世界線材料：線別決定材料種類，鐵匠兌換/洗煉消耗（原型消耗口），不只堆背包數字。
    const wl = currentWorldline();
    const chance = m.role === 'boss' ? 1 : m.role === 'elite' ? 0.7 : m.role === 'mage' ? 0.35 : 0.12;
    if (Math.random() > chance) return;
    const amount = m.role === 'boss' ? (currentMap % 4 === 0 ? 5 : 3) : m.role === 'elite' ? 2 : 1;
    if (!S.worldlineMaterials) S.worldlineMaterials = defaultState().worldlineMaterials;
    S.worldlineMaterials[wl.material] = (S.worldlineMaterials[wl.material] || 0) + amount;
    mapWorldlineMaterials += amount;
    floater(m.x, m.y - m.r - 40, wl.materialName + ' +' + amount, wl.color);
    log('取得' + wl.materialName + ' +' + amount + '（' + wl.name + '，累計 ' + S.worldlineMaterials[wl.material] + '；鐵匠可兌換/洗煉）');
  }
  function setProgressText() {
    // 綠套保底進度（碎片兌換只補綠套缺件）；全色套裝進度見 allSetProgressText。
    return setProgressTextFor('green') + '｜套裝碎片 ' + (S.setFragments || 0) + '/' + D.setFragmentCost +
      (ownedSetPartsByRarity('green').size >= 12 ? '｜已集齊' : '｜小王掉碎片，滿' + D.setFragmentCost + '自動換缺件');
  }
  function rollAffixes(rarityId) {
    const counts = { white: 1, green: 2, blue: 1, yellow: 6, purple: 3, orange: 3, gold: 6 };
    const pool = D.affixRanges.slice();
    const result = [];
    for (let i = 0; i < (counts[rarityId] || 1) && pool.length; i++) {
      const def = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      // 藍裝單項上限比黃裝基準高20%；綠藍滿Roll一樣是極品。
      const max = rarityId === 'blue' ? Math.ceil(def.max * 1.2) : def.max;
      const roll = Math.floor(rand(0, 101));
      result.push({
        name: def.name, min: def.min, max, unit: def.unit, roll,
        value: Math.round(def.min + (max - def.min) * roll / 100)
      });
    }
    // 負詞綴取捨：最多1條、低機率、小幅度；白胚子0%，新手不被壓垮。
    const negativeChance = (D.negativeAffixChance || {})[rarityId] || 0;
    if (pool.length && Math.random() < negativeChance) {
      const def = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      const severity = Math.floor(rand(0, 101));
      const magnitude = def.unit === '%' ? 1 + Math.floor(severity / 51) // 百分比 -1～-2
        : def.name === '護盾' ? 2 + Math.floor(severity / 34) // 護盾 -2～-4
        : 1 + Math.floor(severity / 34); // 屬性/抗性 -1～-3
      result.push({
        name: def.name, min: def.unit === '%' ? -2 : def.name === '護盾' ? -4 : -3, max: -1,
        unit: def.unit, roll: severity, value: -magnitude, negative: true
      });
    }
    return result;
  }
  function makeItem(rarity, source) {
    const affixes = rollAffixes(rarity.id);
    const positiveAffixes = affixes.filter((a) => a.value >= 0);
    const rollPct = Math.round(positiveAffixes.reduce((sum, a) => sum + a.roll, 0) / Math.max(1, positiveAffixes.length));
    const part = choice(D.setParts); // 每件都有穿戴部位；套裝全色白除外，部位隨機重複
    const baseName = choice(part.items);
    const special = {
      white: '底材固有・鍛造胚子（鐵匠材料）',
      green: '套裝共鳴（3/6/9/12件）',
      blue: '單項特化（上限+20%）・套裝共鳴',
      yellow: '六詞綴工藝基底・套裝共鳴',
      purple: '技能改造・' + choice(['劍氣旋繞', '裂地擴散', '連鎖延伸']) + '・套裝共鳴',
      orange: '核心傳奇特效・套裝共鳴',
      gold: '神話祝福（融合）・套裝共鳴'
    }[rarity.id];
    const dropTier = inMap ? rollDropTier() : 1;
    const item = {
      rarity: rarity.id, rarityName: rarity.name, color: rarity.color,
      setName: rarity.id === 'white' ? undefined : setNameOf(rarity.id),
      setPart: rarity.id === 'white' ? undefined : part.id,
      setPartLabel: rarity.id === 'white' ? undefined : part.label,
      equipPart: part.id, equipPartLabel: part.label,
      weaponType: baseName === '雙手巨劍' ? 'greatsword' : baseName === '裂痕單手劍' ? 'oneHand' : baseName === '守望盾牌' ? 'shield' : null,
      name: rarity.id === 'white' ? baseName : setNameOf(rarity.id) + '・' + baseName,
      affixes, rollPct,
      affix: special + (source ? '・' + source : ''),
      materialValue: rarity.id === 'white' ? (2 + Math.floor(rollPct / 34)) * dropTier : undefined,
      baseTier: dropTier, // 章節定T階，難度依30/50/70/90%混入下一階
      value: Math.round(rarity.value * (1 + (dropTier - 1) * 0.30))
    };
    return normalizeItem(item); // 戒指耳環進背包為左右任一，穿戴時自動選邊
  }
  function grantSetFragment() {
    S.setFragments = (S.setFragments || 0) + 1;
    log('小王掉落綠套碎片（' + S.setFragments + '/' + D.setFragmentCost + '）');
    while (S.setFragments >= D.setFragmentCost) {
      const owned = ownedSetPartsByRarity('green');
      const missing = D.setParts.filter((part) => !owned.has(part.id));
      if (!missing.length) break;
      S.setFragments -= D.setFragmentCost;
      const part = choice(missing);
      const item = makeItem(rarityOf('green'), '碎片兌換');
      item.setPart = part.id; item.setPartLabel = part.label;
      item.equipPart = part.id; item.equipPartLabel = part.label;
      const fragmentBase = part.id === 'weapon' && derived().stance === 'greatsword' ? '雙手巨劍' : part.item;
      item.name = setNameOf('green') + '・' + fragmentBase;
      item.weaponType = itemKind(item);
      const fragmentFamily = itemFamily(item);
      if (fragmentFamily) { item.equipPart = fragmentFamily; item.equipPartLabel = familyLabel(fragmentFamily); item.setPart = fragmentFamily; item.setPartLabel = item.equipPartLabel; }
      S.loot.unshift(item); S.loot = S.loot.slice(0, 300); mapLoot.push(item);
      toast('綠套碎片兌換：' + item.name); log('綠套碎片兌換缺少部位：' + part.label + '｜' + setProgressText());
    }
  }
  function rollRarity(m, capYellow) {
    // 七色順序：白、綠、藍、黃、紫、橘、金。章節定底材T階、難度混下一階並定顏色上限：
    // 普通最高紫、橘0%；困難以上才掉橘；金永不直接掉。MF只升階黃以下，不突破閘門。
    const hard = currentDifficulty === 'hard';
    const nightmare = currentDifficulty === 'nightmare';
    const hell = currentDifficulty === 'hell';
    const chaos = currentDifficulty === 'chaos';
    const table = chaos ? {
      front:  [34, 0, 28, 35, 2.8, 0.2, 0],
      ranged: [34, 0, 28, 35, 2.8, 0.2, 0],
      mage:   [24, 0, 28, 40, 7.5, 0.5, 0],
      elite:  [5, 4, 18, 48, 22, 3, 0],
      boss:   [0, 8, 8, 46, 30, 8, 0]
    } : hell ? {
      front:  [40, 0, 29, 29, 1.8, 0.2, 0],
      ranged: [40, 0, 29, 29, 1.8, 0.2, 0],
      mage:   [28, 0, 30, 37, 4.7, 0.3, 0],
      elite:  [8, 3.5, 21, 47.5, 18, 2, 0],
      boss:   [0, 8, 11, 51, 25, 5, 0]
    } : nightmare ? {
      front:  [46, 0, 29, 24.5, 0.5, 0, 0],
      ranged: [46, 0, 29, 24.5, 0.5, 0, 0],
      mage:   [32, 0, 32, 33, 3, 0, 0],
      elite:  [10, 3, 24, 47.2, 15, 0.8, 0],
      boss:   [0, 8, 14, 55, 20, 3, 0]
    } : hard ? {
      front:  [50, 0, 30, 20, 0, 0, 0],
      ranged: [50, 0, 30, 20, 0, 0, 0],
      mage:   [38, 0, 34, 28, 0, 0, 0],
      elite:  [16, 3, 30, 42.7, 8, 0.3, 0],
      boss:   [0, 10, 18, 62.5, 8, 1.5, 0]
    } : {
      front:  [54, 0, 29, 17, 0, 0, 0],
      ranged: [54, 0, 29, 17, 0, 0, 0],
      mage:   [42, 0, 33, 25, 0, 0, 0],
      elite:  [20, 2, 32, 45, 1, 0, 0],
      boss:   [0, 8, 22, 65, 5, 0, 0]
    };
    const weights = (table[m.role] || table.front).slice();
    const mf = combinedMf();
    weights[0] /= mf;              // 白升階出去
    weights[2] *= Math.sqrt(mf);   // 藍小幅升階
    weights[3] *= mf;              // 黃升階上限到此為止
    if (capYellow) { weights[1] = 0; weights[4] = 0; weights[5] = 0; weights[6] = 0; }
    if (currentDifficulty === 'normal') weights[5] = 0; // 普通橘0%硬閘門
    weights[6] = 0; // 金永遠不直接掉，只能融合
    const total = weights.reduce((x, y) => x + y, 0); let roll = Math.random() * total;
    for (let i = 0; i < weights.length; i++) { roll -= weights[i]; if (roll <= 0) return D.rarities[i]; }
    return D.rarities[0];
  }
  function spawnDrop(m, rarity) {
    const item = makeItem(rarity);
    drops.push({ x: m.x + rand(-18, 18), y: m.y + rand(-10, 18), item, t: 0 });
    if (rarity.id === 'purple' || rarity.id === 'orange' || rarity.id === 'green' || item.rollPct >= 95) {
      toast(rarity.name + '掉落：' + item.name + '（' + itemRollText(item) + '）');
    }
  }
  function rollDrop(m) {
    const mf = combinedMf(); // 面板MF+密度加成同池邊際遞減
    const baseChance = m.role === 'boss' ? 1 : m.role === 'elite' ? 0.85 : m.role === 'mage' ? 0.65 : 0.38;
    // MF加數量只走額外掉落且只到黃色以下；主掉落機率不放大，避免綠紫每殺機率被MF突破閘門。
    if (Math.random() <= baseChance) spawnDrop(m, rollRarity(m, false));
    const extraChance = (mf - 1) * 0.35;
    if (extraChance > 0 && Math.random() <= extraChance) spawnDrop(m, rollRarity(m, true));
  }
  function pickupDrop(drop) {
    // 不自動分解：全部拾取進背包，玩家看Roll/套裝/材料價值自行判斷。
    const it = normalizeItem(drop.item);
    S.loot.unshift(it); S.loot = S.loot.slice(0, 300); mapLoot.push(it);
    floater(drop.x, drop.y - 24, it.rarityName + ' ' + it.name + ' ' + itemRollText(it), it.color);
    log('拾取 ' + it.rarityName + ' ' + it.name + '（' + itemDetailText(it) + '）');
    behaviorGain('cha', 1.2); save(false); refreshUI();
  }
  function decomposeGain(it) {
    if (it.rarity === 'white') return { materials: it.materialValue || 2, coins: 3 };
    return { materials: Math.max(1, Math.round((it.value || 10) / 12)), coins: Math.round((it.value || 10) / 3) };
  }
  function manualDecompose(index) {
    const it = S.loot[index]; if (!it) return;
    if ((it.rollPct >= 95 || it.rarity !== 'white') &&
      !confirm(it.name + ' 是' + (it.rollPct >= 95 ? '極品（Roll ' + Math.round(it.rollPct) + '%）' : '套裝裝備（' + it.setName + '）') + '，確定手動分解？')) return;
    const gain = decomposeGain(it);
    S.loot.splice(index, 1); S.materials += gain.materials; S.coins += gain.coins;
    toast('手動分解 ' + it.name + '：鍛造材料 +' + gain.materials + '、金幣 +' + gain.coins);
    log('玩家手動分解：' + it.rarityName + ' ' + it.name + '（' + itemDetailText(it) + '）→ 鍛造材料 +' + gain.materials);
    save(false); refreshUI();
    if (!$('modal').classList.contains('hidden') && $('modalContent').dataset.view === 'blacksmith') showBlacksmith();
  }
  function showBlacksmith() {
    if (!S.created) { showCreate(); return; }
    const whites = S.loot.filter((it) => it.rarity === 'white');
    const whiteMaterials = whites.reduce((sum, it) => sum + (it.materialValue || 2), 0);
    const rows = S.loot.slice(0, 14).map((it, idx) =>
      '<div class="forgeRow">' + itemLineHtml(it) +
      '<span class="forgeBtns"><button type="button" data-forge-equip="' + idx + '">穿戴</button>' +
      ((it.rarity === 'blue' || it.rarity === 'yellow')
        ? '<button type="button" data-reroll="' + idx + '">洗煉（' + D.blacksmith.rerollCost + '材料）</button>' +
          '<button type="button" data-reroll-wl="' + idx + '">世界線洗煉（2材料）</button>' : '') +
      '<button type="button" data-forge-decompose="' + idx + '">分解</button></span></div>').join('') ||
      '<p class="muted">背包尚無裝備。白胚子刷圖掉落，分解成鍛造材料。</p>';
    const wlTotal = Object.values(S.worldlineMaterials || {}).reduce((a, b) => a + b, 0);
    showModal('<h2>村莊鐵匠</h2><p>白胚子不做套裝，是鐵匠打造材料；其餘顏色皆可套裝，藍綠滿Roll也是極品，分解前自己看清楚。</p>' +
      '<p>鍛造材料 <b>' + S.materials + '</b>｜背包白胚子 <b>' + whites.length + '</b> 件（全分解約 +' + whiteMaterials + ' 材料）｜金幣 ' + S.coins + '</p>' +
      '<p>世界線材料（原型消耗口）：' + worldlineMaterialsText() + '｜合計 <b>' + wlTotal + '</b>。3個任意世界線材料兌換5鍛造材料；洗煉藍/黃裝可用2個世界線材料折抵（取代8鍛造材料）。</p>' +
      '<div class="forgeActions"><button type="button" id="wlExchange">世界線材料兌換（3換5鍛造材料）</button></div>' +
      '<div class="forgeActions">' +
      '<button type="button" id="forgeDecomposeWhites">分解全部白胚子</button>' +
      '<button type="button" id="forgeBlue">打造藍色胚子（' + D.blacksmith.forgeBlueCost + '材料）</button>' +
      '<button type="button" id="forgeYellow">打造黃色胚子（' + D.blacksmith.forgeYellowCost + '材料）</button></div>' +
      '<p class="muted">打造產出隨機部位與Roll，藍裝單項上限+20%、黃裝六詞綴，皆帶套裝共鳴標示。洗煉只限藍／黃裝，重Roll詞綴與Roll值，部位不變。</p>' +
      '<h3>背包裝備（前14件）</h3><div class="reportLoot">' + rows + '</div>',
      '<button id="forgeClose" type="button" class="primary modalBigBtn">回村莊</button>');
    $('modalContent').dataset.view = 'blacksmith';
    $('forgeClose').addEventListener('click', hideModal);
    const spendWorldlineMaterials = (n) => {
      let left = n;
      const keys = Object.keys(S.worldlineMaterials || {}).sort((a, b) => S.worldlineMaterials[b] - S.worldlineMaterials[a]);
      if (keys.reduce((sum, k) => sum + S.worldlineMaterials[k], 0) < n) return false;
      keys.forEach((k) => { const take = Math.min(left, S.worldlineMaterials[k]); S.worldlineMaterials[k] -= take; left -= take; });
      return true;
    };
    $('wlExchange').addEventListener('click', () => {
      if (!spendWorldlineMaterials(3)) { toast('世界線材料不足3個（刷圖依世界線掉落）'); return; }
      S.materials += 5; toast('兌換完成：世界線材料-3、鍛造材料+5');
      log('鐵匠兌換世界線材料3個→鍛造材料+5'); save(false); refreshUI(); showBlacksmith();
    });
    $('forgeDecomposeWhites').addEventListener('click', () => {
      const list = S.loot.filter((it) => it.rarity === 'white');
      if (!list.length) { toast('背包沒有白胚子'); return; }
      if (list.some((it) => it.rollPct >= 95) && !confirm('白胚子裡有極品（Roll 95%以上），確定全部手動分解？')) return;
      const gain = list.reduce((sum, it) => sum + (it.materialValue || 2), 0);
      S.loot = S.loot.filter((it) => it.rarity !== 'white');
      S.materials += gain; S.coins += list.length * 3;
      toast('分解白胚子 ' + list.length + ' 件：鍛造材料 +' + gain);
      log('鐵匠分解白胚子 ' + list.length + ' 件 → 鍛造材料 +' + gain);
      save(false); refreshUI(); showBlacksmith();
    });
    const forge = (rarityId, cost) => {
      if (S.materials < cost) { toast('鍛造材料不足，需要 ' + cost + '（先分解白胚子）'); return; }
      S.materials -= cost;
      const item = makeItem(rarityOf(rarityId), '鐵匠打造');
      S.loot.unshift(item); S.loot = S.loot.slice(0, 300);
      toast('打造完成：' + item.name + '（' + itemRollText(item) + '）');
      log('鐵匠打造：' + item.rarityName + ' ' + item.name + '（' + itemDetailText(item) + '）');
      save(false); refreshUI(); showBlacksmith();
    };
    $('forgeBlue').addEventListener('click', () => forge('blue', D.blacksmith.forgeBlueCost));
    $('forgeYellow').addEventListener('click', () => forge('yellow', D.blacksmith.forgeYellowCost));
    document.querySelectorAll('[data-forge-equip]').forEach((btn) =>
      btn.addEventListener('click', () => equipItem(Number(btn.dataset.forgeEquip))));
    document.querySelectorAll('[data-forge-decompose]').forEach((btn) =>
      btn.addEventListener('click', () => manualDecompose(Number(btn.dataset.forgeDecompose))));
    document.querySelectorAll('[data-reroll],[data-reroll-wl]').forEach((btn) => btn.addEventListener('click', () => {
      const useWl = btn.dataset.rerollWl !== undefined;
      const it = S.loot[Number(useWl ? btn.dataset.rerollWl : btn.dataset.reroll)]; if (!it) return;
      if (useWl) { if (!spendWorldlineMaterials(2)) { toast('世界線材料不足2個'); return; } }
      else if (S.materials < D.blacksmith.rerollCost) { toast('鍛造材料不足，洗煉需要 ' + D.blacksmith.rerollCost); return; }
      else S.materials -= D.blacksmith.rerollCost;
      it.affixes = rollAffixes(it.rarity);
      const positiveAffixes = it.affixes.filter((a) => a.value >= 0);
      it.rollPct = Math.round(positiveAffixes.reduce((sum, a) => sum + a.roll, 0) / Math.max(1, positiveAffixes.length));
      toast('洗煉完成：' + it.name + '（' + itemRollText(it) + '）');
      log('鐵匠洗煉：' + it.name + '（' + itemDetailText(it) + '）');
      save(false); refreshUI(); showBlacksmith();
    }));
  }

  function playerAtkFactor() { return player.atkDownT > 0 ? player.atkDownFactor : 1; } // 降攻適應型命中後短暫降攻
  function basicAttack() {
    if (!S.created || player.atkCd > 0) return;
    player.atkCd = (S.weapon === 'greatsword' ? 0.58 : 0.42) / (1 + derived().attackSpeed); player.swingT = 0.18;
    behaviorGain('str', 0.7);
    const target = nearestMonster(S.weapon === 'greatsword' ? 118 : 96, false);
    effects.push({ type: 'slash', x: player.x + player.face * 34, y: player.y, r: S.weapon === 'greatsword' ? 58 : 42, t: 0, color: weaponColor(), face: player.face });
    if (!target) return;
    player.face = target.x >= player.x ? 1 : -1;
    damageMonster(target, derived().attack * playerAtkFactor() * rand(0.95, 1.15), { canCrit: true, color: weaponColor(), actionId: ++actionSeq });
    refreshUI();
  }
  function castSkill() {
    if (!S.created || player.skillCd > 0) return;
    const cost = 10;
    if (player.mp < cost) { toast('MP 不足，藍水系統偵測或手動補給'); return; }
    player.mp -= cost; player.skillCd = 0.9 / (1 + derived().attackSpeed * 0.5); player.swingT = 0.28; S.skillCasts++;
    const actionId = ++actionSeq;
    behaviorGain('int', 0.8); behaviorGain('spi', 0.5);
    const target = nearestMonster(360, true);
    const color = weaponColor();
    effects.push({ type: 'quake', x: target ? target.x : player.x + player.face * 90, y: target ? target.y : player.y, r: 24, t: 0, color });
    if (!target) { refreshUI(); return; }
    player.face = target.x >= player.x ? 1 : -1;
    const isCrit = Math.random() < derived().crit;
    damageMonster(target, skillDamage(isCrit), { canCrit: false, critApplied: true, applyElements: true, lifesteal: true, color, actionId });
    if (hasSupport('chain')) {
      const others = monsters.filter((m) => m !== target && Math.hypot(m.x - target.x, m.y - target.y) < 190).slice(0, 2);
      others.forEach((m) => {
        effects.push({ type: 'beam', x: target.x, y: target.y, x2: m.x, y2: m.y, t: 0, color: '#7dd7ff' });
        damageMonster(m, skillDamage(false) * 0.55, { canCrit: true, applyElements: true, lifesteal: true, color: '#7dd7ff', actionId });
      });
    }
    if (hasSupport('split')) {
      for (let i = 0; i < 3; i++) {
        const angle = Math.atan2(target.y - player.y, target.x - player.x) + (i - 1) * 0.28;
        projectiles.push({ friendly: true, x: player.x, y: player.y - 8, vx: Math.cos(angle) * 430, vy: Math.sin(angle) * 430, r: 7, dmg: skillDamage(false) * 0.38, color, t: 0, actionId });
      }
    }
    save(false); refreshUI();
  }
  function hurtPlayer(raw, source, element, attacker) {
    const atkAffixes = (attacker && attacker.affixes) || [];
    const atkLight = !!(attacker && attacker.adaptLight);
    if (!inMap || player.hp <= 0) return;
    let dmg = Math.max(1, raw - derived().defence * 0.45);
    const resist = element
      ? clamp((derived().resistances[element] || 0) / 100 + difficultyData().resistPenalty, -0.60, 0.60) : 0; // 裝備抗性每點約1%減傷；難度全抗懲罰：困難-15%，抗性不足會增傷
    if (resist) dmg *= 1 - resist; // 負抗性（含難度懲罰）resist<0，傷害放大
    const eliteNear = monsters.some((m) => m.role === 'elite' && dist(player, m) < 150);
    if (eliteNear) dmg *= mapBalance().aura.damage; // 精英光環逐層上調，先切精英或拉開距離
    dmg *= levelPenalty().inMult; // 等級懲罰：越級承受傷害提高
    const blockChance = derived().block * (atkAffixes.includes('高命中') ? (atkLight ? 0.75 : 0.5) : 1); // 高命中適應：格擋機率減半
    const blocked = derived().block > 0 && Math.random() < blockChance; // 盾牌格擋：成功該次傷害減半
    if (blocked) { dmg *= 0.5; floater(player.x, player.y - 62, '格擋', '#9fd8ff'); }
    if (player.shield > 0) { // 破盾適應：護盾吸收比例下降，更多傷害直達生命
      const absorbRate = atkAffixes.includes('破盾') ? (atkLight ? 0.45 : 0.25) : 0.65;
      const absorbed = Math.min(player.shield, dmg * absorbRate); player.shield -= absorbed; dmg -= absorbed;
    }
    if (atkAffixes.includes('降攻') && player.hp > 0) {
      player.atkDownT = 4; player.atkDownFactor = atkLight ? 0.92 : 0.85;
      floater(player.x, player.y - 70, '降攻！攻擊-' + (atkLight ? 8 : 15) + '%', '#ffb84d');
    }
    player.hp -= dmg; player.hurtT = 0.18; behaviorGain('vit', 1);
    const f = mapData();
    floater(player.x, player.y - 46, '-' + Math.round(dmg) + (element ? ' ' + f.elementName : ''), element ? f.elementColor : '#ff8f7d');
    if (source) log(source + ' 造成 ' + Math.round(dmg) + ' 傷害' + (element ? '（' + f.elementName + '屬性攻擊）' : ''));
    // 屬性怪攻擊效果：火/毒持續、冰緩速、雷干擾出手、暗侵蝕護盾。
    if (element && player.hp > 0 && Math.random() < clamp(0.55 * (1 - resist), 0.05, 0.85)) {
      player.elementT = player.elementT || {};
      player.elementT[element] = Math.max(player.elementT[element] || 0, (element === 'ice' ? 1.8 : 2.5) * (1 - resist));
      if (element === 'lightning') { player.atkCd += 0.18; player.skillCd += 0.18; }
      if (element === 'dark') player.shield = Math.max(0, player.shield - derived().maxShield * 0.08);
      floater(player.x, player.y - 64, f.elementName + '侵蝕', f.elementColor);
    }
    if (player.hp <= 0) finishMap(false);
    refreshUI();
  }
  function drinkPotion(kind, manual) {
    if (player.potionCd > 0) return false; // 手動也吃冷卻（舊版手動繞冷卻可連灌45%）
    const d = derived();
    if (kind === 'hp') {
      if (S.hpPotions <= 0 || player.hp >= d.maxHp) return false;
      // 紅水續航校準：回復45%→40%，越級再乘 sqrt(輸出倍率) 衰減（越21約17.9%），
      // 20瓶不能把越21級自動練功續航到區域王；同級地圖不受影響。
      const healPct = 0.40 * Math.sqrt(levelPenalty().outMult);
      S.hpPotions--; player.hp = clamp(player.hp + d.maxHp * healPct, 0, d.maxHp);
      floater(player.x, player.y - 52, '紅水 +' + Math.round(d.maxHp * healPct), '#ff7d8a');
    } else {
      if (S.mpPotions <= 0 || player.mp >= d.maxMp) return false;
      S.mpPotions--; player.mp = clamp(player.mp + d.maxMp * 0.55, 0, d.maxMp);
      floater(player.x, player.y - 52, '藍水 +' + Math.round(d.maxMp * 0.55), '#7db7ff');
    }
    player.potionCd = 3.0; // 紅水冷卻3.0秒（自動喝水同吃），40%回復不能當無敵續航 behaviorGain('spi', 0.4);
    toast((manual ? '手動' : '系統偵測自動') + '喝' + (kind === 'hp' ? '紅水' : '藍水'));
    save(false); refreshUI(); return true;
  }
  function autoPotionCheck() {
    if (!inMap || player.potionCd > 0) return;
    const d = derived();
    if (player.hp / d.maxHp * 100 <= S.hpThreshold) drinkPotion('hp', false);
    else if (player.mp / d.maxMp * 100 <= S.mpThreshold) drinkPotion('mp', false);
  }
  function finishMap(cleared) {
    if (!inMap) return;
    drops.slice().forEach((drop) => pickupDrop(drop));
    inMap = false; auto = false;
    const finishedMap = currentMap; const f = mapData(finishedMap);
    const diff = difficultyData(); const dens = densityData();
    let unlockMsg = '';
    if (cleared) {
      S.clears++; S.coins += 80 + finishedMap * 30;
      if (!Array.isArray(S.clearedMaps)) S.clearedMaps = [];
      if (!S.clearedMaps.includes(finishedMap)) S.clearedMaps.push(finishedMap);
      if (currentDifficulty === 'hard') {
        if (!Array.isArray(S.hardClearedMaps)) S.hardClearedMaps = [];
        if (!S.hardClearedMaps.includes(finishedMap)) S.hardClearedMaps.push(finishedMap);
      }
      if (currentDifficulty === 'nightmare') {
        if (!Array.isArray(S.nightmareClearedMaps)) S.nightmareClearedMaps = [];
        if (!S.nightmareClearedMaps.includes(finishedMap)) S.nightmareClearedMaps.push(finishedMap);
      }
      const msgs = [];
      if (finishedMap < D.openStageMax) {
        const before = S.unlockedStage || S.unlockedMap || 1;
        S.unlockedStage = clamp(Math.max(before, finishedMap + 1), 1, D.openStageMax);
        S.unlockedMap = S.unlockedStage;
        msgs.push(S.unlockedStage > before
          ? '已解鎖' + stageLabel(S.unlockedStage) + '「' + mapData(S.unlockedStage).name + '」，可直接前往挑戰（等級未到跳越級提示）。'
          : stageLabel(finishedMap + 1) + '已解鎖，可前往挑戰或重刷本層。');
      } else {
        msgs.push('第9-100層目前鎖定預覽（美術未完成），可重刷本層或換難度拚掉落。');
      }
      if (finishedMap === 4 && !S.hardUnlocked) {
        S.hardUnlocked = true;
        msgs.push('區域王處刑者戈爾擊敗，困難風險層已解鎖（血x1.6 傷x1.4 全抗-15% 精英詞綴1-2條，傳奇橘極低）。');
      }
      if (finishedMap === 8 && !S.nightmareUnlocked) {
        S.nightmareUnlocked = true;
        msgs.push('區域王墮落主教馬拉基擊敗，惡夢風險層已解鎖（血x2.5 傷x1.9 全抗-30% 精英詞綴2條，紫常見、橘高於困難低於地獄）。');
      }
      if (S.level >= 35) msgs.push('35級副職業門檻已達：原型尚未實作副職業，不假裝開放。');
      unlockMsg = msgs.join('');
    } else { S.deaths++; unlockMsg = '未通關，不解鎖下一圖；已解鎖地圖保留。'; }
    // 世界線推移與段落元素記憶（每場結算一次）
    const wlShift = applyWorldlineShift(cleared ? 'clear' : 'death', finishedMap, currentDifficulty, currentDensity);
    const segMem = segmentState(finishedMap).elementMemory;
    const usedEls = elements().map((g) => g.element);
    ['fire', 'poison', 'ice'].forEach((el) => {
      segMem[el] = clamp((segMem[el] || 0) + (usedEls.includes(el) ? 0.02 : -0.015), 0, 0.35);
    });
    const wlLine = currentWorldline(finishedMap);
    const wlHtml = '<h3>世界線演化（第' + f.regionId + '區「' + f.regionName + '」）</h3><p>本場推移：腐敗分數 ' + wlShift.from + '→' + wlShift.to +
      '（' + (wlShift.effective > 0 ? '+' : '') + wlShift.effective + '，raw ' + wlShift.raw + 'x慣性' + wlShift.factor + '）；' +
      wlShift.lineBefore.name + (wlShift.lineAfter.id !== wlShift.lineBefore.id ? ' → <b style="color:' + wlLine.color + '">' + wlLine.name + '</b>' : '（維持）') +
      '。本輪' + wlLine.materialName + ' +' + mapWorldlineMaterials + '（累計 ' + ((S.worldlineMaterials || {})[wlLine.material] || 0) + '，鐵匠兌換/洗煉可用）。' +
      '<br>' + elementMemoryText(finishedMap) + '（同元素刷同段每場+2%、封頂35%，換流派舊記憶每場衰退1.5%）。</p>' +
      (cleared && finishedMap % 4 === 0
        ? '<div class="worldlineChoice"><p><b>區域王結算選擇</b>（只能選一次）：淨化此段，世界線往光/重生推（腐敗-6，怪變溫和、掉淨化材料）；' +
          '或吸收腐敗，往廢墟/混沌/災厄/裂隙推（腐敗+6，怪更強、掉腐敗系材料，拚高壓高回報）。</p>' +
          '<button type="button" id="wlPurify">淨化（腐敗-6）</button><button type="button" id="wlAbsorb">吸收腐敗（腐敗+6）</button>' +
          '<p class="muted" id="wlChoiceResult"></p></div>'
        : '');
    const topElement = Object.keys(S.elementUse).sort((a, b) => S.elementUse[b] - S.elementUse[a])[0];
    const ad = mapAdaptation || computeAdaptation();
    const resistText = ['fire', 'poison', 'ice'].map((el) => ({ fire: '抗火', poison: '抗毒', ice: '抗冰' }[el]) + Math.round(combinedElementResist(el) * 100) + '%').join('、') + '（含本圖' + f.elementName + '同屬性抗30%）';
    const evo = '本輪適應倍率（遇強則強／遇弱則弱）：玩家戰力指數 ' + ad.power.toFixed(2) + '，怪物血量x' + ad.hp.toFixed(2) + '、攻擊x' + ad.atk.toFixed(2) + '、防禦x' + ad.def.toFixed(2) + '（縮放小於你的成長，變強仍打得較快）。' +
      '<br>怪物屬性抗性：' + resistText + '。' +
      (S.elementUse[topElement] > 0
        ? '你常用' + ({ fire: '火焰', poison: '劇毒', ice: '寒冰' }[topElement]) + '，換未常用屬性即可解除對應抗性壓制。'
        : '試著鑲火焰／劇毒／寒冰輔助，怪物會記得你的屬性流派。');
    const hitRows = Object.keys(ROLE_NAMES).filter((role) => mapHitStats[role]).map((role) => {
      const hs = mapHitStats[role];
      return '<div>' + ROLE_NAMES[role] + ' x' + hs.count + '｜預期約 ' + (hs.expected / hs.count).toFixed(1) + ' 下｜實際平均 ' + (hs.actual / hs.count).toFixed(1) + ' 下</div>';
    }).join('');
    const hitTotals = Object.values(mapHitStats).reduce((a, hs) => ({ count: a.count + hs.count, expected: a.expected + hs.expected, actual: a.actual + hs.actual }), { count: 0, expected: 0, actual: 0 });
    const hitHtml = hitTotals.count
      ? '<h3>預期下數 vs 實際下數</h3><div class="reportLoot">' + hitRows +
        '<div><b>全體平均｜預期約 ' + (hitTotals.expected / hitTotals.count).toFixed(1) + ' 下｜實際平均 ' + (hitTotals.actual / hitTotals.count).toFixed(1) + ' 下</b></div></div>' +
        '<p class="muted">下數 = 玩家動作數（普攻/裂地斬各算一下，同招連鎖分裂持續傷害不重複計）。血量以預期下數地板錨定，不再只乘適應倍率。</p>'
      : '';
    const lootHtml = mapLoot.length
      ? mapLoot.map((it) => '<div>' + itemLineHtml(it) + '</div>').join('')
      : '<div class="muted">本輪沒有裝備掉落。</div>';
    const nextMapBtn = cleared && finishedMap < D.stages.length
      ? '<button id="reportNext" type="button" class="modalBigBtn">' +
        (finishedMap < D.openStageMax ? '前往' + stageLabel(finishedMap + 1) : '查看' + stageLabel(finishedMap + 1) + '（未開放）') + '</button>' : '';
    showModal('<h2>戰鬥結算報告・' + diff.name + stageLabel(finishedMap) + '・' + dens.name + '</h2><p>' + f.name + '（' + f.elementName + '屬性，' + dropInfoText(finishedMap, currentDifficulty) + '；難度血x' + diff.hpMult + ' 傷x' + diff.dmgMult + ' 全抗' + Math.round(diff.resistPenalty * 100) + '%）' +
      (cleared ? '通關成功。' : '你倒下了，回村休整。掉落保留，不扣經驗（原型規則）。') + unlockMsg + '</p>' +
      '<p>' + unlockProgressText() + '</p><p>' + levelPenaltyText(finishedMap) + '（本場全程生效；經驗照安全帶衰減，無額外經驗懲罰）</p>' +
      '<p>擊殺 ' + mapKills + '｜怪物法師擊殺累計 ' + S.mageKills + '｜裂地斬熟練 ' + S.skillCasts + ' 次｜金幣 ' + S.coins + '｜鍛造材料 ' + S.materials +
      '｜本輪' + f.material + ' +' + mapElementMaterials + '（累計 ' + ((S.elementMaterials || {})[f.element] || 0) + '）</p>' +
      '<h3>本輪戰利品（全部進背包，未自動分解）</h3><p>' + allSetProgressText() + '<br>' + setProgressText() + '</p><div class="reportLoot">' + lootHtml + '</div>' + hitHtml + wlHtml + '<p>' + evo + '</p>',
      '<button id="reportVillage" type="button" class="primary modalBigBtn">回村莊</button><button id="reportAgain" type="button" class="modalBigBtn">再刷' + stageLabel(finishedMap) + '</button>' + nextMapBtn);
    monsters = []; projectiles = []; drops = []; player.elementT = {};
    resetPlayer(true); objective('村莊：傳送選圖｜鐵匠處理白胚子｜寶石面板換1帶4');
    if ($('wlPurify')) {
      const choose = (outcome) => {
        const r = applyWorldlineShift(outcome, finishedMap, currentDifficulty, currentDensity);
        $('wlPurify').disabled = true; $('wlAbsorb').disabled = true;
        $('wlChoiceResult').textContent = (outcome === 'purify' ? '已淨化' : '已吸收腐敗') + '：腐敗分數 ' + r.from + '→' + r.to +
          '，目前' + r.lineAfter.name + '。下場進圖即生效。';
        log('區域王結算' + (outcome === 'purify' ? '淨化' : '吸收腐敗') + '：世界線 ' + r.from + '→' + r.to + '（' + r.lineAfter.name + '）');
        save(false); refreshUI();
      };
      $('wlPurify').addEventListener('click', () => choose('purify'));
      $('wlAbsorb').addEventListener('click', () => choose('absorb'));
    }
    $('reportVillage').addEventListener('click', hideModal);
    $('reportAgain').addEventListener('click', () => { hideModal(); startMap(finishedMap, currentDifficulty, currentDensity); });
    if ($('reportNext')) $('reportNext').addEventListener('click', () => {
      if (finishedMap >= D.openStageMax) showNextMapUnopened(finishedMap, currentDifficulty, currentDensity);
      else requestEnterMap(finishedMap + 1, currentDifficulty, currentDensity, 'settlement', finishedMap);
    });
    save(false); refreshUI();
  }

  function update(dt) {
    player.atkCd = Math.max(0, player.atkCd - dt); player.skillCd = Math.max(0, player.skillCd - dt);
    player.atkDownT = Math.max(0, (player.atkDownT || 0) - dt); if (player.atkDownT <= 0) player.atkDownFactor = 1;
    player.potionCd = Math.max(0, player.potionCd - dt); player.hurtT = Math.max(0, player.hurtT - dt); player.swingT = Math.max(0, player.swingT - dt);
    const d = derived();
    player.mp = clamp(player.mp + dt * (1.2 + S.stats.spi * 0.08), 0, d.maxMp);
    player.shield = clamp(player.shield + dt * 0.7, 0, d.maxShield);
    if (inMap && player.elementT) {
      Object.keys(player.elementT).forEach((el) => { player.elementT[el] = Math.max(0, player.elementT[el] - dt); });
      player.elementDotT = (player.elementDotT || 0) + dt;
      if (player.elementDotT >= 0.5) {
        player.elementDotT = 0;
        ['fire', 'poison'].forEach((el) => {
          if (player.elementT[el] > 0 && player.hp > 0) {
            const dotDmg = Math.max(1, (d.maxHp + d.maxShield) * 0.006 * levelPenalty().inMult * // 屬性DoT也吃等級懲罰承傷
              (1 - clamp((d.resistances[el] || 0) / 100 + difficultyData().resistPenalty, -0.60, 0.60)));
            player.hp -= dotDmg;
            floater(player.x, player.y - 58, '-' + Math.round(dotDmg) + ' ' + mapData().elementName, mapData().elementColor);
            if (player.hp <= 0) finishMap(false);
          }
        });
      }
    }

    let mx = joy.x, my = joy.y;
    if (keys.arrowleft || keys.a) mx -= 1; if (keys.arrowright || keys.d) mx += 1;
    if (keys.arrowup || keys.w) my -= 1; if (keys.arrowdown || keys.s) my += 1;
    // 自動練功中搖桿一推即手動接管移動（不需先關自動）；自動攻擊在射程內繼續，鬆開搖桿恢復自動找怪。
    const manualOverride = Math.hypot(mx, my) > 0.15;
    if (auto && inMap && monsters.length) {
      const target = nearestMonster(9999, true);
      if (target) {
        const dd = dist(player, target);
        if (!manualOverride && dd > (S.weapon === 'greatsword' ? 92 : 76)) { mx = (target.x - player.x) / dd; my = (target.y - player.y) / dd; }
        else if (dd <= (S.weapon === 'greatsword' ? 118 : 96)) { if (!manualOverride) { mx = 0; my = 0; }
          // 自動練功節奏校準：自動施放裂地斬最快每1.3秒一次（手動冷卻0.9秒不變），
          // 自動完美輪替不再等於手動高手；手動走位+技能節奏應比自動強，但續航牆同樣生效不破牆。
          autoSkillT = Math.max(0, autoSkillT - dt);
          if (player.skillCd <= 0 && player.mp >= 10 && autoSkillT <= 0) { castSkill(); autoSkillT = 1.3; } else basicAttack(); }
      }
    } else if (moveTarget && Math.abs(mx) + Math.abs(my) < 0.05) {
      const dd = Math.hypot(moveTarget.x - player.x, moveTarget.y - player.y);
      if (dd < 8) moveTarget = null; else { mx = (moveTarget.x - player.x) / dd; my = (moveTarget.y - player.y) / dd; }
    }
    const len = Math.hypot(mx, my);
    if (len > 0.05 && S.created) {
      const slow = (monsters.some((m) => m.role === 'elite' && dist(player, m) < 145) ? mapBalance().aura.slow : 1) * (player.elementT && player.elementT.ice > 0 ? 0.68 : 1);
      player.x = clamp(player.x + mx / Math.max(1, len) * d.speed * slow * dt, 36, worldW() - 36);
      player.y = clamp(player.y + my / Math.max(1, len) * d.speed * slow * dt, inMap ? 70 : 92, worldH() - 42);
      if (Math.abs(mx) > 0.1) player.face = mx > 0 ? 1 : -1;
      behaviorGain('dex', dt * 0.55);
    }

    monsters.slice().forEach((m) => {
      m.hitT = Math.max(0, m.hitT - dt); m.atkCd -= dt; m.buffCd -= dt; m.buffT = Math.max(0, m.buffT - dt);
      m.dotT += dt;
      if (m.dotT >= 0.5) {
        m.dotT = 0;
        ['fire', 'poison'].forEach((el) => {
          if (m.dot[el] > 0) { m.dot[el] -= 0.5; damageMonster(m, derived().attack * 0.16, { element: el, noLifesteal: true, color: el === 'fire' ? '#ff7a2f' : '#62e66f', actionId: (m.dotAction || {})[el] }); }
        });
        if (m.dot.ice > 0) m.dot.ice -= 0.5;
      }
      if (!monsters.includes(m)) return;
      const dd = dist(player, m);
      const speedMul = (m.dot.ice > 0 ? 0.55 : 1) * (m.buffT > 0 ? 1.12 : 1);
      if (m.role === 'mage') {
        if (dd < 250) { m.x = clamp(m.x + (m.x - player.x) / Math.max(1, dd) * m.speed * speedMul * dt, 60, WORLD_W - 50); m.y = clamp(m.y + (m.y - player.y) / Math.max(1, dd) * m.speed * speedMul * dt, 80, WORLD_H - 50); }
        if (m.buffCd <= 0 && dd < 640) {
          // 怪物法師增益逐層更勤、更厚：不先切法師，群落會疊到打不動。
          const mb = mapBalance().mageBuff;
          const wlBuff = currentWorldline().id === 'light' ? 0.7 : currentWorldline().id === 'rift' ? 1.3 : 1;
          m.buffCd = mb.cd / wlBuff;
          monsters.forEach((ally) => { if (ally !== m) { ally.buffT = mb.duration; ally.buffStacks++; ally.shield = Math.min(mb.cap * wlBuff, ally.shield + mb.shield * wlBuff); } });
          effects.push({ type: 'ring', x: m.x, y: m.y, r: 18, t: 0, color: '#c792ff' });
          floater(m.x, m.y - 44, '群體增益！先殺法師', '#e3b3ff');
          log('怪物法師施放群體增益：友軍攻擊／速度／護盾提升');
        }
      } else if (m.role === 'ranged') {
        if (dd < 230) { m.x -= (player.x - m.x) / Math.max(1, dd) * m.speed * speedMul * dt; m.y -= (player.y - m.y) / Math.max(1, dd) * m.speed * speedMul * dt; }
        else if (dd > 330) { m.x += (player.x - m.x) / dd * m.speed * speedMul * dt; m.y += (player.y - m.y) / dd * m.speed * speedMul * dt; }
        m.x = clamp(m.x, 50, WORLD_W - 45); m.y = clamp(m.y, 80, WORLD_H - 45);
        if (m.atkCd <= 0 && dd < 390) {
          m.atkCd = 1.55;
          projectiles.push({ friendly: false, x: m.x, y: m.y, vx: (player.x - m.x) / dd * 285, vy: (player.y - m.y) / dd * 285, r: 6, dmg: m.atk * (m.buffT > 0 ? mapBalance().mageBuff.ranged : 1), color: m.elementColor || '#b7d977', element: m.element, source: m.name, affixes: m.affixes, adaptLight: m.adaptLight, t: 0 });
        }
      } else {
        const range = m.r + player.r + 8;
        // 區域王反放風箏：距離>200每2.2秒放屬性彈（玩家移速175+遠超王速64，舊版可無傷風箏到王）
        if (m.role === 'boss' && currentMap % 4 === 0 && dd > 200 && dd < 520) {
          m.boltCd = (m.boltCd || 0) - dt;
          if (m.boltCd <= 0) { m.boltCd = 2.2;
            projectiles.push({ friendly: false, x: m.x, y: m.y, vx: (player.x - m.x) / dd * 340, vy: (player.y - m.y) / dd * 340, r: 8, dmg: m.atk * 0.8, color: m.elementColor || '#ff6b57', element: m.element, source: m.name + '屬性彈', affixes: m.affixes, adaptLight: m.adaptLight, t: 0 });
          }
        }
        const aggro = (m.role === 'boss' || m.role === 'elite') ? 760 : 560; // 大地圖：怪在各處，進仇恨範圍才追
        if (dd > range && dd < aggro) { m.x += (player.x - m.x) / dd * m.speed * speedMul * dt; m.y += (player.y - m.y) / dd * m.speed * speedMul * dt; }
        else if (m.atkCd <= 0) {
          const enrageAt = currentWorldline().id === 'disaster' ? 0.65 : 0.55; // 災厄線王招式：提早狂暴
          const enraged = currentMap % 4 === 0 && m.role === 'boss' && m.hp < m.maxHp * enrageAt; // 區域王半血狂暴：攻速與傷害提高
          m.atkCd = m.role === 'boss' ? (enraged ? 0.75 : currentMap % 4 === 0 ? 0.92 : 1.05) : 1.25;
          hurtPlayer(m.atk * (m.buffT > 0 ? mapBalance().mageBuff.melee : 1) * (enraged ? 1.3 : 1), m.name, m.element, m);
        }
        if (m.role === 'boss' && !m.summoned && m.hp < m.maxHp * 0.55) {
          m.summoned = true; spawnMonster('front', 1); spawnMonster('mage', 4);
          if (currentMap >= 3) spawnMonster('ranged', 5); // 三圖以上小王/區域王半血多召遠程，逼走位不能站樁喝水
          if (currentWorldline().id === 'rift') spawnMonster('mage', 6); // 裂隙線王招式：多召一隻怪物法師
          toast((mapData().bossName || '小王') + '召喚群落，怪物法師進場'); log((mapData().bossName || '小王') + '半血召喚前排與怪物法師');
        }
      }
    });

    projectiles = projectiles.filter((p) => {
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.x < -30 || p.x > W + 30 || p.y < 40 || p.y > H + 30 || p.t > 2.2) return false;
      if (p.friendly) {
        const hit = monsters.find((m) => Math.hypot(m.x - p.x, m.y - p.y) < m.r + p.r);
        if (hit) { damageMonster(hit, p.dmg, { canCrit: true, applyElements: true, lifesteal: true, color: p.color, actionId: p.actionId }); return false; }
      } else if (Math.hypot(player.x - p.x, player.y - p.y) < player.r + p.r) {
        hurtPlayer(p.dmg, p.source || '遠程腐弓手', p.element, p); return false;
      }
      return true;
    });
    drops = drops.filter((drop) => {
      drop.t += dt;
      const autoPickup = drop.item.rarity === 'purple' || drop.item.rarity === 'orange';
      if ((autoPickup && drop.t > 0.45) || dist(player, drop) < 44) { pickupDrop(drop); return false; }
      return drop.t < 45;
    });
    effects = effects.filter((e) => { e.t += dt; return e.t < 0.55; });
    floaters = floaters.filter((f) => { f.t += dt; f.y -= dt * 34; return f.t < 1.05; });
    autoPotionCheck();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function seeded(i) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  const sceneCache = {};
  function sceneTheme(mapId) {
    const themes = {
      1: { name: '暮光林間空地', tint: 'rgba(64,92,52,0.34)', glow: '#9fe8b4', ground: '#26351f', path: '#6b6248', decor: 'forest', crop: [0, 70, 980, 560], flip: false },
      2: { name: '荒廢修道院花園', tint: 'rgba(82,96,58,0.30)', glow: '#ffe9a8', ground: '#2d3520', path: '#776b4d', decor: 'garden', crop: [210, 40, 980, 560], flip: true },
      3: { name: '潮濕地窖迴廊', tint: 'rgba(24,58,72,0.42)', glow: '#8fe8ff', ground: '#1d2b30', path: '#4d5a58', decor: 'cellar', crop: [80, 120, 980, 560], flip: false },
      4: { name: '幽暗墓穴深處', tint: 'rgba(38,28,58,0.44)', glow: '#c792ff', ground: '#241f2e', path: '#554a5c', decor: 'crypt', crop: [300, 90, 980, 560], flip: true },
      5: { name: '迷霧荊棘森林', tint: 'rgba(22,72,42,0.42)', glow: '#62e66f', ground: '#1c2d1e', path: '#556047', decor: 'thorn', crop: [0, 30, 980, 560], flip: true },
      6: { name: '蜘蛛女王巢穴', tint: 'rgba(58,30,82,0.46)', glow: '#c792ff', ground: '#281d33', path: '#5c4a68', decor: 'spider', crop: [260, 130, 980, 560], flip: false },
      7: { name: '古代祭壇遺跡', tint: 'rgba(92,72,28,0.36)', glow: '#ffe36e', ground: '#352d1c', path: '#7a6a45', decor: 'altar', crop: [120, 0, 980, 560], flip: false },
      8: { name: '鮮血大教堂', tint: 'rgba(92,24,36,0.44)', glow: '#ff6b7a', ground: '#331c22', path: '#6b4650', decor: 'cathedral', crop: [300, 20, 980, 560], flip: true }
    };
    return themes[mapId] || themes[1];
  }
  function drawSceneDecor(g, mapId, th) {
    const randAt = (i, salt) => seeded(mapId * 1000 + i * 37 + salt);
    // 地面紋理：石板接縫、裂紋、碎石與水窪，避免一整片純色。
    g.save();
    g.strokeStyle = 'rgba(0,0,0,0.24)'; g.lineWidth = 2;
    for (let x = -240; x < WORLD_W + 240; x += 128) {
      g.beginPath(); g.moveTo(x, WORLD_H); g.lineTo(x + 360, 0); g.stroke();
    }
    for (let y = 90; y < WORLD_H; y += 92) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(WORLD_W, y - 70); g.stroke();
    }
    for (let i = 0; i < 180; i++) {
      const x = randAt(i, 11) * WORLD_W, y = 70 + randAt(i, 23) * (WORLD_H - 120);
      const r = 8 + randAt(i, 31) * 34;
      g.fillStyle = i % 5 === 0 ? 'rgba(170,220,255,0.10)' : 'rgba(255,240,200,' + (0.025 + randAt(i, 41) * 0.055) + ')';
      g.beginPath(); g.ellipse(x, y, r, r * 0.24, randAt(i, 43) * 0.7 - 0.35, 0, Math.PI * 2); g.fill();
      if (i % 9 === 0) {
        g.strokeStyle = 'rgba(0,0,0,0.38)'; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(x, y);
        g.lineTo(x + 24 + randAt(i, 47) * 36, y + 8);
        g.lineTo(x + 48 + randAt(i, 53) * 42, y - 4); g.stroke();
      }
    }
    // 主路線：入口到出口/王房的石板路，讓玩家看得出推進方向。
    const pathPoints = [];
    for (let i = 0; i <= 28; i++) {
      const t = i / 28;
      const x = 250 + t * 1430;
      const y = 650 - Math.sin(t * Math.PI) * 150 + Math.sin(t * Math.PI * 2 + mapId) * 34;
      pathPoints.push([x, y]);
    }
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(0,0,0,0.42)'; g.lineWidth = 150;
    g.beginPath(); pathPoints.forEach((pt, i) => i ? g.lineTo(pt[0], pt[1] + 14) : g.moveTo(pt[0], pt[1] + 14)); g.stroke();
    g.strokeStyle = th.path; g.globalAlpha = 0.58; g.lineWidth = 132;
    g.beginPath(); pathPoints.forEach((pt, i) => i ? g.lineTo(pt[0], pt[1]) : g.moveTo(pt[0], pt[1])); g.stroke();
    g.globalAlpha = 1;
    pathPoints.forEach((pt, i) => {
      if (i % 2) return;
      g.save(); g.translate(pt[0], pt[1]); g.rotate(Math.sin(i + mapId) * 0.16);
      g.fillStyle = 'rgba(255,246,214,' + (0.05 + randAt(i, 59) * 0.07) + ')';
      g.strokeStyle = 'rgba(0,0,0,0.30)'; g.lineWidth = 2;
      roundRectOn(g, -54, -30, 108, 60, 16); g.fill(); g.stroke(); g.restore();
    });
    // 邊界：岩壁/石牆與柱體，明確界定可走範圍。
    const border = g.createLinearGradient(0, 0, 0, WORLD_H);
    border.addColorStop(0, 'rgba(8,8,12,0.92)'); border.addColorStop(0.12, 'rgba(8,8,12,0.42)');
    border.addColorStop(0.88, 'rgba(8,8,12,0.42)'); border.addColorStop(1, 'rgba(8,8,12,0.94)');
    g.fillStyle = border; g.fillRect(0, 0, WORLD_W, WORLD_H);
    g.strokeStyle = th.glow; g.globalAlpha = 0.34; g.lineWidth = 3;
    g.strokeRect(54, 70, WORLD_W - 108, WORLD_H - 140); g.globalAlpha = 1;
    for (let i = 0; i < 34; i++) {
      const edge = i % 4;
      const t = randAt(i, 61);
      const x = edge === 0 ? 35 + t * (WORLD_W - 70) : edge === 1 ? 35 + t * (WORLD_W - 70) : edge === 2 ? 28 + randAt(i, 67) * 38 : WORLD_W - 66 + randAt(i, 67) * 38;
      const y = edge === 0 ? 34 + randAt(i, 71) * 48 : edge === 1 ? WORLD_H - 82 + randAt(i, 71) * 48 : 80 + t * (WORLD_H - 160);
      drawSceneProp(g, th.decor, x, y, 0.75 + randAt(i, 73) * 0.65, th, i + mapId * 100);
    }
    // 場內裝飾沿路線兩側分布，不遮中央戰鬥區。
    for (let i = 0; i < 30; i++) {
      const x = 130 + randAt(i, 79) * (WORLD_W - 260);
      const side = i % 2 ? -1 : 1;
      const y = 540 + side * (230 + randAt(i, 83) * 210);
      drawSceneProp(g, th.decor, x, y, 0.55 + randAt(i, 89) * 0.75, th, i + 500 + mapId * 100);
    }
    g.restore();
  }
  function roundRectOn(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function drawSceneProp(g, decor, x, y, scale, th, seed) {
    g.save(); g.translate(x, y); g.scale(scale, scale);
    g.fillStyle = 'rgba(0,0,0,0.42)'; g.beginPath(); g.ellipse(0, 8, 42, 11, 0, 0, Math.PI * 2); g.fill();
    if (decor === 'forest' || decor === 'thorn') {
      g.fillStyle = '#241a12'; g.fillRect(-8, -92, 16, 100);
      g.strokeStyle = '#2d2116'; g.lineWidth = 7; g.lineCap = 'round';
      g.beginPath(); g.moveTo(0, -62); g.lineTo(-42, -96); g.moveTo(0, -76); g.lineTo(44, -112); g.stroke();
      const canopy = decor === 'thorn' ? '#17301f' : '#24452a';
      g.fillStyle = canopy;
      [[0, -126, 58], [-42, -100, 42], [44, -104, 46]].forEach((c) => { g.beginPath(); g.arc(c[0], c[1], c[2], 0, Math.PI * 2); g.fill(); });
      g.strokeStyle = th.glow; g.globalAlpha = 0.55; g.lineWidth = 3;
      g.beginPath(); g.moveTo(-54, 2); g.quadraticCurveTo(0, -48, 58, -4); g.stroke(); g.globalAlpha = 1;
      if (decor === 'thorn') { g.fillStyle = '#d8c99e'; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 20, -28 - Math.abs(i) * 4); g.lineTo(i * 20 + 7, -48); g.lineTo(i * 20 + 13, -27); g.closePath(); g.fill(); } }
    } else if (decor === 'garden') {
      g.fillStyle = '#24351f'; roundRectOn(g, -58, -52, 116, 58, 24); g.fill();
      g.fillStyle = '#31502a'; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(-42 + i * 14, -48 + (i % 2) * 12, 17, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#c94f68'; for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(-46 + seeded(seed + i) * 92, -58 + seeded(seed + i + 20) * 34, 4, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#6b6254'; g.fillRect(-6, -118, 12, 68); g.beginPath(); g.arc(0, -126, 17, 0, Math.PI * 2); g.fill();
    } else if (decor === 'cellar') {
      g.fillStyle = '#4a3220'; roundRectOn(g, -34, -64, 68, 72, 10); g.fill();
      g.strokeStyle = '#8a6a35'; g.lineWidth = 5;
      [-46, -22, 2].forEach((yy) => { g.beginPath(); g.moveTo(-34, yy); g.lineTo(34, yy); g.stroke(); });
      g.strokeStyle = 'rgba(190,220,235,0.65)'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(42, -118); g.lineTo(42, -18); g.lineTo(72, -18); g.stroke();
      g.fillStyle = 'rgba(143,232,255,0.22)'; g.beginPath(); g.ellipse(18, 12, 58, 13, 0, 0, Math.PI * 2); g.fill();
    } else if (decor === 'crypt') {
      g.fillStyle = '#4d4a58'; roundRectOn(g, -28, -104, 56, 112, 24); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 3; roundRectOn(g, -19, -94, 38, 88, 18); g.stroke();
      g.fillStyle = th.glow; g.globalAlpha = 0.8; g.beginPath(); g.ellipse(42, -16, 5, 11, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
      g.fillStyle = '#e8dcc0'; g.fillRect(38, -8, 8, 18);
    } else if (decor === 'spider') {
      g.strokeStyle = 'rgba(235,228,255,0.62)'; g.lineWidth = 2;
      for (let r = 14; r <= 62; r += 16) { g.beginPath(); g.arc(0, -58, r, 0, Math.PI * 2); g.stroke(); }
      for (let a = 0; a < 8; a++) { g.beginPath(); g.moveTo(0, -58); g.lineTo(Math.cos(a * Math.PI / 4) * 66, -58 + Math.sin(a * Math.PI / 4) * 66); g.stroke(); }
      g.fillStyle = 'rgba(238,230,255,0.82)'; g.beginPath(); g.ellipse(48, 0, 18, 26, 0.2, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#241a30'; g.beginPath(); g.arc(0, -58, 12, 0, Math.PI * 2); g.fill();
    } else if (decor === 'altar') {
      g.fillStyle = '#5a4d34'; g.fillRect(-20, -128, 40, 136);
      g.fillRect(-32, -142, 64, 16); g.fillRect(-32, -8, 64, 14);
      g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 3;
      [-96, -64, -32].forEach((yy) => { g.beginPath(); g.moveTo(-20, yy); g.lineTo(20, yy); g.stroke(); });
      g.strokeStyle = th.glow; g.globalAlpha = 0.72; g.lineWidth = 3;
      g.beginPath(); g.ellipse(0, 22, 64, 18, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
    } else {
      g.fillStyle = '#2c1620'; g.fillRect(-44, -142, 88, 150);
      g.fillStyle = 'rgba(255,107,122,0.58)';
      g.beginPath(); g.moveTo(-24, -18); g.lineTo(-24, -102); g.quadraticCurveTo(0, -140, 24, -102); g.lineTo(24, -18); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,220,220,0.55)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(0, -132); g.lineTo(0, -18); g.moveTo(-24, -76); g.lineTo(24, -76); g.stroke();
      g.fillStyle = '#ffb84d'; g.beginPath(); g.ellipse(48, -14, 5, 11, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#e8dcc0'; g.fillRect(44, -6, 8, 18);
    }
    g.restore();
  }
  function drawSceneMarkers(g, mapId, th) {
    const bossLayer = mapId % 4 === 0;
    const entrance = { x: 300, y: 650 }, exit = { x: 1680, y: 500 };
    // 入口傳送門
    g.save();
    let glow = g.createRadialGradient(entrance.x, entrance.y - 42, 8, entrance.x, entrance.y - 42, 150);
    glow.addColorStop(0, 'rgba(125,215,255,0.42)'); glow.addColorStop(1, 'rgba(125,215,255,0)');
    g.fillStyle = glow; g.beginPath(); g.arc(entrance.x, entrance.y - 42, 150, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#7dd7ff'; g.lineWidth = 6; g.shadowColor = '#7dd7ff'; g.shadowBlur = 18;
    g.beginPath(); g.ellipse(entrance.x, entrance.y, 92, 28, 0, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.ellipse(entrance.x, entrance.y, 64, 19, 0, 0, Math.PI * 2); g.stroke();
    g.shadowBlur = 0; g.fillStyle = '#dff6ff'; g.font = '900 24px sans-serif'; g.textAlign = 'center';
    g.fillText('入口', entrance.x, entrance.y + 58);
    // 出口門 / 王房
    glow = g.createRadialGradient(exit.x, exit.y - 70, 10, exit.x, exit.y - 70, bossLayer ? 280 : 190);
    glow.addColorStop(0, bossLayer ? 'rgba(255,80,70,0.40)' : 'rgba(255,220,140,0.34)');
    glow.addColorStop(1, 'rgba(255,220,140,0)');
    g.fillStyle = glow; g.beginPath(); g.arc(exit.x, exit.y - 70, bossLayer ? 280 : 190, 0, Math.PI * 2); g.fill();
    if (bossLayer) {
      g.strokeStyle = 'rgba(255,107,122,0.78)'; g.lineWidth = 5; g.shadowColor = '#ff6b7a'; g.shadowBlur = 16;
      g.beginPath(); g.ellipse(exit.x - 90, exit.y + 70, 230, 76, 0, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 2; g.beginPath(); g.ellipse(exit.x - 90, exit.y + 70, 188, 58, 0, 0, Math.PI * 2); g.stroke();
    }
    g.shadowBlur = 0;
    g.fillStyle = '#241a12'; g.fillRect(exit.x - 82, exit.y - 190, 164, 210);
    g.fillStyle = bossLayer ? '#4d1220' : '#332612'; g.fillRect(exit.x - 62, exit.y - 168, 124, 188);
    g.strokeStyle = bossLayer ? '#ff6b7a' : '#d9b45b'; g.lineWidth = 6; g.strokeRect(exit.x - 62, exit.y - 168, 124, 188);
    g.beginPath(); g.moveTo(exit.x, exit.y - 168); g.lineTo(exit.x, exit.y + 20); g.stroke();
    g.fillStyle = '#ffe2a0'; g.font = '900 25px sans-serif';
    g.fillText(bossLayer ? '王房・出口' : '出口・下一層', exit.x, exit.y + 62);
    // 場景名牌（世界座標，走到附近才看見，不遮HUD）
    g.font = '900 30px sans-serif'; g.shadowColor = '#000'; g.shadowBlur = 8;
    g.fillStyle = '#fff3cf'; g.fillText(th.name, WORLD_W / 2, 118); g.shadowBlur = 0;
    g.restore();
  }
  function buildSceneCanvas(mapId) {
    const th = sceneTheme(mapId);
    const canvasEl = document.createElement('canvas');
    canvasEl.width = WORLD_W; canvasEl.height = WORLD_H;
    const g = canvasEl.getContext('2d');
    const grad = g.createLinearGradient(0, 0, WORLD_W, WORLD_H);
    grad.addColorStop(0, '#11131c'); grad.addColorStop(0.55, th.ground); grad.addColorStop(1, '#090a10');
    g.fillStyle = grad; g.fillRect(0, 0, WORLD_W, WORLD_H);
    if (artReady('bg')) {
      const c = th.crop;
      g.save();
      if (th.flip) { g.translate(WORLD_W, 0); g.scale(-1, 1); }
      g.globalAlpha = mapId <= 4 ? 0.92 : 0.78;
      g.drawImage(ART.bg, c[0], c[1], c[2], c[3], 0, 0, WORLD_W, WORLD_H);
      g.restore();
    }
    g.globalCompositeOperation = 'overlay'; g.fillStyle = th.tint; g.fillRect(0, 0, WORLD_W, WORLD_H);
    g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgba(18,20,28,0.34)'; g.fillRect(0, 0, WORLD_W, WORLD_H);
    g.globalCompositeOperation = 'source-over';
    drawSceneDecor(g, mapId, th);
    drawSceneMarkers(g, mapId, th);
    // 光影：中央戰鬥區提亮、四角壓暗。
    const light = g.createRadialGradient(WORLD_W / 2, WORLD_H / 2, 120, WORLD_W / 2, WORLD_H / 2, 980);
    light.addColorStop(0, 'rgba(255,238,196,0.10)'); light.addColorStop(0.62, 'rgba(0,0,0,0)');
    light.addColorStop(1, 'rgba(0,0,0,0.52)');
    g.fillStyle = light; g.fillRect(0, 0, WORLD_W, WORLD_H);
    return canvasEl;
  }
  function drawSceneBackground(mapId) {
    const key = mapId + ':' + (artReady('bg') ? 'art' : 'fallback');
    if (!sceneCache[key]) sceneCache[key] = buildSceneCanvas(mapId);
    ctx.drawImage(sceneCache[key], -camera.x, -camera.y);
    const th = sceneTheme(mapId);
    const pulse = 0.55 + Math.sin(performance.now() / 520) * 0.18;
    ctx.save(); ctx.translate(-camera.x, -camera.y);
    ctx.strokeStyle = 'rgba(125,215,255,' + pulse + ')'; ctx.lineWidth = 3; ctx.shadowColor = '#7dd7ff'; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.ellipse(300, 650, 104, 32, 0, 0, Math.PI * 2); ctx.stroke();
    if (mapId % 4 === 0) {
      ctx.strokeStyle = 'rgba(255,107,122,' + pulse + ')'; ctx.shadowColor = '#ff6b7a';
      ctx.beginPath(); ctx.ellipse(1590, 570, 242, 82, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
    if (mapId === 5 || mapId === 3) { ctx.fillStyle = 'rgba(190,220,210,0.08)'; ctx.fillRect(0, 0, W, H); }
    const wlTint = { light: 'rgba(255,220,140,0.06)', disaster: 'rgba(255,90,40,0.10)', rift: 'rgba(80,180,255,0.10)', chaosline: 'rgba(160,90,255,0.10)' }[currentWorldline().id];
    if (wlTint) { ctx.fillStyle = wlTint; ctx.fillRect(0, 0, W, H); }
    const vignette = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.36, W / 2, H / 2, Math.max(W, H) * 0.72);
    vignette.addColorStop(0, 'rgba(0,0,0,0)'); vignette.addColorStop(1, 'rgba(0,0,0,0.34)');
    ctx.fillStyle = vignette; ctx.fillRect(0, 0, W, H);
    return true;
  }
  function drawBackground() {
    if (inMap && drawSceneBackground(currentMap)) return;
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    if (inMap) { grad.addColorStop(0, '#14101d'); grad.addColorStop(0.5, '#201713'); grad.addColorStop(1, '#0c0a0f'); }
    else { grad.addColorStop(0, '#1c2738'); grad.addColorStop(0.45, '#33301f'); grad.addColorStop(1, '#171208'); }
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    if (!inMap) {
      // 村莊：遠景建築輪廓（屋頂、亮窗），不是黑塔柱子
      for (let i = 0; i < 7; i++) {
        const bx = i * 145 - 30, bw = 118, bh = 86 + seeded(i) * 46, by = 196 - bh;
        ctx.fillStyle = i % 2 ? '#23202a' : '#2a2430';
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = '#3a2a20';
        ctx.beginPath(); ctx.moveTo(bx - 10, by + 4); ctx.lineTo(bx + bw / 2, by - 38 - seeded(i + 9) * 16); ctx.lineTo(bx + bw + 10, by + 4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,196,92,0.85)';
        for (let wI = 0; wI < 4; wI++) {
          if (seeded(i * 10 + wI) > 0.35) ctx.fillRect(bx + 14 + wI * 26, by + 22 + (wI % 2) * 26, 11, 14);
        }
        ctx.fillStyle = '#17130f'; ctx.fillRect(bx + bw / 2 - 11, by + bh - 34, 22, 34);
      }
      // 地面石板紋理
      for (let i = 0; i < 90; i++) {
        const gx = seeded(i + 100) * W, gy = 215 + seeded(i + 200) * (H - 225);
        ctx.fillStyle = 'rgba(255,240,200,' + (0.03 + seeded(i) * 0.05) + ')';
        ctx.beginPath(); ctx.ellipse(gx, gy, 16 + seeded(i + 300) * 26, 5 + seeded(i + 400) * 6, 0, 0, Math.PI * 2); ctx.fill();
      }
      // 傳送陣光圈＋符文刻痕
      const px = 735, py = 372, pulse = 0.75 + Math.sin(performance.now() / 420) * 0.25;
      ctx.save();
      ctx.fillStyle = 'rgba(150,90,255,' + (0.10 * pulse) + ')';
      ctx.beginPath(); ctx.ellipse(px, py, 118, 34, 0, 0, Math.PI * 2); ctx.fill();
      [118, 92, 62].forEach((r, ri) => {
        ctx.strokeStyle = 'rgba(199,146,255,' + (0.85 - ri * 0.2) * pulse + ')'; ctx.lineWidth = 3 - ri * 0.6;
        ctx.beginPath(); ctx.ellipse(px, py, r, r * 0.29, 0, 0, Math.PI * 2); ctx.stroke();
      });
      ctx.strokeStyle = 'rgba(227,179,255,0.8)'; ctx.lineWidth = 2;
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2 + performance.now() / 4000;
        const rx = px + Math.cos(a) * 104, ry = py + Math.sin(a) * 30;
        ctx.beginPath(); ctx.moveTo(rx, ry - 5); ctx.lineTo(rx + 4, ry + 5); ctx.lineTo(rx - 4, ry + 5); ctx.closePath(); ctx.stroke();
      }
      ctx.restore();
    } else {
      // 地牢：石磚牆、火把光暈、地面裂紋
      ctx.fillStyle = '#1a1622'; ctx.fillRect(0, 52, W, 118);
      ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 72) { ctx.beginPath(); ctx.moveTo(x, 52); ctx.lineTo(x, 170); ctx.stroke(); }
      for (let y = 82; y < 170; y += 30) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      [130, 480, 830].forEach((tx, i) => {
        const fl = 0.8 + Math.sin(performance.now() / 130 + i * 2) * 0.2;
        const glow = ctx.createRadialGradient(tx, 108, 4, tx, 108, 95 * fl);
        glow.addColorStop(0, 'rgba(255,170,60,0.5)'); glow.addColorStop(1, 'rgba(255,120,30,0)');
        ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(tx, 108, 95 * fl, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4a3220'; ctx.fillRect(tx - 3, 108, 6, 30);
        ctx.fillStyle = '#ffb84d'; ctx.beginPath(); ctx.ellipse(tx, 100, 7, 13 * fl, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.ellipse(tx, 103, 3.5, 7 * fl, 0, 0, Math.PI * 2); ctx.fill();
      });
      for (let i = 0; i < 70; i++) {
        const gx = seeded(i + 500) * W, gy = 185 + seeded(i + 600) * (H - 200);
        ctx.fillStyle = 'rgba(200,180,150,' + (0.02 + seeded(i) * 0.045) + ')';
        ctx.beginPath(); ctx.ellipse(gx, gy, 20 + seeded(i + 700) * 34, 6 + seeded(i + 800) * 7, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 8; i++) {
        let cx = seeded(i + 900) * W, cy = 230 + seeded(i + 950) * 260;
        ctx.beginPath(); ctx.moveTo(cx, cy);
        for (let s = 0; s < 4; s++) { cx += (seeded(i * 4 + s) - 0.5) * 60; cy += seeded(i * 7 + s) * 22; ctx.lineTo(cx, cy); }
        ctx.stroke();
      }
    }
    // 資訊由 objective 一行顯示，canvas 不疊字
    if (!inMap) { drawBlacksmith(); drawMerchant(); drawClassNPCs(); }
  }
  function drawMerchant() {
    const x = 735, y = 320;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(0, 46, 34, 9, 0, 0, Math.PI * 2); ctx.fill();
    // 長袍（漸層＋金邊）
    const robe = ctx.createLinearGradient(0, -20, 0, 46);
    robe.addColorStop(0, '#5b3596'); robe.addColorStop(1, '#2d1850');
    ctx.fillStyle = robe;
    ctx.beginPath(); ctx.moveTo(-16, -20); ctx.lineTo(16, -20); ctx.lineTo(26, 46); ctx.lineTo(-26, 46); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#d9b45b'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-26, 46); ctx.lineTo(26, 46); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(0, 44); ctx.stroke();
    // 袖子與手
    ctx.fillStyle = '#4b2a78';
    ctx.beginPath(); ctx.moveTo(-16, -14); ctx.lineTo(-34, 16); ctx.lineTo(-22, 22); ctx.lineTo(-10, 2); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(16, -14); ctx.lineTo(32, 8); ctx.lineTo(24, 16); ctx.lineTo(10, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8c39a'; ctx.beginPath(); ctx.arc(29, 12, 6, 0, Math.PI * 2); ctx.fill();
    // 臉、鬍子、尖帽
    ctx.beginPath(); ctx.arc(0, -34, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#cfd4dc';
    ctx.beginPath(); ctx.moveTo(-11, -26); ctx.quadraticCurveTo(0, 2, 11, -26); ctx.quadraticCurveTo(0, -18, -11, -26); ctx.fill();
    ctx.fillStyle = '#241a2e'; ctx.beginPath(); ctx.arc(-5, -37, 2, 0, Math.PI * 2); ctx.arc(5, -37, 2, 0, Math.PI * 2); ctx.fill();
    const hat = ctx.createLinearGradient(0, -84, 0, -42);
    hat.addColorStop(0, '#3d2270'); hat.addColorStop(1, '#241040');
    ctx.fillStyle = hat;
    ctx.beginPath(); ctx.moveTo(-25, -44); ctx.quadraticCurveTo(-4, -66, 6, -86); ctx.quadraticCurveTo(12, -64, 25, -44); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d9b45b'; ctx.fillRect(-25, -47, 50, 5);
    ctx.beginPath(); ctx.arc(6, -86, 4, 0, Math.PI * 2); ctx.fill();
    // 法杖＋水晶光暈
    ctx.strokeStyle = '#8a6a35'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(34, 44); ctx.lineTo(44, -54); ctx.stroke();
    const og = ctx.createRadialGradient(45, -62, 2, 45, -62, 26);
    og.addColorStop(0, 'rgba(227,179,255,0.9)'); og.addColorStop(1, 'rgba(160,90,255,0)');
    ctx.fillStyle = og; ctx.beginPath(); ctx.arc(45, -62, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e3b3ff';
    ctx.beginPath(); ctx.moveTo(45, -74); ctx.lineTo(53, -62); ctx.lineTo(45, -50); ctx.lineTo(37, -62); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '700 14px sans-serif'; ctx.textAlign = 'center';
    ctx.shadowColor = '#000'; ctx.shadowBlur = 4; ctx.fillText('傳送商人', 0, -96); ctx.shadowBlur = 0;
    ctx.font = '12px sans-serif'; ctx.fillStyle = '#e8dcc0'; ctx.fillText('點我選難度', 0, 66);
    ctx.restore();
  }
  function drawBlacksmith() {
    const x = 500, y = 330;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(0, 46, 42, 10, 0, 0, Math.PI * 2); ctx.fill();
    // 鍛造棚與火爐
    ctx.fillStyle = '#3a2a20'; ctx.fillRect(-52, -58, 8, 96); ctx.fillRect(44, -58, 8, 96);
    ctx.fillStyle = '#5a4030'; ctx.beginPath(); ctx.moveTo(-64, -56); ctx.lineTo(0, -88); ctx.lineTo(64, -56); ctx.closePath(); ctx.fill();
    const fire = ctx.createRadialGradient(-30, 18, 3, -30, 18, 34);
    fire.addColorStop(0, 'rgba(255,190,80,0.95)'); fire.addColorStop(1, 'rgba(255,90,30,0)');
    ctx.fillStyle = fire; ctx.beginPath(); ctx.arc(-30, 18, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2c2c34'; roundRect(-46, 8, 32, 30, 5); ctx.fill();
    ctx.fillStyle = '#ffb84d'; ctx.beginPath(); ctx.ellipse(-30, 20, 8, 12, 0, 0, Math.PI * 2); ctx.fill();
    // 鐵砧
    ctx.fillStyle = '#596273'; ctx.fillRect(8, 18, 42, 10); ctx.fillRect(22, 28, 14, 14);
    ctx.beginPath(); ctx.moveTo(50, 18); ctx.lineTo(66, 23); ctx.lineTo(50, 28); ctx.closePath(); ctx.fill();
    // 鐵匠（圍裙＋鎚子）
    ctx.fillStyle = '#6b4a2f'; ctx.beginPath(); ctx.moveTo(-8, -18); ctx.lineTo(14, -18); ctx.lineTo(18, 40); ctx.lineTo(-12, 40); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3d3d46'; ctx.fillRect(-6, -14, 18, 42);
    ctx.fillStyle = '#e8c39a'; ctx.beginPath(); ctx.arc(3, -32, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#241a12'; ctx.beginPath(); ctx.arc(3, -38, 14, Math.PI, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a6a35'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(14, -8); ctx.lineTo(34, -30); ctx.stroke();
    ctx.fillStyle = '#9aa3ad'; ctx.fillRect(28, -42, 18, 12);
    ctx.fillStyle = '#fff'; ctx.font = '700 14px sans-serif'; ctx.textAlign = 'center';
    ctx.shadowColor = '#000'; ctx.shadowBlur = 4; ctx.fillText('鐵匠', 0, -98); ctx.shadowBlur = 0;
    ctx.font = '12px sans-serif'; ctx.fillStyle = '#e8dcc0'; ctx.fillText('點我分解白胚子／打造', 0, 66);
    ctx.restore();
  }
  function drawClassNPCs() {
    // 村莊四職業展示：法師/弓手/祭司新模型待機施放，騎士為玩家本人。
    const now = performance.now() / 1000;
    const npcs = [['mage-cast', 150, 392, 178, '法師・Uriel', now * 2.2], ['archer-shoot', 300, 410, 172, '弓手・Erika', now * 1.6 + 3], ['cleric-heal', 620, 405, 176, '祭司・Paladin', now * 2 + 5]];
    npcs.forEach((n) => {
      if (!spriteReady(n[0])) return;
      drawSprite(n[0], n[1], n[2], n[3], 1, n[5]);
      ctx.fillStyle = '#ffe2a0'; ctx.font = '700 13px sans-serif'; ctx.textAlign = 'center';
      ctx.shadowColor = '#000'; ctx.shadowBlur = 4; ctx.fillText(n[4], n[1], n[2] - n[3] - 8); ctx.shadowBlur = 0;
    });
  }
  function drawKnight() {
    trackMove(player, 15);
    if (spriteReady('knight-walk')) {
      const now = performance.now() / 1000;
      let name = 'knight-idle', phase = now * 3;
      if (player.swingT > 0) { name = 'knight-slash'; phase = (0.28 - player.swingT) / 0.28 * 8; }
      else if (player._moving) { name = 'knight-walk'; phase = player._phase; }
      drawSprite(name, player.x, player.y + 48, 196, player.face, phase, player.hurtT > 0);
      if (player.swingT > 0) { // 閃電劍氣：鋸齒電弧＋劍光弧
        ctx.save();
        ctx.strokeStyle = '#bfe9ff'; ctx.lineWidth = 3; ctx.shadowColor = '#54c8ff'; ctx.shadowBlur = 18; ctx.lineCap = 'round';
        ctx.beginPath();
        let lx = player.x + player.face * 38, ly = player.y - 52; ctx.moveTo(lx, ly);
        for (let i = 1; i <= 6; i++) { lx += player.face * (16 + Math.random() * 14); ly += (Math.random() - 0.32) * 34; ctx.lineTo(lx, ly); }
        ctx.stroke();
        ctx.strokeStyle = 'rgba(190,235,255,0.85)'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(player.x + player.face * 26, player.y - 26, 88, player.face > 0 ? -1.15 : 2.0, player.face > 0 ? 0.85 : 4.25); ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#fff'; ctx.font = '700 13px sans-serif'; ctx.textAlign = 'center';
      ctx.shadowColor = '#000'; ctx.shadowBlur = 4;
      ctx.fillText((S.name || '騎士') + ' Lv' + S.level + ' 騎士', player.x, player.y - 158);
      ctx.shadowBlur = 0;
      return;
    }
    if (artReady('knight')) {
      const bob = Math.sin(performance.now() / 260) * 3;
      const h = 168, w = h * ART.knight.naturalWidth / ART.knight.naturalHeight;
      ctx.save(); ctx.translate(player.x, player.y + 46 + bob);
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(0, 2, 44, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.scale(player.face, 1);
      if (player.swingT > 0) ctx.rotate(-0.06 + (0.28 - player.swingT) * 0.35);
      ctx.drawImage(ART.knight, -w / 2, -h, w, h);
      if (player.hurtT > 0) { ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = 'rgba(255,60,40,0.35)'; ctx.fillRect(-w / 2, -h, w, h); ctx.globalCompositeOperation = 'source-over'; }
      ctx.restore();
      // 劍氣弧光（程序特效疊圖檔）
      if (player.swingT > 0) {
        ctx.save(); ctx.strokeStyle = weaponColor(); ctx.lineWidth = 5; ctx.shadowColor = weaponColor(); ctx.shadowBlur = 16;
        ctx.beginPath(); ctx.arc(player.x + player.face * 30, player.y - 20, 72, player.face > 0 ? -1.1 : 2.0, player.face > 0 ? 0.9 : 4.2); ctx.stroke(); ctx.restore();
      }
      ctx.fillStyle = '#fff'; ctx.font = '700 13px sans-serif'; ctx.textAlign = 'center';
      ctx.shadowColor = '#000'; ctx.shadowBlur = 4;
      ctx.fillText((S.name || '騎士') + ' Lv' + S.level, player.x, player.y - 132);
      ctx.shadowBlur = 0;
      return;
    }
    drawKnightProcedural();
  }
  function drawKnightProcedural() {
    const color = weaponColor();
    const bob = Math.sin(performance.now() / 260) * 1.6;
    ctx.save(); ctx.translate(player.x, player.y + bob); ctx.scale(player.face * 1.38, 1.38); // 騎士放大，披風盔甲更明顯
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(0, 42 - bob, 36, 10, 0, 0, Math.PI * 2); ctx.fill();
    if (player.hurtT > 0) { ctx.strokeStyle = '#ff6b57'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.stroke(); }
    // 披風（身後飄動）
    const sway = Math.sin(performance.now() / 300) * 5;
    const cape = ctx.createLinearGradient(0, -26, 0, 44);
    cape.addColorStop(0, '#8a2432'); cape.addColorStop(1, '#4d1220');
    ctx.fillStyle = cape;
    ctx.beginPath(); ctx.moveTo(-8, -28); ctx.quadraticCurveTo(-40, -6, -36 + sway, 42);
    ctx.quadraticCurveTo(-20, 34, -12, 44); ctx.quadraticCurveTo(-16, 4, -4, -24); ctx.closePath(); ctx.fill();
    // 腿甲與戰靴
    [-13, 6].forEach((lx) => {
      const leg = ctx.createLinearGradient(lx, 14, lx + 14, 14);
      leg.addColorStop(0, '#3d4c63'); leg.addColorStop(0.5, '#7d8ea6'); leg.addColorStop(1, '#2c3850');
      ctx.fillStyle = leg; roundRect(lx, 14, 14, 22, 5); ctx.fill();
      ctx.fillStyle = '#22293a'; roundRect(lx - 2, 33, 19, 9, 4); ctx.fill();
      ctx.fillStyle = '#d9b45b'; ctx.fillRect(lx, 20, 14, 3);
    });
    // 胸甲（金屬漸層＋中央稜線＋紋章）
    const armor = ctx.createLinearGradient(-26, 0, 26, 0);
    armor.addColorStop(0, '#46586f'); armor.addColorStop(0.45, '#aebdd2'); armor.addColorStop(0.62, '#7d8ea6'); armor.addColorStop(1, '#39465c');
    ctx.fillStyle = armor;
    ctx.beginPath(); ctx.moveTo(-24, -24); ctx.lineTo(24, -24); ctx.lineTo(19, 16); ctx.lineTo(-19, 16); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(20,26,40,0.55)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(0, 16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-24, -8); ctx.quadraticCurveTo(0, 0, 24, -8); ctx.stroke();
    ctx.fillStyle = '#d9b45b';
    ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(6, -7); ctx.lineTo(0, 2); ctx.lineTo(-6, -7); ctx.closePath(); ctx.fill();
    // 腰帶
    ctx.fillStyle = '#4a3220'; ctx.fillRect(-20, 13, 40, 7);
    ctx.fillStyle = '#d9b45b'; ctx.fillRect(-5, 13, 10, 7);
    // 肩甲
    [-1, 1].forEach((s) => {
      const pa = ctx.createRadialGradient(s * 25, -26, 2, s * 25, -22, 17);
      pa.addColorStop(0, '#c3d0e2'); pa.addColorStop(1, '#46586f');
      ctx.fillStyle = pa; ctx.beginPath(); ctx.arc(s * 25, -22, 14, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
      ctx.strokeStyle = '#d9b45b'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(s * 25, -22, 14, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    });
    // 頭盔：盔體、面甲縫、羽飾
    const helm = ctx.createLinearGradient(-18, 0, 18, 0);
    helm.addColorStop(0, '#5a6b84'); helm.addColorStop(0.5, '#c9d6e8'); helm.addColorStop(1, '#46586f');
    ctx.fillStyle = helm;
    ctx.beginPath(); ctx.arc(0, -38, 18, Math.PI, 0); ctx.lineTo(16, -24); ctx.quadraticCurveTo(0, -18, -16, -24); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#141a26'; roundRect(-11, -40, 22, 5, 2); ctx.fill(); // 眼縫
    ctx.fillStyle = '#9fd8ff'; ctx.fillRect(-8, -39, 5, 3); ctx.fillRect(3, -39, 5, 3);
    ctx.strokeStyle = 'rgba(20,26,40,0.5)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -56); ctx.lineTo(0, -24); ctx.stroke();
    ctx.fillStyle = '#a32436';
    ctx.beginPath(); ctx.moveTo(-3, -56); ctx.quadraticCurveTo(-16, -72, -26, -66);
    ctx.quadraticCurveTo(-14, -58, -4, -50); ctx.closePath(); ctx.fill();
    // 武器臂＋劍（刃面漸層＋屬性光澤）
    const swing = player.swingT > 0 ? -1.05 + (0.28 - player.swingT) * 4.6 : 0.3;
    ctx.save(); ctx.translate(25, -12); ctx.rotate(swing);
    ctx.fillStyle = '#5a6b84'; roundRect(-5, -5, 16, 11, 5); ctx.fill(); // 臂甲
    const bladeLen = S.weapon === 'greatsword' ? 78 : 58;
    const blade = ctx.createLinearGradient(8, 0, 8 + bladeLen, 0);
    blade.addColorStop(0, '#e8f0fa'); blade.addColorStop(0.55, color); blade.addColorStop(1, '#ffffff');
    ctx.shadowColor = color; ctx.shadowBlur = 12;
    ctx.fillStyle = blade;
    ctx.beginPath(); ctx.moveTo(8, -4); ctx.lineTo(8 + bladeLen - 12, -3); ctx.lineTo(8 + bladeLen, 0);
    ctx.lineTo(8 + bladeLen - 12, 3); ctx.lineTo(8, 4); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(30,40,60,0.6)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(8 + bladeLen - 10, 0); ctx.stroke();
    ctx.fillStyle = '#d9b45b'; ctx.fillRect(4, -9, 5, 18); // 護手
    ctx.fillStyle = '#4a3220'; ctx.fillRect(-6, -3, 11, 6); // 握柄
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(-8, 0, 4, 0, Math.PI * 2); ctx.fill(); // 劍首寶石
    ctx.restore();
    // 盾牌（紋章十字＋金邊＋凸面光澤）
    if (S.weapon === 'shield' && S.equipped && S.equipped.shield) {
      const sh = ctx.createLinearGradient(-44, 0, -8, 0);
      sh.addColorStop(0, '#2b4a75'); sh.addColorStop(0.5, '#4d7ab5'); sh.addColorStop(1, '#223d63');
      ctx.fillStyle = sh; ctx.strokeStyle = '#d9b45b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-42, -26); ctx.lineTo(-12, -30); ctx.lineTo(-10, 6);
      ctx.quadraticCurveTo(-16, 26, -27, 34); ctx.quadraticCurveTo(-38, 26, -42, 6); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e8eef7';
      ctx.fillRect(-30, -24, 6, 44); ctx.fillRect(-39, -12, 24, 6);
      ctx.fillStyle = '#d9b45b'; ctx.beginPath(); ctx.arc(-27, -9, 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#fff'; ctx.font = '700 13px sans-serif'; ctx.textAlign = 'center';
    ctx.shadowColor = '#000'; ctx.shadowBlur = 4;
    ctx.fillText((S.name || '騎士') + ' Lv' + S.level, player.x, player.y - 98);
    ctx.shadowBlur = 0;
  }
  function drawMonster(m) {
    trackMove(m, 14);
    const spriteMap = { front: ['skeleton-walk', 'skeleton-attack', null], ranged: ['archer-walk', 'archer-shoot', 'brightness(0.72) hue-rotate(35deg)'],
      mage: ['mage-walk', 'mage-cast', 'brightness(0.8) hue-rotate(-35deg)'], elite: ['demon-walk', 'demon-attack', null], boss: ['demon-walk', 'demon-attack', 'brightness(1.08) saturate(1.5)'] };
    const sm = spriteMap[m.role];
    if (sm && spriteReady(sm[0])) {
      const dd = dist(player, m);
      const attacking = dd < (m.role === 'mage' || m.role === 'ranged' ? 400 : m.r + player.r + 46);
      const now = performance.now() / 1000;
      const name = attacking && !m._moving ? sm[1] : sm[0];
      const phase = name === sm[1] ? now * 7 + m.x : m._phase;
      const h = m.role === 'boss' ? 252 : m.role === 'elite' ? 218 : 168;
      const face = player.x >= m.x ? 1 : -1;
      if (m.role === 'elite' || m.role === 'boss') {
        ctx.fillStyle = 'rgba(255,80,50,0.10)'; ctx.beginPath(); ctx.arc(m.x, m.y, 132, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,150,70,0.6)'; ctx.setLineDash([9, 8]); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(m.x, m.y + 30, 118, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      }
      if (m.role === 'mage') { ctx.strokeStyle = 'rgba(199,146,255,0.85)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(m.x, m.y + 44, 62, 17, 0, 0, Math.PI * 2); ctx.stroke(); }
      drawSprite(name, m.x, m.y + 48, h, face, phase, m.hitT > 0, sm[2]);
      if (m.shield > 0) { ctx.strokeStyle = 'rgba(125,215,255,0.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(m.x, m.y - 30, 74, 0, Math.PI * 2); ctx.stroke(); }
      const bw = m.role === 'boss' ? 150 : 104, by = m.y + 48 - h - 16;
      ctx.fillStyle = 'rgba(0,0,0,0.68)'; ctx.fillRect(m.x - bw / 2, by, bw, 8);
      ctx.fillStyle = m.role === 'mage' ? '#c792ff' : '#e5483d'; ctx.fillRect(m.x - bw / 2, by, bw * clamp(m.hp / m.maxHp, 0, 1), 8);
      ctx.font = '700 12px sans-serif'; ctx.textAlign = 'center';
      const plate = m.name + ' Lv' + (m.monsterLevel || '?') + (m.buffT > 0 ? ' 增益x' + m.buffStacks : '');
      const plateW = ctx.measureText(plate).width + 14;
      ctx.fillStyle = 'rgba(0,0,0,0.58)'; roundRect(m.x - plateW / 2, by - 24, plateW, 17, 8); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.shadowColor = '#000'; ctx.shadowBlur = 3; ctx.fillText(plate, m.x, by - 11);
      const rl = resistLabel();
      if (rl) { ctx.fillStyle = '#ffb84d'; ctx.font = '700 11px sans-serif'; ctx.fillText(rl, m.x, m.y + 68); }
      if (m.role === 'mage') { ctx.fillStyle = '#e3b3ff'; ctx.font = '700 12px sans-serif'; ctx.fillText('優先擊殺', m.x, m.y + (rl ? 84 : 68)); }
      ctx.shadowBlur = 0;
      return;
    }
    const key = 'monster_' + m.role;
    if (artReady(key)) {
      const img = ART[key];
      const h = m.role === 'boss' ? 190 : m.role === 'elite' ? 160 : 132;
      const w = h * img.naturalWidth / img.naturalHeight;
      const bob = Math.sin(performance.now() / 300 + m.x) * 2;
      if (m.role === 'elite') {
        ctx.fillStyle = 'rgba(255,184,77,0.10)'; ctx.beginPath(); ctx.arc(m.x, m.y, 145, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,184,77,0.55)'; ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.arc(m.x, m.y, 145, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      }
      if (m.role === 'mage') {
        ctx.strokeStyle = 'rgba(199,146,255,0.85)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(m.x, m.y, m.r + 22 + Math.sin(performance.now() / 180) * 3, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(m.x, m.y + 48, Math.max(30, w * 0.32), 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save();
      if (m.hitT > 0) ctx.filter = 'brightness(1.9)';
      ctx.drawImage(img, m.x - w / 2, m.y + 48 - h + bob, w, h);
      ctx.restore();
      if (m.shield > 0) { ctx.strokeStyle = 'rgba(125,215,255,0.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(m.x, m.y, m.r + 18, 0, Math.PI * 2); ctx.stroke(); }
      const bw = Math.max(76, w * 0.82), by = m.y + 48 - h - 18;
      ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(m.x - bw / 2, by, bw, 8);
      ctx.fillStyle = m.role === 'mage' ? '#c792ff' : '#e5483d'; ctx.fillRect(m.x - bw / 2, by, bw * clamp(m.hp / m.maxHp, 0, 1), 8);
      ctx.font = '700 12px sans-serif'; ctx.textAlign = 'center';
      const plate = m.name + ' Lv' + (m.monsterLevel || '?') + (m.buffT > 0 ? ' 增益x' + m.buffStacks : '');
      const lane = Math.abs(Math.round(m.x * 0.7 + m.y)) % 3, plateY = by - 6 - lane * 14, plateW = ctx.measureText(plate).width + 12;
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; roundRect(m.x - plateW / 2, plateY - 12, plateW, 16, 8); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.shadowColor = '#000'; ctx.shadowBlur = 3;
      ctx.fillText(plate, m.x, plateY);
      const rl2 = resistLabel();
      if (rl2) { ctx.fillStyle = '#ffb84d'; ctx.font = '700 11px sans-serif'; ctx.fillText(rl2, m.x, m.y + 66); }
      if (m.role === 'mage') { ctx.fillStyle = '#e3b3ff'; ctx.font = '700 12px sans-serif'; ctx.fillText('優先擊殺', m.x, m.y + (rl2 ? 82 : 66)); }
      ctx.shadowBlur = 0;
      return;
    }
    drawMonsterProcedural(m);
  }
  function drawMonsterProcedural(m) {
    ctx.save(); ctx.translate(m.x, m.y); ctx.scale(1.24, 1.24); // 怪物同步放大比例
    if (m.role === 'elite') {
      ctx.fillStyle = 'rgba(255,184,77,0.10)'; ctx.beginPath(); ctx.arc(0, 0, 145, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,184,77,0.55)'; ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.arc(0, 0, 145, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }
    if (m.role === 'mage') {
      ctx.strokeStyle = 'rgba(199,146,255,0.85)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, m.r + 14 + Math.sin(performance.now() / 180) * 3, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(227,179,255,0.4)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, m.r + 22 + Math.sin(performance.now() / 180 + 1) * 3, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(0, m.r + 12, m.r + 4, 9, 0, 0, Math.PI * 2); ctx.fill();
    const flash = m.hitT > 0;
    const body = (c1, c2) => { const gr = ctx.createLinearGradient(-m.r, 0, m.r, 0); gr.addColorStop(0, c1); gr.addColorStop(0.5, flash ? '#ffffff' : c2); gr.addColorStop(1, c1); return gr; };
    const eyes = (ex, ey, col) => {
      ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 7;
      ctx.beginPath(); ctx.arc(-ex, ey, 3.2, 0, Math.PI * 2); ctx.arc(ex, ey, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    };
    if (m.role === 'mage') {
      // 怪物法師：紫袍、尖帽、法杖水晶
      ctx.fillStyle = body('#2d1850', '#6b439e');
      ctx.beginPath(); ctx.moveTo(-13, -16); ctx.lineTo(13, -16); ctx.lineTo(24, 34); ctx.lineTo(-24, 34); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#c792ff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-24, 34); ctx.lineTo(24, 34); ctx.stroke();
      ctx.fillStyle = flash ? '#fff' : '#8a7a5c'; ctx.beginPath(); ctx.arc(0, -26, 13, 0, Math.PI * 2); ctx.fill();
      eyes(5, -28, '#e3b3ff');
      ctx.fillStyle = body('#241040', '#4b2a78');
      ctx.beginPath(); ctx.moveTo(-19, -34); ctx.quadraticCurveTo(-2, -52, 8, -68); ctx.quadraticCurveTo(13, -50, 19, -34); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#5c4020'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(24, 32); ctx.lineTo(34, -40); ctx.stroke();
      const og = ctx.createRadialGradient(35, -48, 2, 35, -48, 24);
      og.addColorStop(0, 'rgba(227,179,255,0.95)'); og.addColorStop(1, 'rgba(160,90,255,0)');
      ctx.fillStyle = og; ctx.beginPath(); ctx.arc(35, -48, 24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e3b3ff';
      ctx.beginPath(); ctx.moveTo(35, -58); ctx.lineTo(42, -48); ctx.lineTo(35, -38); ctx.lineTo(28, -48); ctx.closePath(); ctx.fill();
    } else if (m.role === 'ranged') {
      // 遠程腐弓手：兜帽、皮甲、弓與箭
      ctx.fillStyle = body('#3d4a26', '#7a9a4d');
      ctx.beginPath(); ctx.moveTo(-15, -14); ctx.lineTo(15, -14); ctx.lineTo(12, 26); ctx.lineTo(-12, 26); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#4a3220'; ctx.fillRect(-13, 8, 26, 6);
      ctx.fillStyle = flash ? '#fff' : '#9ab87a'; ctx.beginPath(); ctx.arc(0, -25, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = body('#2c381c', '#556b35');
      ctx.beginPath(); ctx.arc(0, -27, 15, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(13, -14); ctx.lineTo(-13, -14); ctx.closePath(); ctx.fill();
      eyes(4.5, -26, '#d8ff7a');
      ctx.strokeStyle = '#6b4a1f'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(-24, 0, 24, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = 'rgba(240,240,220,0.8)'; ctx.lineWidth = 1.5;
      const bowTop = { x: -24 + Math.cos(-1.25) * 24, y: Math.sin(-1.25) * 24 };
      const bowBot = { x: -24 + Math.cos(1.25) * 24, y: Math.sin(1.25) * 24 };
      ctx.beginPath(); ctx.moveTo(bowTop.x, bowTop.y); ctx.lineTo(bowBot.x, bowBot.y); ctx.stroke();
      ctx.strokeStyle = '#c9b48a'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-34, 0); ctx.stroke();
      ctx.fillStyle = '#d8e2ee';
      ctx.beginPath(); ctx.moveTo(-40, 0); ctx.lineTo(-32, -4); ctx.lineTo(-32, 4); ctx.closePath(); ctx.fill();
    } else {
      // 前排骸兵／精英／小王：盔甲軀幹、頭盔或王冠、武器
      const boss = m.role === 'boss', elite = m.role === 'elite';
      if (boss) { // 小王披風
        const cp = ctx.createLinearGradient(0, -30, 0, 48);
        cp.addColorStop(0, '#5c1620'); cp.addColorStop(1, '#2c0a12');
        ctx.fillStyle = cp;
        ctx.beginPath(); ctx.moveTo(-20, -30); ctx.quadraticCurveTo(-52, 0, -46, 48);
        ctx.lineTo(46, 48); ctx.quadraticCurveTo(52, 0, 20, -30); ctx.closePath(); ctx.fill();
      }
      const c1 = boss ? '#5c2a26' : elite ? '#6b4d1f' : '#4d565f';
      const c2 = boss ? '#c25a4a' : elite ? '#e0a84d' : '#9aa3ad';
      ctx.fillStyle = body(c1, c2);
      ctx.beginPath(); ctx.moveTo(-m.r * 0.85, -m.r * 0.55); ctx.lineTo(m.r * 0.85, -m.r * 0.55);
      ctx.lineTo(m.r * 0.7, m.r * 1.05); ctx.lineTo(-m.r * 0.7, m.r * 1.05); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(15,12,10,0.5)'; ctx.lineWidth = 1.5;
      for (let i = 1; i <= 3; i++) { const ry = -m.r * 0.55 + i * m.r * 0.4; ctx.beginPath(); ctx.moveTo(-m.r * 0.8, ry); ctx.quadraticCurveTo(0, ry + 6, m.r * 0.8, ry); ctx.stroke(); }
      // 肩甲尖刺
      [-1, 1].forEach((s) => {
        ctx.fillStyle = body(c1, c2);
        ctx.beginPath(); ctx.arc(s * m.r * 0.88, -m.r * 0.5, m.r * 0.42, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
        ctx.fillStyle = '#d8dee8';
        ctx.beginPath(); ctx.moveTo(s * m.r * 1.05, -m.r * 0.72); ctx.lineTo(s * m.r * 1.28, -m.r * 1.05); ctx.lineTo(s * m.r * 0.82, -m.r * 0.85); ctx.closePath(); ctx.fill();
      });
      // 頭：骷髏臉／精英頭盔／小王角盔
      ctx.fillStyle = flash ? '#fff' : (boss ? '#8a5a4a' : '#cfd4c8');
      ctx.beginPath(); ctx.arc(0, -m.r * 0.92, m.r * 0.52, 0, Math.PI * 2); ctx.fill();
      eyes(m.r * 0.2, -m.r * 0.95, boss ? '#ff5a3d' : elite ? '#ffb84d' : '#b7ff7d');
      ctx.strokeStyle = 'rgba(20,18,14,0.7)'; ctx.lineWidth = 1.5;
      for (let tI = -1; tI <= 1; tI++) { ctx.beginPath(); ctx.moveTo(tI * 6, -m.r * 0.62); ctx.lineTo(tI * 6, -m.r * 0.5); ctx.stroke(); }
      if (elite || boss) {
        ctx.fillStyle = '#d9b45b';
        ctx.beginPath();
        ctx.moveTo(-m.r * 0.55, -m.r * 1.28); ctx.lineTo(-m.r * 0.4, -m.r * 1.62); ctx.lineTo(-m.r * 0.14, -m.r * 1.34);
        ctx.lineTo(0, -m.r * 1.7); ctx.lineTo(m.r * 0.14, -m.r * 1.34); ctx.lineTo(m.r * 0.4, -m.r * 1.62);
        ctx.lineTo(m.r * 0.55, -m.r * 1.28); ctx.closePath(); ctx.fill();
        ctx.fillStyle = boss ? '#ff5a3d' : '#c792ff';
        ctx.beginPath(); ctx.arc(0, -m.r * 1.36, 4, 0, Math.PI * 2); ctx.fill();
      }
      if (boss) { // 雙角
        ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 6; ctx.lineCap = 'round';
        [-1, 1].forEach((s) => { ctx.beginPath(); ctx.moveTo(s * m.r * 0.45, -m.r * 1.15); ctx.quadraticCurveTo(s * m.r * 0.95, -m.r * 1.35, s * m.r * 0.9, -m.r * 1.75); ctx.stroke(); });
      }
      // 武器：前排鏽劍、精英金斧、小王巨劍
      ctx.save(); ctx.translate(-m.r * 0.95, -m.r * 0.1); ctx.rotate(0.7);
      if (elite) {
        ctx.strokeStyle = '#6b4a1f'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(0, -34); ctx.stroke();
        ctx.fillStyle = '#e8c96a';
        ctx.beginPath(); ctx.moveTo(0, -38); ctx.quadraticCurveTo(-26, -30, -24, -8); ctx.quadraticCurveTo(-12, -16, 0, -14); ctx.closePath(); ctx.fill();
      } else {
        const wl = boss ? 64 : 40;
        const bl = ctx.createLinearGradient(0, 0, 0, -wl);
        bl.addColorStop(0, boss ? '#ffb0a0' : '#aeb9c6'); bl.addColorStop(1, '#f2f6fb');
        if (boss) { ctx.shadowColor = '#ff6b57'; ctx.shadowBlur = 10; }
        ctx.fillStyle = bl;
        ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(-3, -wl + 10); ctx.lineTo(0, -wl); ctx.lineTo(3, -wl + 10); ctx.lineTo(4, 0); ctx.closePath(); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#d9b45b'; ctx.fillRect(-10, 0, 20, 4);
        ctx.fillStyle = '#4a3220'; ctx.fillRect(-2.5, 4, 5, 12);
      }
      ctx.restore();
    }
    if (m.shield > 0) { ctx.strokeStyle = 'rgba(125,215,255,0.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, m.r + 9, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
    const w = Math.max(62, m.r * 2.3);
    ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(m.x - w / 2, m.y - m.r * 1.24 - 48, w, 8);
    ctx.fillStyle = m.role === 'mage' ? '#c792ff' : '#e5483d'; ctx.fillRect(m.x - w / 2, m.y - m.r * 1.24 - 48, w * clamp(m.hp / m.maxHp, 0, 1), 8);
    ctx.fillStyle = '#fff'; ctx.font = '700 12px sans-serif'; ctx.textAlign = 'center';
    ctx.shadowColor = '#000'; ctx.shadowBlur = 4;
    ctx.fillText(m.name + ' Lv' + (m.monsterLevel || '?') + (m.buffT > 0 ? ' 增益x' + m.buffStacks : ''), m.x, m.y - m.r * 1.24 - 54);
    const rl2 = resistLabel();
    if (rl2) { ctx.fillStyle = '#ffb84d'; ctx.font = '700 11px sans-serif'; ctx.fillText(rl2, m.x, m.y + m.r * 1.24 + 30); }
    if (m.role === 'mage') { ctx.fillStyle = '#e3b3ff'; ctx.font = '700 12px sans-serif'; ctx.fillText('優先擊殺', m.x, m.y + m.r * 1.24 + (rl2 ? 46 : 30)); }
    ctx.shadowBlur = 0;
  }
  function drawEdgeArrows() {
    if (!inMap) return;
    monsters.filter((m) => m.role === 'boss' || m.role === 'elite').forEach((m) => {
      const sx = m.x - camera.x, sy = m.y - camera.y;
      if (sx > 30 && sx < W - 30 && sy > 30 && sy < H - 30) return; // 畫面內不畫箭頭
      const cx = clamp(sx, 42, W - 42), cy = clamp(sy, 64, H - 64);
      const ang = Math.atan2(sy - H / 2, sx - W / 2);
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
      ctx.fillStyle = m.role === 'boss' ? '#ff5a3d' : '#ffb84d'; ctx.shadowColor = '#000'; ctx.shadowBlur = 5;
      ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-8, -10); ctx.lineTo(-8, 10); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ffe2a0'; ctx.font = '700 11px sans-serif'; ctx.textAlign = 'center';
      ctx.shadowColor = '#000'; ctx.shadowBlur = 4;
      ctx.fillText((m.role === 'boss' ? '王' : '精英') + ' ' + Math.round(dist(player, m) / 10) + 'm', cx, cy + 24);
      ctx.shadowBlur = 0;
    });
  }
  function draw() {
    drawBackground();
    ctx.save(); ctx.translate(-camera.x, -camera.y);
    drops.forEach((drop) => {
      const pulse = 0.72 + Math.sin(performance.now() / 160 + drop.x) * 0.22;
      const fullBeamH = drop.item.rarity === 'gold' ? 235 : drop.item.rarity === 'orange' ? 210 : drop.item.rarity === 'purple' ? 175 : drop.item.rarity === 'green' ? 145 : 118;
      const showBeam = S.beamFilterColors[drop.item.rarity] !== false; // 勾選只控制光柱顯示，不影響拾取/分解
      const beamH = showBeam ? fullBeamH : 34;
      ctx.save();
      if (!showBeam) ctx.globalAlpha = 0.25;
      const beam = ctx.createLinearGradient(0, drop.y - beamH, 0, drop.y);
      beam.addColorStop(0, 'rgba(255,255,255,0)');
      beam.addColorStop(0.55, drop.item.color);
      beam.addColorStop(1, drop.item.color);
      ctx.globalAlpha = pulse; ctx.fillStyle = beam;
      ctx.shadowColor = drop.item.color; ctx.shadowBlur = 18;
      ctx.fillRect(drop.x - 4, drop.y - beamH, 8, beamH);
      ctx.globalAlpha = pulse * 0.35;
      ctx.fillRect(drop.x - 13, drop.y - beamH * 0.82, 26, beamH * 0.82);
      ctx.globalAlpha = pulse; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.ellipse(drop.x, drop.y, 30, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      // 地面裝備菱形圖示
      ctx.save(); ctx.translate(drop.x, drop.y - 12);
      ctx.fillStyle = drop.item.color; ctx.shadowColor = drop.item.color; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(9, 0); ctx.lineTo(0, 11); ctx.lineTo(-9, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(4.5, 0); ctx.lineTo(0, 6); ctx.lineTo(-4.5, 0); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = drop.item.color; ctx.font = '700 12px sans-serif'; ctx.textAlign = 'center';
      ctx.shadowColor = '#000'; ctx.shadowBlur = 4;
      ctx.fillText(drop.item.rarityName + ' ' + drop.item.name, drop.x, drop.y - beamH - 8);
      ctx.shadowBlur = 0;
    });
    monsters.slice().sort((a, b) => a.y - b.y).forEach(drawMonster);
    if (S.created) drawKnight();
    projectiles.forEach((p) => { ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); });
    effects.forEach((e) => {
      const a = 1 - e.t / 0.55; ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = e.color; ctx.lineWidth = 4;
      if (e.type === 'beam') { // 連鎖閃電鋸齒電弧
        ctx.strokeStyle = '#cfeeff'; ctx.shadowColor = '#54c8ff'; ctx.shadowBlur = 16; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(e.x, e.y - 40);
        const seg = 7;
        for (let i = 1; i < seg; i++) { const t = i / seg;
          ctx.lineTo(e.x + (e.x2 - e.x) * t + (Math.random() - 0.5) * 34, e.y - 40 + (e.y2 - 40 - (e.y - 40)) * t + (Math.random() - 0.5) * 30); }
        ctx.lineTo(e.x2, e.y2 - 40); ctx.stroke(); ctx.shadowBlur = 0;
      }
      else if (e.type === 'slash') { ctx.beginPath(); ctx.arc(e.x, e.y, e.r, e.face > 0 ? -1 : 2.1, e.face > 0 ? 1 : 4.2); ctx.stroke(); }
      else { ctx.beginPath(); ctx.arc(e.x, e.y, e.r + e.t * 130, 0, Math.PI * 2); ctx.stroke(); }
      ctx.restore();
    });
    floaters.forEach((f) => { ctx.globalAlpha = 1 - f.t; ctx.fillStyle = f.color; ctx.font = '800 15px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(f.text, f.x, f.y); ctx.globalAlpha = 1; });
    ctx.restore(); drawEdgeArrows();
    if (!S.created) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ffe2a0'; ctx.font = '800 34px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('暮色深淵', W / 2, 240);
      ctx.font = '17px sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText('演化反制・七色裝備・寶石連結', W / 2, 274);
    }
  }
  function drawMinimapAndEliteBar() {
    const mm = $('minimap');
    if (mm && mm.getContext) {
      const c = mm.getContext('2d'); const mw = mm.width, mh = mm.height;
      c.fillStyle = 'rgba(10,12,18,0.92)'; c.fillRect(0, 0, mw, mh);
      c.strokeStyle = 'rgba(217,180,91,0.5)'; c.strokeRect(4, 4, mw - 8, mh - 8);
      c.fillStyle = '#8a7a5c'; c.font = '700 10px sans-serif'; c.textAlign = 'left';
      c.fillText(inMap ? mapData().name + '・' + wave + '/' + totalWaves() + '波' : '村莊', 8, 16);
      const px = (x) => 8 + x / worldW() * (mw - 16), py = (y) => 20 + y / worldH() * (mh - 28);
      if (inMap) { c.strokeStyle = 'rgba(255,255,255,0.55)'; c.strokeRect(px(camera.x), py(camera.y), W / WORLD_W * (mw - 16), H / WORLD_H * (mh - 28)); }
      drops.forEach((d) => { c.fillStyle = d.item.color; c.fillRect(px(d.x) - 2, py(d.y) - 2, 4, 4); });
      monsters.forEach((m) => { c.fillStyle = m.role === 'boss' ? '#ff5a3d' : m.role === 'elite' ? '#ffb84d' : m.role === 'mage' ? '#c792ff' : '#e5483d';
        c.beginPath(); c.arc(px(m.x), py(m.y), m.role === 'boss' ? 6 : m.role === 'elite' ? 5 : m.role === 'mage' ? 4 : 3.5, 0, Math.PI * 2); c.fill();
        if (m.role === 'boss' || m.role === 'elite') { c.strokeStyle = '#fff'; c.lineWidth = 1.4; c.stroke(); } });
      if (S.created) { c.fillStyle = '#fff'; c.beginPath(); c.arc(px(player.x), py(player.y), 5, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#f4c95d'; c.lineWidth = 2; c.stroke(); }
    }
    const bar = $('eliteBar');
    if (bar) {
      const target = monsters.filter((m) => m.role === 'boss' || m.role === 'elite')
        .sort((a, b) => (b.role === 'boss') - (a.role === 'boss') || b.maxHp - a.maxHp)[0];
      if (inMap && target) {
        bar.classList.remove('hidden');
        $('eliteName').textContent = (target.role === 'boss' ? '☠ ' : '精英・') + target.name + ' Lv' + target.monsterLevel;
        const pct = clamp(target.hp / target.maxHp * 100, 0, 100);
        $('eliteFill').style.width = pct + '%'; $('elitePct').textContent = Math.round(pct) + '%';
      } else bar.classList.add('hidden');
    }
  }
  function loop(now) {
    const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
    if (S.created) update(dt);
    updateCamera(dt);
    draw(); drawMinimapAndEliteBar();
    requestAnimationFrame(loop);
  }

  function isPortrait() { return window.matchMedia('(orientation: portrait)').matches; }
  function syncViewport() {
    const vv = window.visualViewport;
    const w = Math.round(vv ? vv.width : window.innerWidth);
    const h = Math.round(vv ? vv.height : window.innerHeight);
    document.documentElement.style.setProperty('--appW', w + 'px');
    document.documentElement.style.setProperty('--appH', h + 'px');
    fitCanvas();
  }
  function fitCanvas() {
    const wrap = $('stageWrap');
    const aw = wrap.clientWidth, ah = wrap.clientHeight;
    if (!aw || !ah) return;
    // 依舞台實際比例調整視口寬（高固定540）：填滿全螢幕、無黑邊、不拉伸、不裁切UI
    W = clamp(Math.round(H * aw / ah), 800, 1320);
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;
    canvas.style.width = aw + 'px';
    canvas.style.height = ah + 'px';
  }
  window.addEventListener('resize', syncViewport);
  window.addEventListener('orientationchange', () => setTimeout(syncViewport, 60));
  if (window.visualViewport) { window.visualViewport.addEventListener('resize', syncViewport); window.visualViewport.addEventListener('scroll', syncViewport); }
  function canvasPoint(evt) {
    const rect = canvas.getBoundingClientRect();
    if (isPortrait()) {
      // #app 旋轉90度：螢幕座標換算回 canvas 本地座標
      return {
        x: (evt.clientY - rect.top) / rect.height * W,
        y: (1 - (evt.clientX - rect.left) / rect.width) * H
      };
    }
    return { x: (evt.clientX - rect.left) / rect.width * W, y: (evt.clientY - rect.top) / rect.height * H };
  }
  canvas.addEventListener('pointerdown', (evt) => {
    if (panelOpen()) setPanel(false);
    if (!S.created) return;
    const p = canvasPoint(evt);
    if (!inMap && Math.hypot(p.x - 735, p.y - 320) < 95) { showTeleport(); return; }
    if (!inMap && Math.hypot(p.x - 500, p.y - 330) < 90) { showBlacksmith(); return; }
    moveTarget = { x: clamp(p.x + camera.x, 36, worldW() - 36), y: clamp(p.y + camera.y, inMap ? 70 : 92, worldH() - 42) };
  });
  window.addEventListener('keydown', (e) => {
    keys[e.key.toLowerCase()] = true;
    if (e.code === 'Space') { e.preventDefault(); basicAttack(); }
    if (e.key.toLowerCase() === 'q') castSkill();
    if (e.key.toLowerCase() === 'e') drinkPotion('hp', true);
  });
  window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

  const joyEl = $('joystick'), stick = $('stick');
  function setStick(dx, dy) { const base = (joyEl.clientWidth - stick.clientWidth) / 2; const range = joyEl.clientWidth * 0.28; stick.style.left = (base + dx * range) + 'px'; stick.style.top = (base + dy * range) + 'px'; }
  joyEl.addEventListener('pointerdown', (e) => { joy.active = true; joyEl.setPointerCapture(e.pointerId); moveJoy(e); });
  joyEl.addEventListener('pointermove', (e) => { if (joy.active) moveJoy(e); });
  ['pointerup', 'pointercancel'].forEach((type) => joyEl.addEventListener(type, () => { joy = { x: 0, y: 0, active: false }; setStick(0, 0); }));
  function moveJoy(e) {
    const rect = joyEl.getBoundingClientRect();
    let sx = (e.clientX - rect.left - rect.width / 2) / (rect.width / 2);
    let sy = (e.clientY - rect.top - rect.height / 2) / (rect.height / 2);
    // 直版強制橫版旋轉90度：螢幕方向換算回遊戲方向
    let dx = isPortrait() ? sy : sx;
    let dy = isPortrait() ? -sx : sy;
    const len = Math.hypot(dx, dy); if (len > 1) { dx /= len; dy /= len; }
    joy.x = dx; joy.y = dy; setStick(dx, dy); moveTarget = null;
  }

  $('attackBtn').addEventListener('click', basicAttack);
  $('skillBtn').addEventListener('click', castSkill);
  $('potionBtn').addEventListener('click', () => drinkPotion('hp', true));
  $('weaponBtn').addEventListener('click', switchWeaponStance);
  $('oneClickEquipBtn').addEventListener('click', oneClickEquip);
  document.querySelectorAll('[data-one-click-mode]').forEach((btn) => btn.addEventListener('click', () => {
    S.oneClickMode = btn.dataset.oneClickMode === 'set' ? 'set' : 'power';
    save(false); refreshOneClickModeUI();
    toast('一鍵換裝模式：' + oneClickModeLabel(S.oneClickMode) + '（先偵測最高階級）');
  }));
  $('autoBtn').addEventListener('click', () => { auto = !auto; toast('自動戰鬥' + (auto ? '開啟，會優先切怪物法師' : '關閉')); refreshUI(); });
  // 全螢幕：Android Chrome 工具列不會自己消失，必須由使用者手勢呼叫 Fullscreen API。
  // 直版開啟時請求全螢幕後再鎖橫版；鎖定失敗（瀏覽器不支援）提示手動轉橫或加到主畫面。
  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) { await document.exitFullscreen(); return; }
      const el = document.documentElement;
      if (el.requestFullscreen) { try { await el.requestFullscreen({ navigationUI: 'hide' }); } catch (e) { await el.requestFullscreen(); } }
      else { toast('此瀏覽器不支援全螢幕，請用 Chrome 選單「加到主畫面」後開啟'); return; }
      if (screen.orientation && screen.orientation.lock) {
        try { await screen.orientation.lock('landscape'); }
        catch (e) { toast('已全螢幕，請手動把手機轉橫'); }
      }
      setTimeout(syncViewport, 120); setTimeout(syncViewport, 450);
    } catch (e) { toast('全螢幕失敗，請手動轉橫，或用 Chrome 選單「加到主畫面」'); }
  }
  function refreshFullscreenBtn() {
    const b = $('fullscreenBtn'); if (b) b.textContent = document.fullscreenElement ? '⛶ 退出全螢幕' : '⛶ 全螢幕';
  }
  if ($('fullscreenBtn')) $('fullscreenBtn').addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', () => { refreshFullscreenBtn(); setTimeout(syncViewport, 80); setTimeout(syncViewport, 400); });
  $('panelToggle').addEventListener('click', () => setPanel(!panelOpen()));
  if ($('panelClose')) $('panelClose').addEventListener('click', () => setPanel(false));
  if ($('applyLinkBtn')) $('applyLinkBtn').addEventListener('click', () => {
    save(false); refreshUI(); toast('連結已套用：裂地斬＋' + S.supports.map((id) => D.supports[id].name).join('＋'));
    log('套用連結：預估傷害約 ' + Math.round(skillDamage(false)));
  });
  $('teleportBtn').addEventListener('click', showTeleport);
  $('blacksmithBtn').addEventListener('click', showBlacksmith);
  $('saveBtn').addEventListener('click', () => save(true));
  $('resetBtn').addEventListener('click', () => {
    if (!confirm('確定刪除本機測試存檔並重新創角？')) return;
    localStorage.removeItem(SAVE_KEY); S = defaultState(); monsters = []; drops = []; inMap = false; auto = false;
    buildSupportUI(); buildLootFilterUI(); refreshUI(); objective('先創角，再找傳送商人選第1-2區共8層、難度與密度；第9-100層鎖定預覽。'); showCreate();
  });
  $('buyPotionBtn').addEventListener('click', () => {
    if (S.coins < 40) { toast('金幣不足，需要 40'); return; }
    S.coins -= 40; S.hpPotions += 3; S.mpPotions += 3; toast('補給完成：紅水 +3、藍水 +3'); save(false); refreshUI();
  });
  $('hpPotionRange').addEventListener('input', (e) => { S.hpThreshold = Number(e.target.value); $('hpPotionOut').textContent = S.hpThreshold + '%'; save(false); });
  $('mpPotionRange').addEventListener('input', (e) => { S.mpThreshold = Number(e.target.value); $('mpPotionOut').textContent = S.mpThreshold + '%'; save(false); });
  $('modalClose').addEventListener('click', () => { if (!S.created) return; if (overLevelCancelAction) overLevelCancelAction(); else hideModal(); });
  $('modal').addEventListener('pointerdown', (e) => { if (e.target !== $('modal') || !S.created) return; if (overLevelCancelAction) overLevelCancelAction(); else hideModal(); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!$('gemPicker').classList.contains('hidden')) closeGemPicker();
    else if (panelOpen()) setPanel(false);
    else if (S.created && !$('modal').classList.contains('hidden')) { if (overLevelCancelAction) overLevelCancelAction(); else hideModal(); }
  });
  $('gemPickerClose').addEventListener('click', closeGemPicker);
  $('gemPicker').addEventListener('pointerdown', (e) => { if (e.target === $('gemPicker')) closeGemPicker(); });
  $('mfGem').addEventListener('change', (e) => { S.mfGem = e.target.checked; toast(S.mfGem ? '打寶石已鑲：面板掉寶 +10（邊際遞減）' : '打寶石卸下'); save(false); refreshUI(); });

  setPanel(false); // 戰鬥預設收起面板，不蓋畫面
  syncViewport(); setTimeout(syncViewport, 80); setTimeout(syncViewport, 350);
  buildSupportUI(); buildLootFilterUI(); resetPlayer(true); refreshUI();
  if (S.created) objective('村莊：傳送選圖｜鐵匠分解/打造/洗煉');
  else showCreate();
  log('正式版基礎載入：單人騎士、25區×4層資料（目前可玩第1-2區8層）、困難/惡夢風險層、初/中/高密度、群落五角色、1帶4。' + unlockProgressText());
  requestAnimationFrame(loop);
})();
