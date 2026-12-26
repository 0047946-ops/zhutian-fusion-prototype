window.FUSION_DATA = {
  knightStats: { str: 13, vit: 12, dex: 9, spi: 8, int: 8, cha: 10 },
  statNames: { str: '力量', vit: '體質', dex: '敏捷', spi: '精神', int: '智力', cha: '魅力' },
  supports: {
    none: { name: '（空）', desc: '未鑲輔助', color: '#d8c99e' },
    chain: { name: '連鎖輔助', desc: '劍氣跳躍至附近敵人', color: '#7dd7ff' },
    lifesteal: { name: '吸血輔助', desc: '技能傷害回復生命', color: '#ff6b7a' },
    crit: { name: '暴擊輔助', desc: '暴擊率與暴擊傷害提升', color: '#ffe36e' },
    split: { name: '分裂輔助', desc: '裂地斬分裂出額外劍氣', color: '#b7ff7d' },
    fire: { name: '火焰輔助', desc: '燃燒持續傷害，武器轉火紅', color: '#ff7a2f', element: 'fire' },
    poison: { name: '劇毒輔助', desc: '疊毒持續傷害，武器轉毒綠', color: '#62e66f', element: 'poison' },
    ice: { name: '寒冰輔助', desc: '緩速敵人，武器轉冰藍', color: '#8fe8ff', element: 'ice' }
  },
  // 練功地圖矩陣（2026-12-26 Zhang 拍板混合模式）：20張核心地圖每5級一張1-100級，
  // 每4圖區域王、每4圖一底材階級T1-T5；取代舊普通五層（舊第五層守關王併入04圖區域王）。
  // 原型開放01-08（2026-12-26 Zhang 糾正：通關04後05要真的能進，越級提示後自己決定），09-20鎖定預覽。
  maps: [
    { id: 1, name: '暮光林間空地', minLevel: 1, maxLevel: 5, tier: 1, element: 'fire', elementName: '火焰', elementColor: '#ff7a2f', material: '火焰材料', note: '新手教學區：前排、遠程、怪物法師、精英、小王' },
    { id: 2, name: '荒廢修道院花園', minLevel: 6, maxLevel: 10, tier: 1, element: 'ice', elementName: '寒冰', elementColor: '#8fe8ff', material: '寒冰材料', note: '骷髏與殭屍群，寒冰怪攻擊帶緩速' },
    { id: 3, name: '潮濕地窖迴廊', minLevel: 11, maxLevel: 15, tier: 1, element: 'poison', elementName: '劇毒', elementColor: '#62e66f', material: '劇毒材料', note: '毒蜘蛛與蝙蝠，劇毒怪攻擊疊持續傷害' },
    { id: 4, name: '幽暗墓穴深處', minLevel: 16, maxLevel: 20, tier: 1, element: 'dark', elementName: '暗影', elementColor: '#c792ff', material: '暗影材料', bossName: '區域王・處刑者戈爾', note: '區域王處刑者戈爾；打贏解鎖困難風險層，普通最高史詩約5%、傳奇0%' },
    { id: 5, name: '迷霧荊棘森林', minLevel: 21, maxLevel: 25, tier: 2, element: 'poison', elementName: '劇毒', elementColor: '#62e66f', material: '劇毒材料', note: '腐化樹精與荊棘弓手，適合測試分裂與擴散輔助' },
    { id: 6, name: '蜘蛛女王巢穴', minLevel: 26, maxLevel: 30, tier: 2, element: 'poison', elementName: '劇毒', elementColor: '#62e66f', material: '劇毒材料', note: '高密度蟲群與毒液噴吐者，刷經驗與技能熟練度' },
    { id: 7, name: '古代祭壇遺跡', minLevel: 31, maxLevel: 35, tier: 2, element: 'lightning', elementName: '雷電', elementColor: '#ffe36e', material: '雷電材料', note: '祭壇守衛與符文祭司，怪物自帶基礎光環；35級副職業門檻（原型未實作）' },
    { id: 8, name: '鮮血大教堂', minLevel: 36, maxLevel: 40, tier: 2, element: 'dark', elementName: '暗影', elementColor: '#c792ff', material: '暗影材料', bossName: '區域王・墮落主教馬拉基', note: '區域王墮落主教馬拉基；打贏解鎖惡夢風險層' },
    { id: 9, name: '凛冬雪原哨站', minLevel: 41, maxLevel: 45, tier: 3 },
    { id: 10, name: '冰脈晶礦洞窟', minLevel: 46, maxLevel: 50, tier: 3 },
    { id: 11, name: '失落矮人熔爐', minLevel: 51, maxLevel: 55, tier: 3 },
    { id: 12, name: '霜火雙子神殿', minLevel: 56, maxLevel: 60, tier: 3, bossName: '區域王・霜火領主' },
    { id: 13, name: '灼熱流沙荒漠', minLevel: 61, maxLevel: 65, tier: 4 },
    { id: 14, name: '蛇王黃金金字塔', minLevel: 66, maxLevel: 70, tier: 4 },
    { id: 15, name: '奧術懸浮高塔', minLevel: 71, maxLevel: 75, tier: 4 },
    { id: 16, name: '虛空星界迴廊', minLevel: 76, maxLevel: 80, tier: 4, bossName: '區域王・星界編織者' },
    { id: 17, name: '焦土煉獄邊境', minLevel: 81, maxLevel: 85, tier: 5 },
    { id: 18, name: '絕望深淵裂谷', minLevel: 86, maxLevel: 90, tier: 5 },
    { id: 19, name: '終焉王座前哨', minLevel: 91, maxLevel: 95, tier: 5 },
    { id: 20, name: '混沌深淵核心', minLevel: 96, maxLevel: 100, tier: 5, bossName: '終局王・深淵魔王萊卡尚' }
  ],
  openMapMax: 8, // 原型開放地圖上限；09-20鎖定預覽
  // 五難度倍率（防數值膨脹）：血/傷倍率、玩家全抗懲罰、精英詞綴條數。
  // 混合推進：20級區域王解鎖困難、40惡夢、60地獄、80混亂；原型開放普通/困難/惡夢。
  difficulties: [
    { id: 'normal', name: '普通', hpMult: 1.0, dmgMult: 1.0, resistPenalty: 0, eliteAffixes: [0, 1], note: '最高史詩紫，傳奇0%' },
    { id: 'hard', name: '困難', hpMult: 1.6, dmgMult: 1.4, resistPenalty: -0.15, eliteAffixes: [1, 2], note: '血x1.6 傷x1.4 全抗-15% 精英詞綴1-2條；傳奇橘極低' },
    { id: 'nightmare', name: '惡夢', hpMult: 2.5, dmgMult: 1.9, resistPenalty: -0.30, eliteAffixes: [2, 2], note: '血x2.5 傷x1.9 全抗-30% 精英詞綴2條；紫常見、橘高於困難低於地獄' },
    { id: 'hell', name: '地獄', hpMult: 3.8, dmgMult: 2.5, resistPenalty: -0.45, eliteAffixes: [2, 3], note: '60級區域王解鎖（原型未開放）' },
    { id: 'chaos', name: '混亂', hpMult: 5.5, dmgMult: 3.2, resistPenalty: -0.60, eliteAffixes: [3, 4], note: '80級區域王解鎖（原型未開放）' }
  ],
  // 每圖初/中/高密度：名義經驗掉寶加成進邊際遞減池，實際低於名義、不破顏色閘門。無離線掛機。
  densities: [
    { id: 'low', name: '初級區', bonus: 0, note: '單波1-2隻白怪，低密度親手/自動戰鬥' },
    { id: 'mid', name: '中級區', bonus: 0.25, note: '單波3-4隻含1精英，經驗掉寶名義+25%' },
    { id: 'high', name: '高級區', bonus: 0.60, note: '單波5-7隻含2精英加小王，經驗掉寶名義+60%' }
  ],
  // 七色功能分流（定案）：顏色定義機制，不做純數值階梯；金神話不直接掉落。
  rarities: [
    { id: 'white', name: '白色・普通', short: '白', color: '#eeeeee', value: 6, func: '純淨鍛造胚子／鐵匠材料，不做套裝' },
    { id: 'green', name: '綠色・套裝', short: '綠', color: '#57e389', value: 55, func: '專門套裝共鳴，3/6/9/12件觸發機制' },
    { id: 'blue', name: '藍色・魔法', short: '藍', color: '#6db7ff', value: 16, func: '單項特化，詞綴上限比黃裝高20%，套裝共鳴弱於綠/黃' },
    { id: 'yellow', name: '黃色・稀有', short: '黃', color: '#ffe36e', value: 45, func: '六詞綴工藝基底，可洗煉灌注' },
    { id: 'purple', name: '紫色・史詩', short: '紫', color: '#cf8cff', value: 130, func: '技能改造詞綴，改變技能型態' },
    { id: 'orange', name: '橘色・傳說', short: '橘', color: '#ff9d3d', value: 420, func: '核心傳奇特效，困難以上掉落' },
    { id: 'gold', name: '金色・神話', short: '金', color: '#ffd700', value: 1200, func: '黃裝＋傳說＋灌注核心融合，不直接掉' }
  ],
  lootBases: ['鐵衛頭盔', '灰燼胸甲', '裂痕單手劍', '雙手巨劍', '守望盾牌', '鐵衛手套', '守望腰帶', '疾風戰靴', '沉思項鍊', '獵手戒指', '星輝耳環'],
  // 套裝全色白除外：綠專門套裝，藍黃紫橘金皆可套裝共鳴；十二部位隨機掉、會重複，共鳴門檻3/6/9/12件。
  // 戒指耳環各左右兩邊，穿戴自動放空邊、兩邊滿比較後換較弱邊。
  // 單手劍可配盾牌（坦克姿態）；雙手巨劍穿上時盾牌自動卸下回背包（輸出姿態，同套最多11件）。
  // 綠套普通圖只精英約2%、小王約8%，小怪/法師0%；橘金普通圖不掉，僅標示正式版套裝。
  setsByRarity: {
    green: '灰燼守望套', blue: '寒鋒特化套', yellow: '王匠工藝套',
    purple: '裂地改造套', orange: '灰燼傳說套', gold: '諸天神話套'
  },
  setParts: [
    { id: 'head', label: '頭盔', item: '鐵衛頭盔', items: ['鐵衛頭盔'] },
    { id: 'chest', label: '胸甲', item: '灰燼胸甲', items: ['灰燼胸甲'] },
    { id: 'weapon', label: '主手武器', item: '裂痕單手劍', items: ['裂痕單手劍', '雙手巨劍'], aliases: ['裂痕長劍'] },
    { id: 'shield', label: '盾牌', item: '守望盾牌', items: ['守望盾牌'] },
    { id: 'gloves', label: '手套', item: '鐵衛手套', items: ['鐵衛手套'] },
    { id: 'belt', label: '腰帶', item: '守望腰帶', items: ['守望腰帶'] },
    { id: 'shoes', label: '鞋子', item: '疾風戰靴', items: ['疾風戰靴'] },
    { id: 'necklace', label: '項鍊', item: '沉思項鍊', items: ['沉思項鍊'] },
    { id: 'ringLeft', label: '左戒指', item: '獵手戒指', items: ['獵手戒指'] },
    { id: 'ringRight', label: '右戒指', item: '獵手戒指', items: ['獵手戒指'] },
    { id: 'earringLeft', label: '左耳環', item: '星輝耳環', items: ['星輝耳環'] },
    { id: 'earringRight', label: '右耳環', item: '星輝耳環', items: ['星輝耳環'] }
  ],
  setFragmentCost: 6, // 小王每輪掉1碎片，6碎片自動換一件缺少綠套部位（十二部位保底）
  // 詞綴Roll區間（黃裝基準）；藍裝單項上限 = 基準上限 x1.2，滿Roll可成極品。
  affixRanges: [
    { name: '力量', min: 3, max: 8, unit: '' }, { name: '體質', min: 3, max: 8, unit: '' },
    { name: '暴擊', min: 2, max: 6, unit: '%' }, { name: '吸血', min: 1, max: 4, unit: '%' },
    { name: '掉寶', min: 2, max: 6, unit: '%' }, { name: '火抗', min: 4, max: 10, unit: '' },
    { name: '冰抗', min: 4, max: 10, unit: '' }, { name: '毒抗', min: 4, max: 10, unit: '' },
    { name: '攻速', min: 2, max: 7, unit: '%' }, { name: '護盾', min: 4, max: 12, unit: '' }
  ],
  affixes: ['力量', '體質', '暴擊', '吸血', '掉寶', '火抗', '冰抗', '毒抗', '攻速', '護盾'],
  // 負詞綴是取捨設計：低機率、小幅度、最多1條；白胚子不帶，避免新手被壓垮。
  negativeAffixChance: { white: 0, blue: 0.05, green: 0.08, yellow: 0.15, purple: 0.20, orange: 0.25, gold: 0.30 },
  blacksmith: { forgeBlueCost: 6, forgeYellowCost: 15, rerollCost: 8 }, // 單位：鍛造材料（白胚子分解取得）
  mfGemPanel: 10, // 打寶石面板MF +10（由+25下修），實際倍率走邊際遞減公式
  // 世界線演化（2026-12-26 Zhang 拍板）：每4圖一段共用腐敗分數 -100~100，六線主要改組成/詞綴池/材料/王招式，
  // 數值加成壓小（已有難度與密度倍率，防膨脹）。舊存檔預設重生線（分數-35）。
  worldlines: [
    { id: 'light', name: '光之世界線', short: '光', maxScore: -70, color: '#ffe9a8', hpMult: 0.92, dmgMult: 0.92, material: 'purify', materialName: '淨化材料', note: '怪溫和、法師增益弱，掉淨化材料', bossMove: '淨化衝擊' },
    { id: 'rebirth', name: '重生世界線', short: '重生', maxScore: -20, color: '#9fe8b4', hpMult: 1.0, dmgMult: 1.0, material: 'repair', materialName: '修復材料', note: '基準生態，掉建設/修復材料', bossMove: '重生召喚' },
    { id: 'ruins', name: '廢墟世界線', short: '廢墟', maxScore: 14, color: '#d8c99e', hpMult: 1.05, dmgMult: 1.03, material: 'relic', materialName: '遺物碎片', note: '前排變遺物守衛（高防），王帶遺物護盾，掉遺物碎片', bossMove: '遺物護盾' },
    { id: 'chaosline', name: '混沌世界線', short: '混沌', maxScore: 44, color: '#c792ff', hpMult: 1.08, dmgMult: 1.06, material: 'mutant', materialName: '變異材料', note: '變異怪多（額外適應型），掉變異材料', bossMove: '混沌變異' },
    { id: 'disaster', name: '災厄世界線', short: '災厄', maxScore: 74, color: '#ff8a5c', hpMult: 1.12, dmgMult: 1.12, material: 'corruption', materialName: '腐敗材料', note: '血傷較高、王提早狂暴，掉腐敗材料', bossMove: '災厄狂暴' },
    { id: 'rift', name: '裂隙世界線', short: '裂隙', maxScore: 100, color: '#7dd7ff', hpMult: 1.18, dmgMult: 1.15, material: 'rift', materialName: '跨界材料', note: '最強、法師增益與召喚加強，掉跨界材料', bossMove: '裂隙召喚' }
  ],
  // 適應型（諸天版反制型併入精英詞綴池）：小怪輕量版、精英完整版、王疊世界線招式；弱玩家出遲緩型。
  adaptTypes: ['厚血', '高防', '高傷', '破盾', '降攻', '抗淨化', '高命中'],
  adaptWeakType: '遲緩型'
};
