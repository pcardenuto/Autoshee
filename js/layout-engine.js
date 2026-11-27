/**
 * PRANCHA — Motor de Composição Estratégica (Swiss / Shaker Grid Engine)
 *
 * Calcula uma cena determinística (`BoardScene`) consumida identicamente pelo
 * renderizador Canvas 2D (preview + PNG/JPG) e pelo gerador PDF 1.7 nativo.
 * Nenhuma prancheta sofre corte (crop) ou distorção de proporção.
 */

import { compareNatural, FAMILY_META } from './formats.js';

export const SHEET_THEMES = {
  linen: {
    id: 'linen',
    name: 'Papel Algodão',
    bg: '#F5F2EB',
    subtleBg: '#EAE6DC',
    ink: '#1C1B19',
    muted: '#666159',
    faint: '#948E84',
    rule: '#D8D3C7',
    frameBorder: '#DDD8CC',
    accent: '#B54426',
    shadowRgba: 'rgba(24, 22, 18, 0.06)',
  },
  white: {
    id: 'white',
    name: 'Alva Pura',
    bg: '#FFFFFF',
    subtleBg: '#F5F5F3',
    ink: '#161615',
    muted: '#63625D',
    faint: '#94938D',
    rule: '#E3E2DD',
    frameBorder: '#E5E4DF',
    accent: '#B54426',
    shadowRgba: 'rgba(18, 18, 16, 0.06)',
  },
  stone: {
    id: 'stone',
    name: 'Pedra Neutra',
    bg: '#E3E0D9',
    subtleBg: '#D8D4CC',
    ink: '#181715',
    muted: '#57534D',
    faint: '#7E7A72',
    rule: '#C7C3B9',
    frameBorder: '#CBC7BD',
    accent: '#A63D21',
    shadowRgba: 'rgba(20, 19, 16, 0.08)',
  },
  charcoal: {
    id: 'charcoal',
    name: 'Carvão Noturno',
    bg: '#151514',
    subtleBg: '#1F1F1D',
    ink: '#F2EFE9',
    muted: '#9D9990',
    faint: '#6E6B64',
    rule: '#2E2D2A',
    frameBorder: '#2C2B28',
    accent: '#D96543',
    shadowRgba: 'rgba(0, 0, 0, 0.32)',
  },
};

export const LAYOUT_PRESETS = {
  iphone: {
    id: 'iphone',
    name: 'iPhone · Vertical',
    shortDesc: 'Largura calibrada para leitura fluida e pinça no iPhone',
    boardWidth: 1600,
    marginX: 84,
    marginTop: 84,
    marginBottom: 92,
    targetRatios: { spacious: 1.08, balanced: 1.58, compact: 2.22 },
    maxCarouselPerRow: { spacious: 2, balanced: 3, compact: 4 },
    maxRowHeight: 1560,
    baseFontScale: 1.0,
  },
  web: {
    id: 'web',
    name: 'Web · Bento Panorama',
    shortDesc: 'Grid editorial alinhado nas margens para telas horizontais',
    boardWidth: 2880,
    marginX: 112,
    marginTop: 104,
    marginBottom: 112,
    targetRatios: { spacious: 2.35, balanced: 3.18, compact: 4.35 },
    maxCarouselPerRow: { spacious: 4, balanced: 5, compact: 6 },
    maxRowHeight: 1320,
    baseFontScale: 1.18,
  },
  hybrid: {
    id: 'hybrid',
    name: 'Setores · Por Formato',
    shortDesc: 'Agrupa automaticamente Stories, Feeds e Banners em faixas',
    boardWidth: 2240,
    marginX: 96,
    marginTop: 96,
    marginBottom: 104,
    targetRatios: { spacious: 1.75, balanced: 2.45, compact: 3.35 },
    maxCarouselPerRow: { spacious: 3, balanced: 4, compact: 5 },
    maxRowHeight: 1380,
    baseFontScale: 1.08,
  },
  strip: {
    id: 'strip',
    name: 'Tira 1:1 · Foco Total',
    shortDesc: 'Uma peça por linha (carrosséis lado a lado) sem precisar de zoom',
    boardWidth: 1360,
    marginX: 76,
    marginTop: 76,
    marginBottom: 84,
    targetRatios: { spacious: 0.75, balanced: 0.85, compact: 0.95 },
    maxCarouselPerRow: { spacious: 2, balanced: 3, compact: 4 },
    maxRowHeight: 2050,
    baseFontScale: 0.96,
  },
};

const DENSITY_GUTTERS = {
  spacious: { gutter: 56, rowGap: 68, carouselGap: 14 },
  balanced: { gutter: 40, rowGap: 52, carouselGap: 12 },
  compact: { gutter: 28, rowGap: 38, carouselGap: 10 },
};

/**
 * Computes the complete positioned BoardScene.
 */
export function computeLayout(artboards, config) {
  const preset = LAYOUT_PRESETS[config.preset] || LAYOUT_PRESETS.iphone;
  const theme = SHEET_THEMES[config.theme] || SHEET_THEMES.linen;
  const densityKey = DENSITY_GUTTERS[config.density] ? config.density : 'balanced';
  const spacing = DENSITY_GUTTERS[densityKey];
  const fScale = preset.baseFontScale;

  const boardWidth = preset.boardWidth;
  const marginX = preset.marginX;
  const innerWidth = boardWidth - marginX * 2;

  if (!artboards || artboards.length === 0) {
    return {
      empty: true,
      width: boardWidth,
      height: Math.round(boardWidth * 0.7),
      theme,
      preset,
      header: null,
      sections: [],
      items: [],
      brackets: [],
      footer: null,
    };
  }

  // 1. Order artboards according to sortMode while keeping linked carousel chains coherent
  const orderedChains = buildOrderedChains(artboards, config.sortMode, preset.id);

  // 2. Flatten to assign sequential tabular numbers 01, 02, 03... matching reading order!
  let runningIndex = 1;
  for (const chain of orderedChains) {
    const isCarousel = chain.items.length > 1;
    const carouselId = isCarousel ? `car_${runningIndex}` : null;
    chain.items.forEach((item, idx) => {
      item._displayIndex = runningIndex++;
      item._indexLabel = String(item._displayIndex).padStart(2, '0');
      item._carouselId = carouselId;
      item._carouselPos = isCarousel ? idx + 1 : 0;
      item._carouselTotal = isCarousel ? chain.items.length : 0;
    });
  }

  let cursorY = preset.marginTop;

  // 3. Technical Header
  let headerSpec = null;
  if (config.showHeader) {
    const title = (config.projectTitle || 'Apresentação de Campanha').trim();
    const subtitle = (config.projectSubtitle || '').trim();
    const version = (config.projectVersion || 'v1').trim();
    const dateText = formatStudioDate(config.projectDate);

    const uniqueFamilies = new Set(artboards.map((a) => a.format.family));
    const countLabel = `${String(artboards.length).padStart(2, '0')} ${
      artboards.length === 1 ? 'PRANCHETA' : 'PRANCHETAS'
    }`;
    const formatCountLabel = `${uniqueFamilies.size} ${
      uniqueFamilies.size === 1 ? 'FORMATO' : 'FORMATOS'
    }`;
    const summaryText = `${countLabel}  ·  ${formatCountLabel}`;

    const titleFontSize = Math.round(34 * fScale);
    const metaFontSize = Math.round(15 * fScale);
    const subFontSize = Math.round(17 * fScale);

    const topMetaY = cursorY;
    const titleY = topMetaY + Math.round(30 * fScale);
    let ruleY = titleY + titleFontSize + Math.round(22 * fScale);
    let subtitleY = null;

    if (subtitle) {
      subtitleY = titleY + titleFontSize + Math.round(10 * fScale);
      ruleY = subtitleY + subFontSize + Math.round(22 * fScale);
    }

    headerSpec = {
      x: marginX,
      y: cursorY,
      width: innerWidth,
      topMetaY,
      titleY,
      subtitleY,
      ruleY,
      title,
      subtitle,
      version,
      dateText,
      summaryText,
      presetTag: preset.id === 'iphone' ? 'MOBILE-FIRST' : 'PANORAMA',
      titleFontSize,
      metaFontSize,
      subFontSize,
    };

    cursorY = ruleY + Math.round(46 * fScale);
  }

  // Caption geometry above each artboard (Shaker Peg Rail)
  const hasAnyCaption = config.showIndices || config.showTitles || config.showDimensions;
  const captionFontSize = Math.round(14 * fScale);
  const indexFontSize = Math.round(14 * fScale);
  const captionRailHeight = hasAnyCaption ? Math.round(28 * fScale) : 0;
  const bracketRailHeight = Math.round(24 * fScale);

  const placedItems = [];
  const placedSections = [];
  const placedBrackets = [];

  // 4. Partition into sections (1 section normally; format-family sections in `hybrid` mode)
  const sectionGroups = buildSectionGroups(orderedChains, preset.id);
  const maxCarouselCols = preset.maxCarouselPerRow[densityKey] || 3;
  const targetRatio = preset.targetRatios[densityKey] || 2.0;

  sectionGroups.forEach((sec, secIdx) => {
    if (sec.sectionTitle) {
      if (secIdx > 0) {
        cursorY += Math.round(spacing.rowGap * 0.45);
      }
      const secFontSize = Math.round(14 * fScale);
      placedSections.push({
        title: sec.sectionTitle.toUpperCase(),
        countText: `${String(sec.totalPieces).padStart(2, '0')} ${
          sec.totalPieces === 1 ? 'PEÇA' : 'PEÇAS'
        }`,
        x: marginX,
        y: cursorY,
        ruleY: cursorY + secFontSize + Math.round(12 * fScale),
        width: innerWidth,
        fontSize: secFontSize,
      });
      cursorY += secFontSize + Math.round(36 * fScale);
    }

    // Split ultra-long carousels cleanly into sub-units that fit readable row limits
    const rowUnits = splitChainsIntoRowUnits(sec.chains, maxCarouselCols, spacing.carouselGap);

    // Solve rows
    const rows =
      preset.id === 'strip'
        ? rowUnits.map((u) => [u])
        : partitionUnitsIntoRows(rowUnits, targetRatio, preset.id);

    rows.forEach((rowUnitsList, rIdx) => {
      const rowHasCarousel = rowUnitsList.some((u) => u.isCarousel);
      if (rowHasCarousel) {
        cursorY += bracketRailHeight;
      }

      // Flatten row items & compute inter-item gaps
      const flatItems = [];
      const gapsAfter = [];

      rowUnitsList.forEach((unit, uIdx) => {
        unit.items.forEach((it, idxInUnit) => {
          flatItems.push({ item: it, unit });
          const isLastInUnit = idxInUnit === unit.items.length - 1;
          const isLastUnit = uIdx === rowUnitsList.length - 1;
          if (!isLastInUnit) {
            gapsAfter.push(spacing.carouselGap);
          } else if (!isLastUnit) {
            gapsAfter.push(spacing.gutter);
          } else {
            gapsAfter.push(0);
          }
        });
      });

      const totalGaps = gapsAfter.reduce((acc, g) => acc + g, 0);
      const sumAspect = flatItems.reduce((acc, entry) => acc + entry.item.format.aspect, 0);

      const availableW = innerWidth - totalGaps;
      let rowHeight = availableW / Math.max(0.05, sumAspect);

      // Cap single/sparse tall items so a lone 9:16 story on Web Panorama stays dignified
      const maxAllowedH = computeMaxRowHeight(flatItems, preset, innerWidth);
      let rowStartX = marginX;
      if (rowHeight > maxAllowedH) {
        rowHeight = maxAllowedH;
        const actualRowW = sumAspect * rowHeight + totalGaps;
        // Center single hero piece on `strip` / `iphone`, align to Swiss left grid on multi-row boards
        if (preset.id === 'strip' || (rows.length === 1 && flatItems.length === 1)) {
          rowStartX = marginX + (innerWidth - actualRowW) / 2;
        }
      }

      rowHeight = Math.round(rowHeight);
      const artTopY = cursorY + captionRailHeight;

      // Track unit X spans for carousel brackets
      const unitBounds = new Map();
      let curX = rowStartX;

      flatItems.forEach((entry, idx) => {
        const { item, unit } = entry;
        let itemW = Math.round(rowHeight * item.format.aspect);

        // Snap rightmost edge flush to right margin when unconstrained
        if (
          idx === flatItems.length - 1 &&
          rowStartX === marginX &&
          Math.abs(curX + itemW - (marginX + innerWidth)) <= 4
        ) {
          itemW = marginX + innerWidth - curX;
        }

        const placement = {
          id: item.id,
          artboard: item,
          indexLabel: item._indexLabel,
          title: item.title,
          dimensionsText: `${item.width}×${item.height}`,
          formatShort: item.format.shortBadge,
          x: Math.round(curX),
          y: Math.round(artTopY),
          width: Math.max(1, itemW),
          height: Math.max(1, rowHeight),
          captionY: Math.round(cursorY),
          captionRailHeight,
          captionFontSize,
          indexFontSize,
          isCarouselMember: unit.isCarousel,
        };

        placedItems.push(placement);

        if (unit.isCarousel) {
          if (!unitBounds.has(unit)) {
            unitBounds.set(unit, {
              minX: placement.x,
              maxX: placement.x + placement.width,
              y: cursorY - bracketRailHeight + Math.round(4 * fScale),
              unit,
            });
          } else {
            const b = unitBounds.get(unit);
            b.maxX = placement.x + placement.width;
          }
        }

        curX += itemW + gapsAfter[idx];
      });

      for (const b of unitBounds.values()) {
        const partSuffix =
          b.unit.totalParts > 1 ? ` · PARTE ${b.unit.partIndex}/${b.unit.totalParts}` : '';
        placedBrackets.push({
          x: b.minX,
          width: b.maxX - b.minX,
          y: b.y,
          label: `SEQUÊNCIA CARROSSEL · ${b.unit.totalInChain} LÂMINAS${partSuffix}`,
          fontSize: Math.round(11.5 * fScale),
        });
      }

      cursorY = artTopY + rowHeight;
      if (rIdx < rows.length - 1) {
        cursorY += spacing.rowGap;
      }
    });

    if (secIdx < sectionGroups.length - 1) {
      cursorY += spacing.rowGap;
    }
  });

  // 5. Subtle Shaker Footer Colophon
  const footerRuleY = cursorY + Math.round(52 * fScale);
  const footerFontSize = Math.round(12.5 * fScale);
  const footerSpec = config.showHeader
    ? {
        x: marginX,
        ruleY: footerRuleY,
        textY: footerRuleY + Math.round(18 * fScale),
        width: innerWidth,
        fontSize: footerFontSize,
        leftText: `${(config.projectTitle || 'Campanha').trim()} · ${
          (config.projectVersion || 'v1').trim()
        }`,
        rightText: 'ÍNDICE NUMÉRICO PARA REFERÊNCIA DE APROVAÇÃO',
      }
    : null;

  const totalHeight = footerSpec
    ? footerSpec.textY + footerFontSize + preset.marginBottom
    : cursorY + preset.marginBottom;

  return {
    empty: false,
    width: boardWidth,
    height: Math.round(totalHeight),
    theme,
    preset,
    config: {
      showHeader: Boolean(config.showHeader),
      showIndices: Boolean(config.showIndices),
      showTitles: Boolean(config.showTitles),
      showDimensions: Boolean(config.showDimensions),
      showBorders: Boolean(config.showBorders),
      showShadows: Boolean(config.showShadows),
    },
    header: headerSpec,
    sections: placedSections,
    items: placedItems,
    brackets: placedBrackets,
    footer: footerSpec,
  };
}

/**
 * Groups adjacent `linkNext` artboards into chains, then sorts chains according to `sortMode`.
 */
function buildOrderedChains(artboards, sortMode, presetId) {
  let working = [...artboards];

  if (sortMode === 'name') {
    // Sort by filename first, then rebuild carousel links by adjacency if applicable
    working.sort((a, b) => compareNatural(a.originalName, b.originalName));
  }

  // Group linked chains from current working order
  const chains = [];
  let current = [];
  for (let i = 0; i < working.length; i++) {
    const item = working[i];
    current.push(item);
    const shouldLink = Boolean(item.linkNext) && i < working.length - 1;
    if (!shouldLink) {
      chains.push(createChainMeta(current));
      current = [];
    }
  }
  if (current.length > 0) {
    chains.push(createChainMeta(current));
  }

  if (sortMode === 'strategic' || presetId === 'hybrid') {
    // Strategic ordering:
    // On iPhone: wide key-visual banners first (immediate campaign context at top), then carousels/feeds, then stories!
    // On Hybrid: ordered strictly by format family (Vertical -> Feed -> Square -> Landscape -> Banner)
    // On Web Bento: balanced grouping keeping carousels & hero pieces anchored cleanly
    if (presetId === 'hybrid') {
      chains.sort((a, b) => a.familyOrder - b.familyOrder || a.originalPos - b.originalPos);
    } else if (presetId === 'iphone') {
      const iphonePriority = (c) => {
        if (c.primaryFamily === 'landscape' || c.primaryFamily === 'ultrawide') return 1;
        if (c.items.length > 1) return 2; // Carousels prominent
        if (c.primaryFamily === 'portrait' || c.primaryFamily === 'square') return 3;
        return 4; // Vertical stories in clean pairs/trios
      };
      chains.sort((a, b) => iphonePriority(a) - iphonePriority(b) || a.originalPos - b.originalPos);
    } else {
      // Web Bento: Hero landscapes + verticals pair beautifully, keep natural strategic flow
      const webPriority = (c) => {
        if (c.primaryFamily === 'landscape') return 1;
        if (c.primaryFamily === 'vertical') return 2;
        if (c.items.length > 1) return 3;
        if (c.primaryFamily === 'portrait' || c.primaryFamily === 'square') return 4;
        return 5; // Ultrawide panoramic anchors at bottom
      };
      chains.sort((a, b) => webPriority(a) - webPriority(b) || a.originalPos - b.originalPos);
    }
  }

  return chains;
}

function createChainMeta(items) {
  const first = items[0];
  const famMeta = FAMILY_META[first.format.family] || FAMILY_META.square;
  return {
    items,
    primaryFamily: first.format.family,
    familyOrder: famMeta.order,
    originalPos: first._orderIndex ?? 0,
  };
}

function buildSectionGroups(chains, presetId) {
  if (presetId !== 'hybrid') {
    const totalPieces = chains.reduce((s, c) => s + c.items.length, 0);
    return [{ sectionTitle: null, chains, totalPieces }];
  }

  const byFamily = new Map();
  for (const chain of chains) {
    const fam = chain.primaryFamily;
    if (!byFamily.has(fam)) {
      byFamily.set(fam, []);
    }
    byFamily.get(fam).push(chain);
  }

  const groups = [];
  const sortedFams = [...byFamily.keys()].sort(
    (a, b) => (FAMILY_META[a]?.order || 99) - (FAMILY_META[b]?.order || 99)
  );

  for (const fam of sortedFams) {
    const famChains = byFamily.get(fam);
    const totalPieces = famChains.reduce((s, c) => s + c.items.length, 0);
    groups.push({
      sectionTitle: FAMILY_META[fam]?.title || 'Peças',
      chains: famChains,
      totalPieces,
    });
  }
  return groups;
}

/**
 * Splits any very long carousel chain into balanced row-sized chunks
 * (e.g., 6 slides with maxCols=3 -> two chunks of 3 + 3 instead of 5 + 1).
 */
function splitChainsIntoRowUnits(chains, maxCarouselCols, carouselGap) {
  const units = [];
  for (const chain of chains) {
    const n = chain.items.length;
    if (n === 1) {
      units.push({
        items: chain.items,
        isCarousel: false,
        compositeAspect: chain.items[0].format.aspect,
        totalInChain: 1,
        partIndex: 1,
        totalParts: 1,
      });
      continue;
    }

    const numParts = Math.ceil(n / maxCarouselCols);
    const baseSize = Math.floor(n / numParts);
    const remainder = n % numParts;

    let offset = 0;
    for (let p = 0; p < numParts; p++) {
      const chunkLen = baseSize + (p < remainder ? 1 : 0);
      const slice = chain.items.slice(offset, offset + chunkLen);
      offset += chunkLen;

      const sumAspect = slice.reduce((s, it) => s + it.format.aspect, 0);
      units.push({
        items: slice,
        isCarousel: true,
        compositeAspect: sumAspect + (slice.length - 1) * (carouselGap / 900),
        totalInChain: n,
        partIndex: p + 1,
        totalParts: numParts,
      });
    }
  }
  return units;
}

/**
 * Optimal Knuth-Plass dynamic programming row partitioner.
 * Minimizes squared deviation from `targetRatio` while keeping carousels coherent
 * and ensuring wide banners on iPhone get dedicated full-width legibility.
 */
function partitionUnitsIntoRows(units, targetRatio, presetId) {
  const n = units.length;
  if (n === 0) return [];
  if (n === 1) return [[units[0]]];

  const dp = new Array(n + 1).fill(Infinity);
  const nextBreak = new Array(n + 1).fill(n);
  dp[n] = 0;

  for (let i = n - 1; i >= 0; i--) {
    let rowAspect = 0;
    let pieceCount = 0;

    for (let j = i; j < n; j++) {
      const u = units[j];
      rowAspect += u.compositeAspect;
      pieceCount += u.items.length;

      // On iPhone, a wide banner (aspect >= 1.35) should stand alone at 100% width for crisp legibility
      if (presetId === 'iphone' && j > i) {
        const hasWideBanner = units
          .slice(i, j + 1)
          .some((x) => !x.isCarousel && x.compositeAspect >= 1.35);
        if (hasWideBanner) break;
      }

      // Hard cap on pieces per single row so thumbnails never get microscopic
      const maxPiecesInRow = presetId === 'iphone' ? 4 : 6;
      if (j > i && pieceCount > maxPiecesInRow) break;

      const isLastRow = j === n - 1;
      const diff = rowAspect - targetRatio;

      let badness;
      if (isLastRow && rowAspect < targetRatio) {
        // Gentle cost on a slightly shorter final row, unless it's way too sparse
        badness = Math.pow(diff * 0.55, 2);
      } else {
        // Penalize squeezing too many items slightly more than slightly fewer
        const weight = diff > 0 ? 1.25 : 1.0;
        badness = Math.pow(diff * weight, 2);
      }

      // Mild bonus for keeping a multi-slide carousel on its own dedicated row on iPhone
      if (presetId === 'iphone' && j > i && units.slice(i, j + 1).some((x) => x.isCarousel)) {
        badness += 0.45;
      }

      const candidate = badness + dp[j + 1];
      if (candidate < dp[i]) {
        dp[i] = candidate;
        nextBreak[i] = j + 1;
      }

      // Stop expanding if rowAspect already far exceeds target
      if (rowAspect > targetRatio * 2.1) break;
    }
  }

  const rows = [];
  let idx = 0;
  while (idx < n) {
    const end = nextBreak[idx];
    rows.push(units.slice(idx, end));
    idx = end;
  }
  return rows;
}

function computeMaxRowHeight(flatItems, preset, innerWidth) {
  if (flatItems.length === 1) {
    const aspect = flatItems[0].item.format.aspect;
    if (preset.id === 'iphone' || preset.id === 'strip') {
      // Allow single vertical story on iPhone strip/column to comfortably span up to ~82% width if needed
      if (aspect < 0.7) {
        return Math.round(innerWidth * 1.35);
      }
      return Math.round(innerWidth / Math.max(0.5, aspect));
    }
    // On Web / Hybrid, prevent a lone vertical story from towering 4500px tall
    return preset.maxRowHeight;
  }
  return Math.round(preset.maxRowHeight * 1.25);
}

export function formatStudioDate(dateStr) {
  try {
    const d = dateStr ? new Date(`${dateStr}T12:00:00`) : new Date();
    if (Number.isNaN(d.getTime())) throw new Error('Invalid date');
    const day = String(d.getDate()).padStart(2, '0');
    const months = [
      'JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN',
      'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ',
    ];
    return `${day} ${months[d.getMonth()]} ${d.getFullYear()}`;
  } catch {
    return 'HOJE';
  }
}
