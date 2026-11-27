/**
 * PRANCHA — Inteligência de Formatos, Proporções e Sequências
 * Classifica pranchetas de campanhas mistas sem alterar ou cortar pixels.
 */

const KNOWN_RATIOS = [
  { ratio: 9 / 16, label: '9:16', name: 'Story / Reels', family: 'vertical' },
  { ratio: 4 / 5, label: '4:5', name: 'Feed Vertical', family: 'portrait' },
  { ratio: 3 / 4, label: '3:4', name: 'Retrato', family: 'portrait' },
  { ratio: 2 / 3, label: '2:3', name: 'Pôster / Retrato', family: 'portrait' },
  { ratio: 1 / 1.4142, label: 'ISO A', name: 'Folha A4/A3', family: 'portrait' },
  { ratio: 1, label: '1:1', name: 'Quadrado', family: 'square' },
  { ratio: 4 / 3, label: '4:3', name: 'Apresentação', family: 'landscape' },
  { ratio: 1.4142, label: 'ISO H', name: 'Folha Horizontal', family: 'landscape' },
  { ratio: 3 / 2, label: '3:2', name: 'Horizontal', family: 'landscape' },
  { ratio: 16 / 10, label: '16:10', name: 'Tela Web', family: 'landscape' },
  { ratio: 16 / 9, label: '16:9', name: 'Widescreen', family: 'landscape' },
  { ratio: 1.91, label: '1.91:1', name: 'Link / Social Ads', family: 'landscape' },
  { ratio: 21 / 9, label: '21:9', name: 'Banner Panorâmico', family: 'ultrawide' },
  { ratio: 3 / 1, label: '3:1', name: 'Header / Topo', family: 'ultrawide' },
  { ratio: 728 / 90, label: '8:1', name: 'Leaderboard', family: 'ultrawide' },
];

/**
 * Classifies width & height into format metadata.
 */
export function classifyDimensions(width, height) {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const aspect = safeW / safeH;

  let closest = null;
  let minDiff = Infinity;
  for (const item of KNOWN_RATIOS) {
    const relDiff = Math.abs(aspect - item.ratio) / item.ratio;
    if (relDiff < minDiff) {
      minDiff = relDiff;
      closest = item;
    }
  }

  let family = 'square';
  if (aspect < 0.66) family = 'vertical';
  else if (aspect < 0.92) family = 'portrait';
  else if (aspect <= 1.12) family = 'square';
  else if (aspect <= 2.25) family = 'landscape';
  else family = 'ultrawide';

  if (closest && minDiff <= 0.045) {
    return {
      aspect,
      family: closest.family,
      ratioLabel: closest.label,
      formatName: closest.name,
      dimensionsLabel: `${safeW}×${safeH}`,
      shortBadge: `${closest.name} · ${closest.label}`,
    };
  }

  const approxRatio = simplifyRatio(safeW, safeH);
  const fallbackNames = {
    vertical: 'Vertical',
    portrait: 'Retrato',
    square: 'Quadrado',
    landscape: 'Horizontal',
    ultrawide: 'Banner Wide',
  };

  return {
    aspect,
    family,
    ratioLabel: approxRatio,
    formatName: fallbackNames[family],
    dimensionsLabel: `${safeW}×${safeH}`,
    shortBadge: `${fallbackNames[family]} · ${approxRatio}`,
  };
}

function simplifyRatio(w, h) {
  const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
  const d = gcd(Math.round(w), Math.round(h));
  const rw = Math.round(w / d);
  const rh = Math.round(h / d);
  if (rw <= 32 && rh <= 32) {
    return `${rw}:${rh}`;
  }
  const r = w / h;
  return r >= 1 ? `${r.toFixed(2).replace(/\.00$/, '')}:1` : `1:${(1 / r).toFixed(2).replace(/\.00$/, '')}`;
}

/**
 * Cleans raw filename into an editorial title.
 */
export function cleanArtboardTitle(filename) {
  if (!filename) return 'Prancheta';
  const withoutExt = filename.replace(/\.[^.]+$/, '');
  return withoutExt
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const naturalCollator = new Intl.Collator('pt-BR', {
  numeric: true,
  sensitivity: 'base',
});

export function compareNatural(a, b) {
  return naturalCollator.compare(a, b);
}

/**
 * Auto-detects sequential carousel slides when importing a batch of files.
 * Marks `linkNext = true` on adjacent items that share identical dimensions
 * and explicit carousel/slide naming cues (e.g. "carrossel 01", "slide 1", "card_01", "lamina 1").
 */
export function autoDetectCarousels(items) {
  const carouselRegex = /^(.*?(?:carrossel|carousel|slide|lâmina|lamina|card|passo|step|parte|seq)[\s_-]*?)(\d+)(\b.*)$/i;
  const stripLeadingIndex = (s) => s.replace(/^\d+[\s._-]+/, '').trim().toLowerCase();

  for (let i = 0; i < items.length; i++) {
    items[i].linkNext = Boolean(items[i].linkNext);
  }

  for (let i = 0; i < items.length - 1; i++) {
    const curr = items[i];
    const next = items[i + 1];
    if (curr.linkNext) continue;

    const sameSize =
      Math.abs(curr.width - next.width) <= 2 &&
      Math.abs(curr.height - next.height) <= 2;

    if (!sameSize) continue;

    const m1 = curr.originalName.replace(/\.[^.]+$/, '').match(carouselRegex);
    const m2 = next.originalName.replace(/\.[^.]+$/, '').match(carouselRegex);

    if (m1 && m2) {
      const prefix1 = stripLeadingIndex(m1[1]);
      const prefix2 = stripLeadingIndex(m2[1]);
      const num1 = parseInt(m1[2], 10);
      const num2 = parseInt(m2[2], 10);
      if (prefix1 === prefix2 && num2 === num1 + 1) {
        curr.linkNext = true;
      }
    }
  }
  return items;
}

export const FAMILY_META = {
  vertical: {
    order: 1,
    title: 'Formatos Verticais · Stories & Reels',
    short: 'Vertical',
  },
  portrait: {
    order: 2,
    title: 'Feed & Retratos',
    short: 'Feed',
  },
  square: {
    order: 3,
    title: 'Formatos Quadrados',
    short: '1:1',
  },
  landscape: {
    order: 4,
    title: 'Formatos Horizontais & Web',
    short: 'Horizontal',
  },
  ultrawide: {
    order: 5,
    title: 'Banners & Super Formatos',
    short: 'Banner',
  },
};
