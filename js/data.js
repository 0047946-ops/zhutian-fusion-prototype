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
  // 普通五層（Zhang 定）：1-5 / 5-10 / 10-15 / 15-20 / 第五層直接守關王。
  // 通關解鎖下一層、已解鎖可重刷；第五層打贏顯示解鎖困難（原型困難地圖尚未開放）。
  normalFloors: [
    { floor: 1, name: '灰燼地牢・一層', minLevel: 1, maxLevel: 5, element: 'fire', elementName: '火焰', elementColor: '#ff7a2f', material: '火焰材料', note: '教學群落：前排、遠程、怪物法師、精英、小王' },
    { floor: 2, name: '寒霜地牢・二層', minLevel: 5, maxLevel: 10, element: 'ice', elementName: '寒冰', elementColor: '#8fe8ff', material: '寒冰材料', note: '寒冰怪攻擊帶緩速，同屬性技能被抗' },
    { floor: 3, name: '雷鳴地牢・三層', minLevel: 10, maxLevel: 15, element: 'lightning', elementName: '雷電', elementColor: '#ffe36e', material: '雷電材料', note: '雷電怪攻擊干擾出手節奏' },
    { floor: 4, name: '劇毒地牢・四層', minLevel: 15, maxLevel: 20, element: 'poison', elementName: '劇毒', elementColor: '#62e66f', material: '劇毒材料', note: '劇毒怪攻擊疊持續傷害' },
    { floor: 5, name: '暗影王座・五層', minLevel: 20, maxLevel: 20, element: 'dark', elementName: '暗影', elementColor: '#c792ff', material: '暗影材料', note: '直接守關王＋群落；打贏解鎖困難，史詩約5%、傳奇0%' }
  ],
  difficulties: [
    { id: 'normal', name: '普通', level: '1～20', map: '五層：1-5／5-10／10-15／15-20／守關王', unlocked: true, note: '傳送陣選層，通關解鎖下一層' },
    { id: 'hard', name: '困難', level: '20～40', map: '未開放', unlocked: false, note: '通關普通第五層後解鎖（原型地圖未開放）' },
    { id: 'nightmare', name: '惡夢', level: '40～60', map: '未開放', unlocked: false, note: '通關困難後解鎖' },
    { id: 'hell', name: '地獄', level: '60～80', map: '未開放', unlocked: false, note: '通關惡夢後解鎖' },
    { id: 'chaos', name: '混亂', level: '80～100', map: '未開放', unlocked: false, note: '通關地獄後解鎖' }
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
  mfGemPanel: 10 // 打寶石面板MF +10（由+25下修），實際倍率走邊際遞減公式
};
