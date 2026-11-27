/**
 * PRANCHA — Gerador Nativo PDF 1.7 (Zero Dependências)
 *
 * Constrói um PDF 1.7 binário de página única com:
 * - Geometria, linhas e tipografia 100% vetoriais (zoom infinito no iPhone/Web)
 * - Pranchetas embutidas individualmente em resolução nativa via `/DCTDecode`
 * - Escala automática segura dentro do limite de MediaBox PDF (14.400 pt)
 */

const WIN_ANSI_EXTRAS = new Map([
  [0x20ac, 0x80], // €
  [0x201a, 0x82], // ‚
  [0x0192, 0x83], // ƒ
  [0x201e, 0x84], // „
  [0x2026, 0x85], // …
  [0x2020, 0x86], // †
  [0x2021, 0x87], // ‡
  [0x02c6, 0x88], // ˆ
  [0x2030, 0x89], // ‰
  [0x0160, 0x8a], // Š
  [0x2039, 0x8b], // ‹
  [0x0152, 0x8c], // Œ
  [0x017d, 0x8e], // Ž
  [0x2018, 0x91], // ‘
  [0x2019, 0x92], // ’
  [0x201c, 0x93], // “
  [0x201d, 0x94], // ”
  [0x2022, 0x95], // •
  [0x2013, 0x96], // –
  [0x2014, 0x97], // —
  [0x02dc, 0x98], // ˜
  [0x2122, 0x99], // ™
  [0x0161, 0x9a], // š
  [0x203a, 0x9b], // ›
  [0x0153, 0x9c], // œ
  [0x017e, 0x9e], // ž
  [0x0178, 0x9f], // Ÿ
]);

const textEncoder = new TextEncoder();

/**
 * Exports `scene` into a single-page vector + native-raster PDF Blob.
 */
export async function exportSceneToPdfBlob(scene, options = {}) {
  const { quality = 0.94, maxArtboardEdge = 2800 } = options;

  // Keep MediaBox comfortably within 14,400 pt PDF spec ceiling
  const maxAllowedPt = 11520;
  const ptScale = Math.min(0.5, maxAllowedPt / Math.max(scene.width, scene.height, 1));
  const pageW = +(scene.width * ptScale).toFixed(2);
  const pageH = +(scene.height * ptScale).toFixed(2);

  const px = (v) => +(v * ptScale).toFixed(3);
  const py = (topY) => +((scene.height - topY) * ptScale).toFixed(3);

  // Prepare image XObjects for each placement (deduplicated by artboard id)
  const imageObjectsByArtboardId = new Map();
  let imgIndex = 1;

  for (const p of scene.items) {
    const ab = p.artboard;
    if (!ab || !ab.image || imageObjectsByArtboardId.has(ab.id)) continue;

    const encoded = await rasterizeArtboardJpeg(ab, scene.theme.bg, maxArtboardEdge, quality);
    imageObjectsByArtboardId.set(ab.id, {
      pdfName: `/Im${imgIndex++}`,
      width: encoded.width,
      height: encoded.height,
      bytes: encoded.bytes,
    });
  }

  // Build PDF vector content stream commands
  const ops = [];
  const { theme } = scene;

  // 1. Sheet Background
  ops.push('q');
  ops.push(`${hexToPdfRgb(theme.bg)} rg`);
  ops.push(`0 0 ${pageW} ${pageH} re f`);
  ops.push('Q');

  if (!scene.empty) {
    // 2. Technical Header
    if (scene.header) {
      const h = scene.header;
      const metaFs = px(h.metaFontSize);
      const titleFs = px(h.titleFontSize);
      const subFs = px(h.subFontSize);

      // Clay accent dot (approximated cleanly as filled circle via 4 cubic Beziers)
      const dotR = px(Math.max(3.5, h.metaFontSize * 0.24));
      const dotCx = px(h.x) + dotR;
      const dotCy = py(h.topMetaY + h.metaFontSize * 0.52);
      ops.push(`${hexToPdfRgb(theme.accent)} rg`);
      ops.push(pdfCircleOps(dotCx, dotCy, dotR));

      // Version + Date
      const verTag = h.version.toUpperCase();
      const verX = px(h.x) + dotR * 2 + px(10);
      const metaBaseY = py(h.topMetaY + h.metaFontSize * 0.8);

      ops.push(pdfTextOp('/F4', metaFs, verX, metaBaseY, verTag, theme.ink));
      const verWidthPt = verTag.length * metaFs * 0.6;
      const dateSegment = `  ·  ${h.dateText}`;
      ops.push(pdfTextOp('/F3', metaFs, verX + verWidthPt, metaBaseY, dateSegment, theme.muted));

      // Right-aligned Summary (exact Courier advance = 0.60 * fontSize)
      const sumWidthPt = h.summaryText.length * metaFs * 0.6;
      const sumX = px(h.x + h.width) - sumWidthPt;
      ops.push(pdfTextOp('/F3', metaFs, sumX, metaBaseY, h.summaryText, theme.muted));

      // Project Title
      const fittedTitle = truncateHelvetica(h.title, px(h.width), titleFs, true);
      const titleBaseY = py(h.titleY + h.titleFontSize * 0.82);
      ops.push(pdfTextOp('/F2', titleFs, px(h.x), titleBaseY, fittedTitle, theme.ink));

      // Optional Subtitle
      if (h.subtitle && h.subtitleY !== null) {
        const fittedSub = truncateHelvetica(h.subtitle, px(h.width), subFs, false);
        const subBaseY = py(h.subtitleY + h.subFontSize * 0.82);
        ops.push(pdfTextOp('/F1', subFs, px(h.x), subBaseY, fittedSub, theme.muted));
      }

      // Header Rule
      ops.push(pdfLineOp(px(h.x), py(h.ruleY), px(h.x + h.width), py(h.ruleY), theme.rule, px(1.25)));
    }

    // 3. Section Headers
    for (const sec of scene.sections) {
      const sFs = px(sec.fontSize);
      const baseY = py(sec.y + sec.fontSize * 0.8);
      ops.push(pdfTextOp('/F4', sFs, px(sec.x), baseY, sec.title, theme.muted));

      const cntW = sec.countText.length * sFs * 0.6;
      ops.push(pdfTextOp('/F3', sFs, px(sec.x + sec.width) - cntW, baseY, sec.countText, theme.faint));
      ops.push(pdfLineOp(px(sec.x), py(sec.ruleY), px(sec.x + sec.width), py(sec.ruleY), theme.rule, px(1)));
    }

    // 4. Carousel Sequence Brackets
    for (const br of scene.brackets) {
      const bFs = px(br.fontSize);
      const baseY = py(br.y + br.fontSize * 0.8);
      const maxChars = Math.max(8, Math.floor((px(br.width) - px(12)) / (bFs * 0.6)));
      const label = br.label.length > maxChars ? br.label.slice(0, maxChars - 1) + '…' : br.label;
      ops.push(pdfTextOp('/F4', bFs, px(br.x), baseY, label, theme.accent));

      const lineTopScene = br.y + br.fontSize + 5;
      const tickScene = 6;
      const yTop = py(lineTopScene);
      const yBot = py(lineTopScene + tickScene);
      const x1 = px(br.x);
      const x2 = px(br.x + br.width);

      ops.push('q');
      ops.push(`${hexToPdfRgb(blendHex(theme.accent, theme.bg, 0.5))} RG`);
      ops.push(`${Math.max(0.5, px(1.2)).toFixed(3)} w`);
      ops.push(`${x1} ${yBot} m ${x1} ${yTop} l ${x2} ${yTop} l ${x2} ${yBot} l S`);
      ops.push('Q');
    }

    // 5. Artboards + Captions
    for (const p of scene.items) {
      // Caption rail
      if (p.captionRailHeight > 0) {
        const capFs = px(p.captionFontSize);
        const idxFs = px(p.indexFontSize);
        const textBaseY = py(p.captionY + 2 + p.captionFontSize * 0.8);
        let leftXPt = px(p.x);
        let rightReservedPt = 0;

        if (scene.config.showDimensions && p.width >= 210) {
          const dimFs = px(Math.max(11, p.captionFontSize - 1));
          const dimW = p.dimensionsText.length * dimFs * 0.6;
          if (dimW < px(p.width) * 0.44) {
            const dimX = px(p.x + p.width) - dimW;
            ops.push(pdfTextOp('/F3', dimFs, dimX, textBaseY, p.dimensionsText, theme.faint));
            rightReservedPt = dimW + px(14);
          }
        }

        const maxLeftPt = Math.max(px(24), px(p.width) - rightReservedPt);

        if (scene.config.showIndices) {
          ops.push(pdfTextOp('/F4', idxFs, leftXPt, textBaseY, p.indexLabel, theme.accent));
          const idxWPt = p.indexLabel.length * idxFs * 0.6;

          if (scene.config.showTitles && p.title && maxLeftPt - idxWPt > px(45)) {
            const gapPt = px(10);
            const titleFitted = truncateHelvetica(p.title, maxLeftPt - idxWPt - gapPt, capFs, false);
            ops.push(pdfTextOp('/F1', capFs, leftXPt + idxWPt + gapPt, textBaseY, titleFitted, theme.muted));
          }
        } else if (scene.config.showTitles && p.title) {
          const titleFitted = truncateHelvetica(p.title, maxLeftPt, capFs, false);
          ops.push(pdfTextOp('/F1', capFs, leftXPt, textBaseY, titleFitted, theme.muted));
        }
      }

      // Subtle shadow backing rect if enabled
      const rx = px(p.x);
      const ry = py(p.y + p.height);
      const rw = px(p.width);
      const rh = px(p.height);

      if (scene.config.showShadows) {
        const shadowOffset = px(3);
        const softShadowHex = blendHex('#000000', theme.bg, theme.id === 'charcoal' ? 0.35 : 0.055);
        ops.push('q');
        ops.push(`${hexToPdfRgb(softShadowHex)} rg`);
        ops.push(`${(rx + px(1)).toFixed(3)} ${(ry - shadowOffset).toFixed(3)} ${rw} ${rh} re f`);
        ops.push('Q');
      }

      // Draw embedded native-resolution image XObject
      const imgObj = imageObjectsByArtboardId.get(p.artboard.id);
      if (imgObj) {
        ops.push('q');
        ops.push(`${rw} 0 0 ${rh} ${rx} ${ry} cm`);
        ops.push(`${imgObj.pdfName} Do`);
        ops.push('Q');
      }

      // Crisp vector hairline border
      if (scene.config.showBorders) {
        ops.push('q');
        ops.push(`${hexToPdfRgb(theme.frameBorder)} RG`);
        ops.push(`${Math.max(0.4, px(1)).toFixed(3)} w`);
        ops.push(`${rx} ${ry} ${rw} ${rh} re S`);
        ops.push('Q');
      }
    }

    // 6. Footer Colophon
    if (scene.footer) {
      const f = scene.footer;
      ops.push(pdfLineOp(px(f.x), py(f.ruleY), px(f.x + f.width), py(f.ruleY), theme.rule, px(1)));

      const fFs = px(f.fontSize);
      const fBaseY = py(f.textY + f.fontSize * 0.8);
      const maxLeftChars = Math.max(10, Math.floor((px(f.width) * 0.52) / (fFs * 0.6)));
      const leftUp = f.leftText.toUpperCase();
      const fittedLeft = leftUp.length > maxLeftChars ? leftUp.slice(0, maxLeftChars - 1) + '…' : leftUp;

      ops.push(pdfTextOp('/F3', fFs, px(f.x), fBaseY, fittedLeft, theme.faint));

      if (f.width >= 680) {
        const rW = f.rightText.length * fFs * 0.6;
        ops.push(pdfTextOp('/F3', fFs, px(f.x + f.width) - rW, fBaseY, f.rightText, theme.faint));
      }
    }
  }

  // Assemble PDF Object Graph
  // Obj 1: Catalog
  // Obj 2: Pages
  // Obj 3: Page
  // Obj 4..7: Fonts (/F1..F4)
  // Obj 8: Content Stream
  // Obj 9..N: Image XObjects
  const objects = [];
  const addObject = (chunks) => {
    objects.push(chunks);
    return objects.length; // 1-based object ID
  };

  addObject([strBytes('<< /Type /Catalog /Pages 2 0 R >>')]); // 1
  addObject([strBytes('<< /Type /Pages /Kids [3 0 R] /Count 1 >>')]); // 2

  // Placeholder for Page (Obj 3) — filled once XObject IDs are assigned
  addObject([]); // 3

  const f1Id = addObject([strBytes('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')]);
  const f2Id = addObject([strBytes('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>')]);
  const f3Id = addObject([strBytes('<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>')]);
  const f4Id = addObject([strBytes('<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>')]);

  const contentBytes = strBytes(ops.join('\n'));
  const contentObjId = addObject([
    strBytes(`<< /Length ${contentBytes.byteLength} >>\nstream\n`),
    contentBytes,
    strBytes('\nendstream'),
  ]);

  const xObjectEntries = [];
  for (const img of imageObjectsByArtboardId.values()) {
    const imgObjId = addObject([
      strBytes(
        `<< /Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.bytes.byteLength} >>\nstream\n`
      ),
      img.bytes,
      strBytes('\nendstream'),
    ]);
    xObjectEntries.push(`${img.pdfName} ${imgObjId} 0 R`);
  }

  const pageDict =
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] ` +
    `/Resources << ` +
    `/Font << /F1 ${f1Id} 0 R /F2 ${f2Id} 0 R /F3 ${f3Id} 0 R /F4 ${f4Id} 0 R >> ` +
    `/XObject << ${xObjectEntries.join(' ')} >> ` +
    `>> ` +
    `/Contents ${contentObjId} 0 R >>`;
  objects[2] = [strBytes(pageDict)];

  // Serialize entire PDF with exact byte offsets
  const fileChunks = [];
  let offset = 0;
  const pushBytes = (u8) => {
    fileChunks.push(u8);
    offset += u8.byteLength;
  };

  // Binary PDF 1.7 header
  pushBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  const xrefOffsets = [0];
  objects.forEach((objChunks, idx) => {
    const objId = idx + 1;
    xrefOffsets.push(offset);
    pushBytes(strBytes(`${objId} 0 obj\n`));
    for (const c of objChunks) {
      pushBytes(c);
    }
    pushBytes(strBytes('\nendobj\n'));
  });

  const xrefStart = offset;
  const totalObjs = objects.length + 1;
  let xrefStr = `xref\n0 ${totalObjs}\n0000000000 65535 f \n`;
  for (let i = 1; i < totalObjs; i++) {
    xrefStr += `${String(xrefOffsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  xrefStr += `trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  pushBytes(strBytes(xrefStr));

  return {
    blob: new Blob(fileChunks, { type: 'application/pdf' }),
    pageWidthPt: pageW,
    pageHeightPt: pageH,
    embeddedCount: imageObjectsByArtboardId.size,
  };
}

async function rasterizeArtboardJpeg(artboard, bgHex, maxEdge, quality) {
  let targetW = artboard.width;
  let targetH = artboard.height;

  if (Math.max(targetW, targetH) > maxEdge) {
    const ratio = maxEdge / Math.max(targetW, targetH);
    targetW = Math.max(1, Math.round(targetW * ratio));
    targetH = Math.max(1, Math.round(targetH * ratio));
  }

  const c = document.createElement('canvas');
  c.width = targetW;
  c.height = targetH;
  const ctx = c.getContext('2d', { alpha: false });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(artboard.image, 0, 0, targetW, targetH);

  const blob = await new Promise((resolve, reject) => {
    c.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Falha ao codificar prancheta para PDF.'))),
      'image/jpeg',
      quality
    );
  });
  const ab = await blob.arrayBuffer();
  return {
    width: targetW,
    height: targetH,
    bytes: new Uint8Array(ab),
  };
}

function strBytes(str) {
  return textEncoder.encode(str);
}

function encodeWinAnsiHex(str) {
  let hex = '<';
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    let byte = 0x3f; // '?'
    if (code >= 0x20 && code <= 0x7e) {
      byte = code;
    } else if (code >= 0xa0 && code <= 0xff) {
      byte = code;
    } else if (WIN_ANSI_EXTRAS.has(code)) {
      byte = WIN_ANSI_EXTRAS.get(code);
    }
    hex += byte.toString(16).padStart(2, '0').toUpperCase();
  }
  hex += '>';
  return hex;
}

function pdfTextOp(fontRef, sizePt, xPt, yPt, text, hexColor) {
  if (!text) return '';
  return `BT ${hexToPdfRgb(hexColor)} rg ${fontRef} ${sizePt.toFixed(2)} Tf ${xPt.toFixed(3)} ${yPt.toFixed(3)} Td ${encodeWinAnsiHex(text)} Tj ET`;
}

function pdfLineOp(x1, y1, x2, y2, hexColor, widthPt) {
  const w = Math.max(0.35, widthPt).toFixed(3);
  return `q ${hexToPdfRgb(hexColor)} RG ${w} w ${x1.toFixed(3)} ${y1.toFixed(3)} m ${x2.toFixed(3)} ${y2.toFixed(3)} l S Q`;
}

function pdfCircleOps(cx, cy, r) {
  const k = 0.55228475 * r;
  const f = (n) => n.toFixed(3);
  return (
    `${f(cx + r)} ${f(cy)} m ` +
    `${f(cx + r)} ${f(cy + k)} ${f(cx + k)} ${f(cy + r)} ${f(cx)} ${f(cy + r)} c ` +
    `${f(cx - k)} ${f(cy + r)} ${f(cx - r)} ${f(cy + k)} ${f(cx - r)} ${f(cy)} c ` +
    `${f(cx - r)} ${f(cy - k)} ${f(cx - k)} ${f(cy - r)} ${f(cx)} ${f(cy - r)} c ` +
    `${f(cx + k)} ${f(cy - r)} ${f(cx + r)} ${f(cy - k)} ${f(cx + r)} ${f(cy)} c f`
  );
}

function hexToPdfRgb(hex) {
  const clean = (hex || '#000000').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const r = (parseInt(full.slice(0, 2), 16) / 255).toFixed(4);
  const g = (parseInt(full.slice(2, 4), 16) / 255).toFixed(4);
  const b = (parseInt(full.slice(4, 6), 16) / 255).toFixed(4);
  return `${r} ${g} ${b}`;
}

function blendHex(fgHex, bgHex, alpha) {
  const parse = (h) => {
    const c = (h || '#000000').replace('#', '');
    return [
      parseInt(c.slice(0, 2), 16),
      parseInt(c.slice(2, 4), 16),
      parseInt(c.slice(4, 6), 16),
    ];
  };
  const [r1, g1, b1] = parse(fgHex);
  const [r2, g2, b2] = parse(bgHex);
  const mix = (a, b) =>
    Math.round(a * alpha + b * (1 - alpha))
      .toString(16)
      .padStart(2, '0');
  return `#${mix(r1, r2)}${mix(g1, g2)}${mix(b1, b2)}`;
}

function estimateHelveticaWidth(str, fontSizePt, bold = false) {
  let emSum = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if ('ilI1.,:;|! '.includes(ch)) emSum += 0.28;
    else if ('mwMW@%—'.includes(ch)) emSum += 0.86;
    else if (ch >= 'A' && ch <= 'Z') emSum += 0.68;
    else emSum += 0.54;
  }
  return emSum * fontSizePt * (bold ? 1.05 : 1.0);
}

function truncateHelvetica(str, maxWidthPt, fontSizePt, bold = false) {
  if (!str) return '';
  if (estimateHelveticaWidth(str, fontSizePt, bold) <= maxWidthPt) return str;
  let out = str;
  while (out.length > 1 && estimateHelveticaWidth(out + '…', fontSizePt, bold) > maxWidthPt) {
    out = out.slice(0, -1);
  }
  return out.trimEnd() + '…';
}
