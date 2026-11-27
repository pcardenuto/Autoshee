/**
 * PRANCHA — Renderizador Canvas 2D de Alta Definição
 * Desenha a `BoardScene` com precisão sub-pixel tanto no preview ao vivo
 * quanto na exportação de arquivos PNG (Retina) e JPG (WhatsApp Safe HD).
 */

const SANS_STACK = '-apple-system, BlinkMacSystemFont, "Inter", "Helvetica Neue", Arial, sans-serif';
const MONO_STACK = '"SF Mono", "JetBrains Mono", ui-monospace, Menlo, Consolas, monospace';

const MAX_CANVAS_EDGE = 15800;
const MAX_CANVAS_AREA = 62_000_000;

/**
 * Computes a hardware-safe scale factor for a given BoardScene and requested scale.
 */
export function getSafeCanvasScale(sceneWidth, sceneHeight, requestedScale = 1, maxLongEdge = MAX_CANVAS_EDGE) {
  let scale = requestedScale;
  const edgeLimit = Math.min(MAX_CANVAS_EDGE, maxLongEdge);

  if (sceneWidth * scale > edgeLimit) {
    scale = edgeLimit / sceneWidth;
  }
  if (sceneHeight * scale > edgeLimit) {
    scale = edgeLimit / sceneHeight;
  }
  const area = sceneWidth * scale * (sceneHeight * scale);
  if (area > MAX_CANVAS_AREA) {
    scale *= Math.sqrt(MAX_CANVAS_AREA / area);
  }
  return Math.max(0.1, scale);
}

/**
 * Renders `scene` onto `canvas` at `scale`.
 */
export function renderSceneToCanvas(canvas, scene, scale = 1) {
  const safeScale = getSafeCanvasScale(scene.width, scene.height, scale);
  const pixelW = Math.max(1, Math.round(scene.width * safeScale));
  const pixelH = Math.max(1, Math.round(scene.height * safeScale));

  if (canvas.width !== pixelW) canvas.width = pixelW;
  if (canvas.height !== pixelH) canvas.height = pixelH;

  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.save();
  ctx.scale(safeScale, safeScale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const { theme } = scene;

  // 1. Sheet Background
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, scene.width, scene.height);

  if (scene.empty) {
    ctx.restore();
    return { width: pixelW, height: pixelH, scale: safeScale };
  }

  // 2. Technical Header
  if (scene.header) {
    drawHeader(ctx, scene.header, theme);
  }

  // 3. Format Section Headers (Hybrid mode)
  for (const sec of scene.sections) {
    drawSectionHeader(ctx, sec, theme);
  }

  // 4. Carousel Sequence Brackets
  for (const br of scene.brackets) {
    drawCarouselBracket(ctx, br, theme);
  }

  // 5. Artboards + Caption Rails
  for (const p of scene.items) {
    drawPlacement(ctx, p, scene.config, theme);
  }

  // 6. Footer Colophon
  if (scene.footer) {
    drawFooter(ctx, scene.footer, theme);
  }

  ctx.restore();
  return { width: pixelW, height: pixelH, scale: safeScale };
}

function drawHeader(ctx, h, theme) {
  ctx.textBaseline = 'top';

  // Top Meta Left: [●] VERSION · DATE
  ctx.font = `600 ${h.metaFontSize}px ${MONO_STACK}`;
  const versionTag = h.version.toUpperCase();

  // Subtle Shaker clay dot
  const dotRadius = Math.max(3.5, h.metaFontSize * 0.24);
  ctx.fillStyle = theme.accent;
  ctx.beginPath();
  ctx.arc(h.x + dotRadius, h.topMetaY + h.metaFontSize * 0.52, dotRadius, 0, Math.PI * 2);
  ctx.fill();

  const verX = h.x + dotRadius * 2 + 10;
  ctx.fillStyle = theme.ink;
  ctx.fillText(versionTag, verX, h.topMetaY);

  const verW = ctx.measureText(versionTag).width;
  ctx.fillStyle = theme.muted;
  ctx.font = `500 ${h.metaFontSize}px ${MONO_STACK}`;
  ctx.fillText(`  ·  ${h.dateText}`, verX + verW, h.topMetaY);

  // Top Meta Right: SUMMARY
  ctx.textAlign = 'right';
  ctx.fillStyle = theme.muted;
  ctx.fillText(h.summaryText, h.x + h.width, h.topMetaY);
  ctx.textAlign = 'left';

  // Project Title
  ctx.fillStyle = theme.ink;
  ctx.font = `600 ${h.titleFontSize}px ${SANS_STACK}`;
  const fittedTitle = truncateText(ctx, h.title, h.width);
  ctx.fillText(fittedTitle, h.x, h.titleY);

  // Optional Subtitle
  if (h.subtitle && h.subtitleY !== null) {
    ctx.fillStyle = theme.muted;
    ctx.font = `400 ${h.subFontSize}px ${SANS_STACK}`;
    const fittedSub = truncateText(ctx, h.subtitle, h.width);
    ctx.fillText(fittedSub, h.x, h.subtitleY);
  }

  // Architectural Rule
  drawHairline(ctx, h.x, h.ruleY, h.x + h.width, h.ruleY, theme.rule, 1.25);
}

function drawSectionHeader(ctx, sec, theme) {
  ctx.textBaseline = 'top';
  ctx.font = `600 ${sec.fontSize}px ${MONO_STACK}`;
  ctx.fillStyle = theme.muted;
  ctx.fillText(sec.title, sec.x, sec.y);

  ctx.textAlign = 'right';
  ctx.font = `500 ${sec.fontSize}px ${MONO_STACK}`;
  ctx.fillStyle = theme.faint;
  ctx.fillText(sec.countText, sec.x + sec.width, sec.y);
  ctx.textAlign = 'left';

  drawHairline(ctx, sec.x, sec.ruleY, sec.x + sec.width, sec.ruleY, theme.rule, 1);
}

function drawCarouselBracket(ctx, br, theme) {
  const tickH = 6;
  const lineY = br.y + br.fontSize + 5;

  ctx.textBaseline = 'top';
  ctx.font = `600 ${br.fontSize}px ${MONO_STACK}`;
  ctx.fillStyle = theme.accent;
  const label = truncateText(ctx, br.label, Math.max(80, br.width - 16));
  ctx.fillText(label, br.x, br.y);

  // Architectural bracket rule with downward end ticks
  ctx.strokeStyle = theme.accent;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(br.x, lineY + tickH);
  ctx.lineTo(br.x, lineY);
  ctx.lineTo(br.x + br.width, lineY);
  ctx.lineTo(br.x + br.width, lineY + tickH);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawPlacement(ctx, p, config, theme) {
  // 1. Caption Rail above Artboard (Zero pixels covered on artboard!)
  if (p.captionRailHeight > 0) {
    ctx.textBaseline = 'top';
    const textY = p.captionY + 2;
    let curX = p.x;
    let rightReserved = 0;

    // Right side dimensions badge if enabled and enough space
    if (config.showDimensions && p.width >= 210) {
      ctx.font = `500 ${Math.max(11, p.captionFontSize - 1)}px ${MONO_STACK}`;
      const dimStr = p.dimensionsText;
      const dimW = ctx.measureText(dimStr).width;
      if (dimW < p.width * 0.44) {
        ctx.textAlign = 'right';
        ctx.fillStyle = theme.faint;
        ctx.fillText(dimStr, p.x + p.width, textY + 1);
        ctx.textAlign = 'left';
        rightReserved = dimW + 14;
      }
    }

    const maxLeftW = Math.max(30, p.width - rightReserved);

    if (config.showIndices) {
      ctx.font = `700 ${p.indexFontSize}px ${MONO_STACK}`;
      ctx.fillStyle = theme.accent;
      ctx.fillText(p.indexLabel, curX, textY);
      const idxW = ctx.measureText(p.indexLabel).width;
      curX += idxW;

      if (config.showTitles && p.title && maxLeftW - idxW > 48) {
        ctx.font = `500 ${p.captionFontSize}px ${SANS_STACK}`;
        ctx.fillStyle = theme.muted;
        const sep = '  ';
        const sepW = ctx.measureText(sep).width;
        const fitted = truncateText(ctx, p.title, maxLeftW - idxW - sepW);
        ctx.fillText(sep + fitted, curX, textY);
      }
    } else if (config.showTitles && p.title) {
      ctx.font = `500 ${p.captionFontSize}px ${SANS_STACK}`;
      ctx.fillStyle = theme.muted;
      const fitted = truncateText(ctx, p.title, maxLeftW);
      ctx.fillText(fitted, curX, textY);
    }
  }

  // 2. Contact Shadow (optional)
  if (config.showShadows) {
    ctx.save();
    ctx.shadowColor = theme.shadowRgba;
    ctx.shadowBlur = 20;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 5;
    ctx.fillStyle = theme.subtleBg;
    ctx.fillRect(p.x, p.y, p.width, p.height);
    ctx.restore();
  }

  // 3. Subtle backing for transparent PNGs/SVGs + Artboard Image
  if (p.artboard.image) {
    ctx.drawImage(p.artboard.image, p.x, p.y, p.width, p.height);
  }

  // 4. Crisp Hairline Border (prevents white artboard edges from bleeding into paper)
  if (config.showBorders) {
    ctx.strokeStyle = theme.frameBorder;
    ctx.lineWidth = 1;
    ctx.strokeRect(p.x + 0.5, p.y + 0.5, p.width - 1, p.height - 1);
  }
}

function drawFooter(ctx, f, theme) {
  drawHairline(ctx, f.x, f.ruleY, f.x + f.width, f.ruleY, theme.rule, 1);

  ctx.textBaseline = 'top';
  ctx.font = `500 ${f.fontSize}px ${MONO_STACK}`;
  ctx.fillStyle = theme.faint;
  const maxLeft = f.width * 0.52;
  ctx.fillText(truncateText(ctx, f.leftText.toUpperCase(), maxLeft), f.x, f.textY);

  if (f.width >= 680) {
    ctx.textAlign = 'right';
    ctx.fillText(f.rightText, f.x + f.width, f.textY);
    ctx.textAlign = 'left';
  }
}

function drawHairline(ctx, x1, y1, x2, y2, color, lineWidth = 1) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.moveTo(x1, Math.round(y1) + 0.5);
  ctx.lineTo(x2, Math.round(y2) + 0.5);
  ctx.stroke();
  ctx.restore();
}

export function truncateText(ctx, text, maxWidth) {
  if (!text) return '';
  if (ctx.measureText(text).width <= maxWidth) return text;
  const ellipsis = '…';
  const ellW = ctx.measureText(ellipsis).width;
  if (maxWidth <= ellW) return '';

  let low = 0;
  let high = text.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    const sub = text.slice(0, mid);
    if (ctx.measureText(sub).width + ellW <= maxWidth) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }
  return text.slice(0, low).trimEnd() + ellipsis;
}

/**
 * Exports a BoardScene to a downloadable Blob (`image/png` or `image/jpeg`).
 */
export async function exportSceneToImageBlob(scene, options = {}) {
  const {
    format = 'png', // 'png' | 'jpeg'
    scale = 2,
    maxLongEdge = MAX_CANVAS_EDGE,
    quality = 0.94,
  } = options;

  const offscreen = document.createElement('canvas');
  const dims = renderSceneToCanvas(
    offscreen,
    scene,
    getSafeCanvasScale(scene.width, scene.height, scale, maxLongEdge)
  );

  const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
  const blob = await new Promise((resolve, reject) => {
    offscreen.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Falha ao gerar imagem da prancha.'))),
      mime,
      format === 'jpeg' ? quality : undefined
    );
  });

  return {
    blob,
    width: dims.width,
    height: dims.height,
  };
}
