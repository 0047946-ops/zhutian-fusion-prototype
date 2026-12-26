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
  // 正式版基礎地圖（2026-12-26 Zhang 拍板）：25區×每區4層＝100層。
  // 第1區怪物1-4級，依序至第25區97-100級；每層全部同等級怪，不混等級。
  // 每5區一章、章節決定底材T1-T5。現有01-08場景映射第1-2區共8層驗證；
  // 第3-25區只有資料與鎖定預覽，美術未完成，不假裝100層已開放。
  chapters: [
    { id: 1, name: '第一章・暮光修道院', tier: 1, regionRange: [1, 5], levelRange: [1, 20] },
    { id: 2, name: '第二章・荊棘與祭壇', tier: 2, regionRange: [6, 10], levelRange: [21, 40] },
    { id: 3, name: '第三章・霜火熔爐', tier: 3, regionRange: [11, 15], levelRange: [41, 60] },
    { id: 4, name: '第四章・流沙星界', tier: 4, regionRange: [16, 20], levelRange: [61, 80] },
    { id: 5, name: '第五章・煉獄深淵', tier: 5, regionRange: [21, 25], levelRange: [81, 100] }
  ],
  regions: [
    { id: 1, name: '暮光修道院', element: 'fire', elementName: '火焰', elementColor: '#ff7a2f', material: '火焰材料', bossName: '區域王・處刑者戈爾', sceneNames: ['暮光林間空地', '荒廢修道院花園', '潮濕地窖迴廊', '幽暗墓穴深處'], note: '第一章前段驗證：沿用現有01-04場景' },
    { id: 2, name: '荊棘大教堂', element: 'poison', elementName: '劇毒', elementColor: '#62e66f', material: '劇毒材料', bossName: '區域王・墮落主教馬拉基', sceneNames: ['迷霧荊棘森林', '蜘蛛女王巢穴', '古代祭壇遺跡', '鮮血大教堂'], note: '第一章前段驗證：沿用現有05-08場景；35級副職業門檻未實作' },
    { id: 3, name: '灰燼村外圍', element: 'fire', elementName: '火焰', elementColor: '#ff7a2f', material: '火焰材料', bossName: '區域王・灰燼督軍' },
    { id: 4, name: '寒霧墓園', element: 'ice', elementName: '寒冰', elementColor: '#8fe8ff', material: '寒冰材料', bossName: '區域王・寒霧守墓者' },
    { id: 5, name: '修道院鐘塔', element: 'dark', elementName: '暗影', elementColor: '#c792ff', material: '暗影材料', bossName: '章節王・暮鐘主教' },
    { id: 6, name: '腐毒沼澤', element: 'poison', elementName: '劇毒', elementColor: '#62e66f', material: '劇毒材料', bossName: '區域王・沼澤母體' },
    { id: 7, name: '雷鳴遺跡', element: 'lightning', elementName: '雷電', elementColor: '#ffe36e', material: '雷電材料', bossName: '區域王・雷紋巨像' },
    { id: 8, name: '血色修道院', element: 'dark', elementName: '暗影', elementColor: '#c792ff', material: '暗影材料', bossName: '區域王・血色院長' },
    { id: 9, name: '荊棘王庭', element: 'poison', elementName: '劇毒', elementColor: '#62e66f', material: '劇毒材料', bossName: '區域王・荊棘女王' },
    { id: 10, name: '祭壇深井', element: 'lightning', elementName: '雷電', elementColor: '#ffe36e', material: '雷電材料', bossName: '章節王・深井祭司' },
    { id: 11, name: '凛冬雪原', element: 'ice', elementName: '寒冰', elementColor: '#8fe8ff', material: '寒冰材料', bossName: '區域王・雪原獵手' },
    { id: 12, name: '冰脈晶礦', element: 'ice', elementName: '寒冰', elementColor: '#8fe8ff', material: '寒冰材料', bossName: '區域王・晶礦守衛' },
    { id: 13, name: '失落熔爐', element: 'fire', elementName: '火焰', elementColor: '#ff7a2f', material: '火焰材料', bossName: '區域王・熔爐巨人' },
    { id: 14, name: '霜火神殿', element: 'fire', elementName: '火焰', elementColor: '#ff7a2f', material: '火焰材料', bossName: '區域王・霜火領主' },
    { id: 15, name: '雙子王座', element: 'dark', elementName: '暗影', elementColor: '#c792ff', material: '暗影材料', bossName: '章節王・霜火雙子' },
    { id: 16, name: '灼熱流沙', element: 'fire', elementName: '火焰', elementColor: '#ff7a2f', material: '火焰材料', bossName: '區域王・流沙蛇王' },
    { id: 17, name: '黃金金字塔', element: 'lightning', elementName: '雷電', elementColor: '#ffe36e', material: '雷電材料', bossName: '區域王・金字塔法老' },
    { id: 18, name: '奧術高塔', element: 'lightning', elementName: '雷電', elementColor: '#ffe36e', material: '雷電材料', bossName: '區域王・奧術塔主' },
    { id: 19, name: '虛空迴廊', element: 'dark', elementName: '暗影', elementColor: '#c792ff', material: '暗影材料', bossName: '區域王・星界編織者' },
    { id: 20, name: '星界王庭', element: 'dark', elementName: '暗影', elementColor: '#c792ff', material: '暗影材料', bossName: '章節王・星界君王' },
    { id: 21, name: '焦土邊境', element: 'fire', elementName: '火焰', elementColor: '#ff7a2f', material: '火焰材料', bossName: '區域王・焦土軍閥' },
    { id: 22, name: '絕望裂谷', element: 'dark', elementName: '暗影', elementColor: '#c792ff', material: '暗影材料', bossName: '區域王・裂谷魔將' },
    { id: 23, name: '煉獄熔心', element: 'fire', elementName: '火焰', elementColor: '#ff7a2f', material: '火焰材料', bossName: '區域王・熔心巨獸' },
    { id: 24, name: '終焉前哨', element: 'dark', elementName: '暗影', elementColor: '#c792ff', material: '暗影材料', bossName: '區域王・終焉守望者' },
    { id: 25, name: '混沌深淵', element: 'dark', elementName: '暗影', elementColor: '#c792ff', material: '暗影材料', bossName: '終局王・深淵魔王萊卡尚' }
  ],
  openStageMax: 8, // 目前可玩：第1-2區共8層；第9-100層鎖定預覽
  openMapMax: 8, // 舊程式相容別名，數值同 openStageMax
  // 五難度：不膨脹怪物等級；nextTierMix 為混入下一T階比例，maxColor 為最高可直接掉顏色。
  // 普通最高紫、橘0%；困難以上才掉橘；金永遠不直接掉，只能融合。
  difficulties: [
    { id: 'normal', name: '普通', hpMult: 1.0, dmgMult: 1.0, resistPenalty: 0, eliteAffixes: [0, 1], nextTierMix: 0, maxColor: 'purple', maxColorName: '紫色・史詩', note: '純本章T階；最高紫，橘0%，金不直掉' },
    { id: 'hard', name: '困難', hpMult: 1.6, dmgMult: 1.4, resistPenalty: -0.15, eliteAffixes: [1, 2], nextTierMix: 0.30, maxColor: 'orange', maxColorName: '橘色・傳說', note: '混30%下一T階；橘極低，金不直掉' },
    { id: 'nightmare', name: '惡夢', hpMult: 2.5, dmgMult: 1.9, resistPenalty: -0.30, eliteAffixes: [2, 2], nextTierMix: 0.50, maxColor: 'orange', maxColorName: '橘色・傳說', note: '混50%下一T階；紫常見、橘提高，金不直掉' },
    { id: 'hell', name: '地獄', hpMult: 3.8, dmgMult: 2.5, resistPenalty: -0.45, eliteAffixes: [2, 3], nextTierMix: 0.70, maxColor: 'orange', maxColorName: '橘色・傳說', note: '混70%下一T階；原型未開放，金不直掉' },
    { id: 'chaos', name: '混亂', hpMult: 5.5, dmgMult: 3.2, resistPenalty: -0.60, eliteAffixes: [3, 4], nextTierMix: 0.90, maxColor: 'orange', maxColorName: '橘色・傳說', note: '混90%下一T階；原型未開放，金不直掉' }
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

// 由25區資料生成100層；maps 保留舊名稱供既有程式相容，但 id 現在是「層」而非舊20圖。
(function buildStages() {
  const D = window.FUSION_DATA;
  const roman = ['I', 'II', 'III', 'IV'];
  D.stages = [];
  D.regions.forEach((region) => {
    const chapter = D.chapters[Math.floor((region.id - 1) / 5)];
    region.chapterId = chapter.id;
    region.chapterName = chapter.name;
    region.tier = chapter.tier;
    region.levelRange = [(region.id - 1) * 4 + 1, region.id * 4];
    region.open = region.id <= 2;
    for (let layer = 1; layer <= 4; layer++) {
      const id = (region.id - 1) * 4 + layer;
      const sceneName = region.sceneNames ? region.sceneNames[layer - 1] : region.name;
      D.stages.push({
        id, stageId: id, regionId: region.id, regionName: region.name,
        layer, layerName: roman[layer - 1], chapterId: chapter.id, chapterName: chapter.name,
        name: sceneName + ' ' + roman[layer - 1],
        monsterLevel: id, minLevel: id, maxLevel: id, tier: chapter.tier,
        element: region.element, elementName: region.elementName, elementColor: region.elementColor,
        material: region.material, bossName: layer === 4 ? region.bossName : undefined,
        sceneId: id <= D.openStageMax ? id : null,
        open: id <= D.openStageMax,
        note: id <= D.openStageMax
          ? (region.note || '第一章前段驗證場景')
          : '鎖定預覽：資料已建立，場景美術與怪物尚未完成'
      });
    }
  });
  D.maps = D.stages;
})();
