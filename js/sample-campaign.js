/**
 * PRANCHA — Gerador Procedural de Campanha de Demonstração
 * Cria 8 pranchetas de alta resolução com formatos mistos reais (Stories 9:16,
 * Carrossel 4:5 conectado em 3 lâminas, Quadrado 1:1, Hero Web 16:9 e Banner 3:1)
 * inspiradas na estética Shaker & Tipografia Suíça.
 */

const SANS = '-apple-system, BlinkMacSystemFont, "Inter", "Helvetica Neue", sans-serif';
const MONO = '"SF Mono", "JetBrains Mono", ui-monospace, Menlo, monospace';
const SERIF = 'Georgia, "Times New Roman", serif';

export async function generateSampleCampaignFiles() {
  const specs = [
    {
      filename: '01_Hero-Web_16x9.png',
      w: 1920,
      h: 1080,
      draw: (ctx, w, h) => {
        fillBg(ctx, w, h, '#1C1B18');
        drawGridLines(ctx, w, h, 'rgba(245,242,235,0.08)', 80);

        // Warm Shaker Terracotta Architectural Block
        ctx.fillStyle = '#B54426';
        ctx.fillRect(1080, 96, 744, 888);

        // Geometric Shaker Peg Circle + Mortise motif
        ctx.fillStyle = '#F5F2EB';
        ctx.beginPath();
        ctx.arc(1452, 430, 175, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1C1B18';
        ctx.beginPath();
        ctx.arc(1452, 430, 38, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#EDE9DF';
        ctx.fillRect(1302, 690, 300, 18);

        // Left Typography
        drawTag(ctx, 96, 108, 'EXPOSIÇÃO ANUAL · PAVILHÃO CENTRAL', '#D96543');
        ctx.fillStyle = '#F5F2EB';
        ctx.font = `600 104px ${SANS}`;
        ctx.fillText('Forma é', 96, 310);
        ctx.font = `italic 400 112px ${SERIF}`;
        ctx.fillText('Função Pura.', 96, 432);

        ctx.fillStyle = '#A8A298';
        ctx.font = `400 30px ${SANS}`;
        ctx.fillText('Mobiliário utilitário, marcenaria honesta e desenho essencial.', 96, 535);
        ctx.fillText('Curadoria de peças originais do século XIX ao design digital.', 96, 580);

        // CTA Pill
        ctx.fillStyle = '#F5F2EB';
        ctx.fillRect(96, 860, 360, 78);
        ctx.fillStyle = '#1C1B18';
        ctx.font = `600 22px ${MONO}`;
        ctx.fillText('RESERVAR INGRESSO →', 136, 907);

        ctx.fillStyle = '#8C867C';
        ctx.font = `500 20px ${MONO}`;
        ctx.fillText('14 NOV — 28 FEV  ·  ENTRADA GRATUITA', 500, 907);
      },
    },
    {
      filename: '02_Carrossel_01.png',
      w: 1080,
      h: 1350,
      draw: (ctx, w, h) => {
        fillBg(ctx, w, h, '#EAE5D9');
        drawBorder(ctx, w, h, '#D1CBBF');
        drawTag(ctx, 78, 84, '01 / 03 · PRINCÍPIOS SHAKER', '#B54426');

        ctx.fillStyle = '#1C1B18';
        ctx.font = `600 80px ${SANS}`;
        ctx.fillText('Não faça nada', 78, 250);
        ctx.fillText('que não seja', 78, 342);
        ctx.font = `italic 400 86px ${SERIF}`;
        ctx.fillStyle = '#B54426';
        ctx.fillText('necessário.', 78, 440);

        // Continuous horizontal wooden peg rail spanning across Slide 1 -> 2 -> 3!
        ctx.fillStyle = '#2B2925';
        ctx.fillRect(0, 760, w, 36);
        // Pegs
        drawPeg(ctx, 270, 778, '#B54426');
        drawPeg(ctx, 810, 778, '#F5F2EB');

        // Hanging Minimalist Frame on Slide 1
        ctx.strokeStyle = '#2B2925';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(270, 778);
        ctx.lineTo(170, 920);
        ctx.moveTo(270, 778);
        ctx.lineTo(370, 920);
        ctx.stroke();
        ctx.fillStyle = '#FCFBF8';
        ctx.fillRect(140, 920, 260, 280);
        ctx.strokeRect(140, 920, 260, 280);

        ctx.fillStyle = '#57534C';
        ctx.font = `500 24px ${MONO}`;
        ctx.fillText('DESLIZE PARA CONTINUAR →', 610, 1265);
      },
    },
    {
      filename: '03_Carrossel_02.png',
      w: 1080,
      h: 1350,
      draw: (ctx, w, h) => {
        fillBg(ctx, w, h, '#EAE5D9');
        drawBorder(ctx, w, h, '#D1CBBF');
        drawTag(ctx, 78, 84, '02 / 03 · PROPORÇÃO & ENCAIXE', '#2A4B3C');

        ctx.fillStyle = '#1C1B18';
        ctx.font = `600 72px ${SANS}`;
        ctx.fillText('A beleza repousa', 78, 250);
        ctx.fillText('exatamente na', 78, 336);
        ctx.font = `italic 400 82px ${SERIF}`;
        ctx.fillStyle = '#2A4B3C';
        ctx.fillText('utilidade.', 78, 430);

        // Continuation of the exact same horizontal peg rail at y=760!
        ctx.fillStyle = '#2B2925';
        ctx.fillRect(0, 760, w, 36);
        drawPeg(ctx, 320, 778, '#2A4B3C');
        drawPeg(ctx, 760, 778, '#B54426');

        // Hanging Shaker Clock / Geometric Circle
        ctx.strokeStyle = '#2B2925';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(540, 778);
        ctx.lineTo(540, 890);
        ctx.stroke();

        ctx.fillStyle = '#2A4B3C';
        ctx.beginPath();
        ctx.arc(540, 1035, 145, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F5F2EB';
        ctx.beginPath();
        ctx.arc(540, 1035, 102, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1C1B18';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(540, 1035);
        ctx.lineTo(540, 965);
        ctx.moveTo(540, 1035);
        ctx.lineTo(595, 1065);
        ctx.stroke();

        ctx.fillStyle = '#57534C';
        ctx.font = `500 24px ${MONO}`;
        ctx.fillText('CONTINUA →', 835, 1265);
      },
    },
    {
      filename: '04_Carrossel_03.png',
      w: 1080,
      h: 1350,
      draw: (ctx, w, h) => {
        fillBg(ctx, w, h, '#EAE5D9');
        drawBorder(ctx, w, h, '#D1CBBF');
        drawTag(ctx, 78, 84, '03 / 03 · ACABAMENTO INTEGRAL', '#B54426');

        ctx.fillStyle = '#1C1B18';
        ctx.font = `600 72px ${SANS}`;
        ctx.fillText('Ordem visível', 78, 250);
        ctx.fillText('em cada detalhe.', 78, 336);

        ctx.fillStyle = '#5C574F';
        ctx.font = `400 34px ${SANS}`;
        ctx.fillText('Visite a mostra completa com 42 peças', 78, 435);
        ctx.fillText('restauradas e oficinas abertas.', 78, 482);

        // End of continuous peg rail at y=760!
        ctx.fillStyle = '#2B2925';
        ctx.fillRect(0, 760, 880, 36);
        drawPeg(ctx, 260, 778, '#F5F2EB');
        drawPeg(ctx, 680, 778, '#B54426');

        // Clean Ticket Card
        ctx.fillStyle = '#1C1B18';
        ctx.fillRect(78, 910, 924, 280);
        ctx.fillStyle = '#F5F2EB';
        ctx.font = `600 44px ${SANS}`;
        ctx.fillText('Oficina Aberta · Sábados 10h', 130, 1020);
        ctx.fillStyle = '#D96543';
        ctx.font = `600 26px ${MONO}`;
        ctx.fillText('INSCRIÇÕES NO LINK DA BIO  ·  VAGAS LIMITADAS', 130, 1110);
      },
    },
    {
      filename: '05_Story-Convite_9x16.png',
      w: 1080,
      h: 1920,
      draw: (ctx, w, h) => {
        fillBg(ctx, w, h, '#B54426');
        drawGridLines(ctx, w, h, 'rgba(255,255,255,0.08)', 90);

        drawTag(ctx, 84, 140, 'STORIES · ABERTURA HOJE ÀS 19H', '#F5F2EB');

        ctx.fillStyle = '#F5F2EB';
        ctx.font = `600 112px ${SANS}`;
        ctx.fillText('Madeira,', 84, 370);
        ctx.fillText('Luz &', 84, 495);
        ctx.font = `italic 400 120px ${SERIF}`;
        ctx.fillText('Silêncio.', 84, 625);

        // Architectural Arch / Frame
        ctx.fillStyle = '#F5F2EB';
        ctx.fillRect(84, 760, 912, 820);

        ctx.fillStyle = '#1C1B18';
        ctx.fillRect(164, 840, 752, 480);

        // Ladderback chair minimalist geometric bars
        ctx.fillStyle = '#EAE5D9';
        for (let i = 0; i < 4; i++) {
          ctx.fillRect(340, 910 + i * 88, 400, 26);
        }
        ctx.fillRect(320, 880, 28, 400);
        ctx.fillRect(732, 880, 28, 400);

        ctx.fillStyle = '#1C1B18';
        ctx.font = `600 38px ${SANS}`;
        ctx.fillText('Galeria Norte · São Paulo', 164, 1415);
        ctx.fillStyle = '#6B665E';
        ctx.font = `500 26px ${MONO}`;
        ctx.fillText('TER A DOM · 10H ÀS 20H', 164, 1478);

        ctx.fillStyle = '#F5F2EB';
        ctx.font = `600 28px ${MONO}`;
        ctx.fillText('↑ ACESSE A PROGRAMAÇÃO COMPLETA', 215, 1765);
      },
    },
    {
      filename: '06_Story-Agenda_9x16.png',
      w: 1080,
      h: 1920,
      draw: (ctx, w, h) => {
        fillBg(ctx, w, h, '#233B30');
        drawTag(ctx, 84, 140, 'PROGRAMAÇÃO · CICLO DE PALESTRAS', '#E8DFCA');

        ctx.fillStyle = '#F5F2EB';
        ctx.font = `600 92px ${SANS}`;
        ctx.fillText('Encontros', 84, 340);
        ctx.font = `italic 400 96px ${SERIF}`;
        ctx.fillText('de Oficina', 84, 448);

        const talks = [
          ['18 NOV · 19H', 'Encaixes sem pregos: a geometria estrutural', 'Sala 01'],
          ['25 NOV · 19H', 'Da oficina Shaker ao design de interfaces', 'Auditório'],
          ['02 DEZ · 15H', 'Pigmentos minerais e acabamento natural', 'Ateliê Sul'],
        ];

        talks.forEach(([date, title, room], idx) => {
          const top = 620 + idx * 320;
          ctx.strokeStyle = 'rgba(245,242,235,0.25)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(84, top);
          ctx.lineTo(996, top);
          ctx.stroke();

          ctx.fillStyle = '#D98A5F';
          ctx.font = `600 26px ${MONO}`;
          ctx.fillText(`${date}   ·   ${room.toUpperCase()}`, 84, top + 58);

          ctx.fillStyle = '#F5F2EB';
          ctx.font = `500 42px ${SANS}`;
          wrapSimple(ctx, title, 84, top + 128, 880, 54);
        });

        ctx.fillStyle = '#F5F2EB';
        ctx.fillRect(84, 1660, 912, 110);
        ctx.fillStyle = '#233B30';
        ctx.font = `700 28px ${MONO}`;
        ctx.fillText('GARANTIR LUGAR GRATUITO →', 275, 1726);
      },
    },
    {
      filename: '07_Post-Quadrado_1x1.png',
      w: 1080,
      h: 1080,
      draw: (ctx, w, h) => {
        fillBg(ctx, w, h, '#FAF8F3');
        drawBorder(ctx, w, h, '#DCD7CB');

        // Crisp Bauhaus/Shaker Grid Quadrant
        ctx.strokeStyle = '#DCD7CB';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(540, 72);
        ctx.lineTo(540, 1008);
        ctx.moveTo(72, 540);
        ctx.lineTo(1008, 540);
        ctx.stroke();

        // Top-left text
        ctx.fillStyle = '#B54426';
        ctx.font = `700 24px ${MONO}`;
        ctx.fillText('CATÁLOGO IMPRESSO', 96, 132);
        ctx.fillStyle = '#1C1B18';
        ctx.font = `600 62px ${SANS}`;
        ctx.fillText('Caderno', 96, 240);
        ctx.fillText('Técnico', 96, 314);
        ctx.font = `italic 400 64px ${SERIF}`;
        ctx.fillText('Nº 04', 96, 392);

        // Top-right terracotta circle
        ctx.fillStyle = '#B54426';
        ctx.beginPath();
        ctx.arc(774, 306, 156, 0, Math.PI * 2);
        ctx.fill();

        // Bottom-left pine rectangle
        ctx.fillStyle = '#233B30';
        ctx.fillRect(96, 588, 396, 384);
        ctx.fillStyle = '#F5F2EB';
        ctx.font = `500 24px ${MONO}`;
        ctx.fillText('EDIÇÃO BILÍNGUE', 132, 916);

        // Bottom-right specs
        ctx.fillStyle = '#1C1B18';
        ctx.font = `500 32px ${SANS}`;
        ctx.fillText('240 páginas em papel', 588, 660);
        ctx.fillText('algodão 120g/m² com', 588, 706);
        ctx.fillText('costura aparente.', 588, 752);

        ctx.fillStyle = '#6B665E';
        ctx.font = `600 24px ${MONO}`;
        ctx.fillText('DISPONÍVEL NA LOJA', 588, 920);
      },
    },
    {
      filename: '08_Banner-Topo-Site_3x1.png',
      w: 1800,
      h: 600,
      draw: (ctx, w, h) => {
        fillBg(ctx, w, h, '#EFECE3');
        drawBorder(ctx, w, h, '#D5D0C3');

        // Left Accent Strip
        ctx.fillStyle = '#B54426';
        ctx.fillRect(0, 0, 36, h);

        drawTag(ctx, 108, 92, 'MÍDIA DISPLAY · HOMEPAGE BANNER', '#B54426');

        ctx.fillStyle = '#1C1B18';
        ctx.font = `600 76px ${SANS}`;
        ctx.fillText('Oficina Shaker · Temporada 2026', 108, 238);

        ctx.fillStyle = '#5C574F';
        ctx.font = `400 34px ${SANS}`;
        ctx.fillText('Design onde cada linha cumpre um propósito claro.', 108, 320);

        ctx.fillStyle = '#1C1B18';
        ctx.fillRect(108, 412, 340, 84);
        ctx.fillStyle = '#F5F2EB';
        ctx.font = `600 22px ${MONO}`;
        ctx.fillText('CONHECER A MOSTRA →', 148, 462);

        // Right Geometric Composition
        ctx.fillStyle = '#1C1B18';
        ctx.fillRect(1320, 84, 396, 432);
        ctx.fillStyle = '#D96543';
        ctx.beginPath();
        ctx.arc(1518, 300, 122, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#EFECE3';
        ctx.fillRect(1458, 288, 120, 24);
      },
    },
  ];

  const results = [];
  for (const spec of specs) {
    const canvas = document.createElement('canvas');
    canvas.width = spec.w;
    canvas.height = spec.h;
    const ctx = canvas.getContext('2d');
    spec.draw(ctx, spec.w, spec.h);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    const file = new File([blob], spec.filename, { type: 'image/png' });
    results.push(file);
  }
  return results;
}

function fillBg(ctx, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
}

function drawBorder(ctx, w, h, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);
}

function drawGridLines(ctx, w, h, color, step) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = step; x < w; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  for (let y = step; y < h; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();
}

function drawTag(ctx, x, y, text, color) {
  ctx.fillStyle = color;
  ctx.font = `700 22px ${MONO}`;
  ctx.fillText(text, x, y);
}

function drawPeg(ctx, x, y, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, 16, 0, Math.PI * 2);
  ctx.fill();
}

function wrapSimple(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '';
  let curY = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, curY);
      line = word;
      curY += lineH;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, curY);
}
