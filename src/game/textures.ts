/**
 * Texturas procedurais via Canvas2D (zero arquivos externos / zero erros 404).
 * Gera texturas de massinha com marcas de dedo, madeira, papel de parede,
 * tapete-pista, desenhos sinistros de giz de cera e rosto do monstro.
 */
import * as THREE from 'three';

function prepararTexturaCor(
  canvas: HTMLCanvasElement,
  anisotropia: number,
  repetirX = 1,
  repetirY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = repetirX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repetirY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.repeat.set(repetirX, repetirY);
  tex.anisotropy = anisotropia;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Mapa de relevo (bumpMap) imitando marcas de dedo em massinha de modelar.
 * Deve permanecer em espaço linear (sem SRGBColorSpace).
 */
export function criarTexturaMassinhaBump(anisotropia: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Leves ondulações e amassados suaves
  for (let i = 0; i < 42; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 14 + Math.random() * 28;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    const val = Math.random() > 0.5 ? 168 : 92;
    g.addColorStop(0, `rgba(${val},${val},${val},0.28)`);
    g.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Impressões digitais estilizadas (arcos concêntricos)
  ctx.strokeStyle = 'rgba(205,205,205,0.22)';
  ctx.lineWidth = 1.4;
  for (let p = 0; p < 6; p++) {
    const cx = Math.random() * size;
    const cy = Math.random() * size;
    const ang = Math.random() * Math.PI;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    for (let r = 6; r < 34; r += 4) {
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.75, r * 1.15, 0, -0.9, Math.PI + 0.9);
      ctx.stroke();
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropia;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Tábuas de madeira quente para o chão do Quarto do Johnny.
 */
export function criarTexturaPisoMadeira(anisotropia: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const cCor = document.createElement('canvas');
  cCor.width = size;
  cCor.height = size;
  const ctx = cCor.getContext('2d')!;

  const cBump = document.createElement('canvas');
  cBump.width = size;
  cBump.height = size;
  const btx = cBump.getContext('2d')!;

  ctx.fillStyle = '#8b5732';
  ctx.fillRect(0, 0, size, size);
  btx.fillStyle = '#808080';
  btx.fillRect(0, 0, size, size);

  const faixas = 8;
  const h = size / faixas;
  const tons = ['#955f38', '#86522d', '#9e673d', '#7c4b29', '#8e5a34'];

  for (let i = 0; i < faixas; i++) {
    const y = i * h;
    ctx.fillStyle = tons[i % tons.length];
    ctx.fillRect(0, y, size, h);

    // Veios horizontais da madeira
    for (let v = 0; v < 24; v++) {
      const vy = y + Math.random() * h;
      const alpha = 0.08 + Math.random() * 0.12;
      ctx.strokeStyle = v % 2 === 0 ? `rgba(55,30,14,${alpha})` : `rgba(190,132,84,${alpha * 0.7})`;
      ctx.lineWidth = 1 + Math.random() * 2;
      ctx.beginPath();
      ctx.moveTo(0, vy);
      for (let x = 0; x <= size; x += 64) {
        ctx.lineTo(x, vy + Math.sin(x * 0.02 + v) * 2.5);
      }
      ctx.stroke();

      btx.strokeStyle = `rgba(155,155,155,${alpha})`;
      btx.lineWidth = 1;
      btx.beginPath();
      btx.moveTo(0, vy);
      btx.lineTo(size, vy);
      btx.stroke();
    }

    // Emenda vertical alternada
    const emenda = ((i * 193) % size);
    ctx.fillStyle = 'rgba(32,18,10,0.68)';
    ctx.fillRect(emenda, y, 3, h);
    btx.fillStyle = '#202020';
    btx.fillRect(emenda, y, 3, h);

    // Friso horizontal entre tábuas
    ctx.fillStyle = 'rgba(30,16,8,0.72)';
    ctx.fillRect(0, y, size, 3);
    btx.fillStyle = '#181818';
    btx.fillRect(0, y, size, 3);
  }

  const bumpTex = new THREE.CanvasTexture(cBump);
  bumpTex.wrapS = THREE.RepeatWrapping;
  bumpTex.wrapT = THREE.RepeatWrapping;
  bumpTex.repeat.set(6.5, 5.5);
  bumpTex.anisotropy = anisotropia;

  return {
    map: prepararTexturaCor(cCor, anisotropia, 6.5, 5.5),
    bumpMap: bumpTex,
  };
}

/**
 * Papel de parede azul com nuvens (estilo quarto infantil noturno com leve desgaste).
 */
export function criarTexturaPapelParede(anisotropia: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#274c78');
  grad.addColorStop(0.55, '#336195');
  grad.addColorStop(1, '#26466d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Textura suave de papel
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(10,18,30,0.04)';
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }

  // Nuvens estilizadas originais (com leve aspecto nostálgico/sujo)
  const desenharNuvem = (cx: number, cy: number, s: number) => {
    ctx.fillStyle = 'rgba(222,230,238,0.88)';
    ctx.beginPath();
    ctx.arc(cx - 24 * s, cy + 6 * s, 18 * s, 0, Math.PI * 2);
    ctx.arc(cx, cy - 8 * s, 26 * s, 0, Math.PI * 2);
    ctx.arc(cx + 26 * s, cy + 4 * s, 20 * s, 0, Math.PI * 2);
    ctx.rect(cx - 28 * s, cy + 4 * s, 56 * s, 20 * s);
    ctx.fill();
  };

  desenharNuvem(92, 95, 1.0);
  desenharNuvem(348, 86, 0.9);
  desenharNuvem(224, 240, 1.05);
  desenharNuvem(450, 270, 0.8);
  desenharNuvem(90, 405, 0.95);
  desenharNuvem(338, 420, 1.0);

  // Rabiscos sutis de giz vermelho/preto escondidos na parede
  ctx.strokeStyle = 'rgba(18,16,24,0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(205, 228);
  ctx.lineTo(212, 235);
  ctx.moveTo(234, 226);
  ctx.lineTo(240, 234);
  ctx.stroke();

  return prepararTexturaCor(canvas, anisotropia, 4.5, 1.6);
}

/**
 * Tapete oval central estilo pista de brinquedo.
 */
export function criarTexturaTapetePista(anisotropia: number): THREE.CanvasTexture {
  const w = 512;
  const h = 320;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#264770';
  ctx.fillRect(0, 0, w, h);

  // Listras ovais estilo pista trançada
  const desenharOval = (rx: number, ry: number, cor: string) => {
    ctx.fillStyle = cor;
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  desenharOval(244, 148, '#284d7a');
  desenharOval(214, 124, '#7d98b8');
  desenharOval(174, 96, '#234269');
  desenharOval(140, 72, '#315d91');

  // Marcação tracejada suave de pista infantil
  ctx.strokeStyle = 'rgba(232,226,204,0.45)';
  ctx.lineWidth = 4;
  ctx.setLineDash([16, 14]);
  ctx.beginPath();
  ctx.ellipse(w / 2, h / 2, 194, 110, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Textura de tecido trançado
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(Math.random() * w, Math.random() * h, 3, 2);
  }

  return prepararTexturaCor(canvas, anisotropia, 1, 1);
}

/**
 * Colcha acolchoada da cama gigante do Johnny.
 */
export function criarTexturaColcha(anisotropia: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#733b1d';
  ctx.fillRect(0, 0, size, size);

  // Moldura central costurada
  ctx.fillStyle = '#995326';
  ctx.fillRect(46, 46, size - 92, size - 92);

  // Losangos de tecido em costura rústica
  const cores = ['#d49a47', '#b86f2d', '#4f2814'];
  for (let y = 74; y < size - 74; y += 72) {
    for (let x = 74; x < size - 74; x += 72) {
      ctx.fillStyle = cores[((x + y) / 72) % cores.length | 0];
      ctx.beginPath();
      ctx.moveTo(x, y - 28);
      ctx.lineTo(x + 28, y);
      ctx.lineTo(x, y + 28);
      ctx.lineTo(x - 28, y);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Pontinhos de costura
  ctx.strokeStyle = 'rgba(245,220,175,0.45)';
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 8]);
  ctx.strokeRect(46, 46, size - 92, size - 92);
  ctx.setLineDash([]);

  return prepararTexturaCor(canvas, anisotropia, 1, 1);
}

/**
 * Desenhos sinistros de giz de cera nas paredes (futuros portais "Entre Desenhos").
 */
export function criarTexturaDesenhoSinistro(
  anisotropia: number,
  variante: number,
): THREE.CanvasTexture {
  const w = 256;
  const h = 320;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Papel sulfite envelhecido
  ctx.fillStyle = '#e5dac3';
  ctx.fillRect(0, 0, w, h);

  // Bordas levemente sombreadas
  ctx.strokeStyle = '#998b70';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, w - 6, h - 6);

  // Fita adesiva amarela no topo
  ctx.fillStyle = 'rgba(222,198,125,0.75)';
  ctx.fillRect(w / 2 - 36, 4, 72, 18);

  const rabiscarLinha = (x1: number, y1: number, x2: number, y2: number, cor: string, esp: number) => {
    ctx.strokeStyle = cor;
    ctx.lineWidth = esp;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    const mx = (x1 + x2) / 2 + (Math.random() - 0.5) * 10;
    const my = (y1 + y2) / 2 + (Math.random() - 0.5) * 10;
    ctx.quadraticCurveTo(mx, my, x2, y2);
    ctx.stroke();
  };

  if (variante % 2 === 0) {
    // Figura alta rabiscada com olhos tortos e giz vermelho
    ctx.fillStyle = '#18141a';
    ctx.beginPath();
    ctx.ellipse(128, 175, 42, 76, 0.04, 0, Math.PI * 2);
    ctx.fill();
    // Cabeça e cartola torta
    ctx.fillRect(98, 52, 60, 44);
    ctx.fillRect(82, 92, 92, 12);
    // Braços compridos
    rabiscarLinha(90, 145, 36, 250, '#141016', 10);
    rabiscarLinha(164, 142, 222, 255, '#141016', 10);
    // Olhos esbugalhados
    ctx.fillStyle = '#f2ede4';
    ctx.beginPath();
    ctx.arc(112, 122, 11, 0, Math.PI * 2);
    ctx.arc(146, 126, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c81e24';
    ctx.beginPath();
    ctx.arc(114, 122, 4, 0, Math.PI * 2);
    ctx.arc(146, 127, 4, 0, Math.PI * 2);
    ctx.fill();
    // Sorriso rabiscado vermelho
    rabiscarLinha(102, 152, 154, 156, '#b81c22', 6);
    rabiscarLinha(106, 162, 150, 160, '#b81c22', 4);
  } else {
    // Espiral de olhos e riscos vermelhos ("ele está olhando")
    for (let r = 18; r < 96; r += 16) {
      ctx.strokeStyle = r % 32 === 0 ? '#a81c22' : '#1b161c';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.ellipse(128, 168, r, r * 1.15, (r * 0.1), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#b81c22';
    ctx.beginPath();
    ctx.arc(128, 168, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#120e14';
    ctx.beginPath();
    ctx.arc(128, 168, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rabiscos caóticos no rodapé
  for (let i = 0; i < 8; i++) {
    rabiscarLinha(
      34 + Math.random() * 180,
      270 + Math.random() * 24,
      40 + Math.random() * 180,
      280 + Math.random() * 22,
      i % 2 === 0 ? '#9e1c24' : '#1a151c',
      2.5,
    );
  }

  return prepararTexturaCor(canvas, anisotropia, 1, 1);
}

/**
 * Face de bloco de madeira ABC.
 */
export function criarTexturaBlocoABC(
  anisotropia: number,
  letra: string,
  corBorda: string,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#d8b683';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = corBorda;
  ctx.lineWidth = 22;
  ctx.strokeRect(18, 18, size - 36, size - 36);

  ctx.fillStyle = corBorda;
  ctx.font = 'bold 148px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letra, size / 2, size / 2 + 8);

  return prepararTexturaCor(canvas, anisotropia, 1, 1);
}

/**
 * Textura do corpo rabiscado de giz de cera preto e vermelho do monstro The Thing.
 */
export function criarTexturaMonstroRabisco(anisotropia: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#121014';
  ctx.fillRect(0, 0, size, size);

  // Traços agressivos de giz preto/cinza
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const len = 18 + Math.random() * 48;
    const ang = -Math.PI / 2 + (Math.random() - 0.5) * 0.6;
    const cor =
      i % 9 === 0
        ? 'rgba(186,28,36,0.68)'
        : i % 3 === 0
          ? 'rgba(65,58,68,0.42)'
          : 'rgba(8,6,10,0.9)';
    ctx.strokeStyle = cor;
    ctx.lineWidth = 1.5 + Math.random() * 3.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  return prepararTexturaCor(canvas, anisotropia, 1, 2);
}

/**
 * Rosto assustador e original do The Thing (traços de giz tremendo, olhos tortos e sorriso largo).
 */
export function criarTexturaRostoMonstro(anisotropia: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  // Mancha escura irregular do rosto
  ctx.fillStyle = '#0d0b0e';
  ctx.beginPath();
  ctx.ellipse(128, 128, 92, 110, -0.05, 0, Math.PI * 2);
  ctx.fill();

  // Contorno rabiscado branco-acinzentado (efeito giz)
  ctx.strokeStyle = 'rgba(218,214,224,0.85)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(128, 128, 86, 102, 0.04, 0, Math.PI * 2);
  ctx.stroke();

  // Órbitas cinzas tortas
  ctx.fillStyle = '#d8d4dc';
  ctx.beginPath();
  ctx.ellipse(88, 92, 28, 22, -0.15, 0, Math.PI * 2);
  ctx.ellipse(168, 98, 25, 20, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Pupilas minúsculas com aro vermelho
  ctx.fillStyle = '#d9262e';
  ctx.beginPath();
  ctx.arc(92, 92, 10, 0, Math.PI * 2);
  ctx.arc(164, 98, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#080608';
  ctx.beginPath();
  ctx.arc(93, 92, 4.5, 0, Math.PI * 2);
  ctx.arc(163, 98, 4, 0, Math.PI * 2);
  ctx.fill();

  // Sorriso enorme estilo giz rabiscado
  ctx.fillStyle = '#dcd7e0';
  ctx.beginPath();
  ctx.ellipse(128, 174, 62, 34, -0.04, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#120a0d';
  ctx.beginPath();
  ctx.ellipse(128, 174, 52, 24, -0.04, 0, Math.PI * 2);
  ctx.fill();

  // Dentes irregulares
  ctx.fillStyle = '#ede7df';
  for (let i = -3; i <= 3; i++) {
    const tx = 128 + i * 14;
    ctx.fillRect(tx - 5, 152, 9, 10);
    ctx.fillRect(tx - 4, 184, 8, 9);
  }

  // Riscos vermelhos ao redor da boca
  ctx.strokeStyle = '#c81e28';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(62, 168);
  ctx.lineTo(44, 180);
  ctx.moveTo(194, 166);
  ctx.lineTo(212, 152);
  ctx.stroke();

  return prepararTexturaCor(canvas, anisotropia, 1, 1);
}

/**
 * Sombra radial suave para apoiar bonecos e objetos no chão sem parecerem flutuando.
 */
export function criarTexturaSombraContato(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(6,8,14,0.68)');
  g.addColorStop(0.55, 'rgba(6,8,14,0.28)');
  g.addColorStop(1, 'rgba(6,8,14,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Textura do cone vermelho de visão do monstro no chão.
 */
export function criarTexturaConeVisao(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createLinearGradient(0, size, 0, 0);
  g.addColorStop(0, 'rgba(220, 32, 42, 0.42)');
  g.addColorStop(0.5, 'rgba(220, 32, 42, 0.22)');
  g.addColorStop(1, 'rgba(220, 32, 42, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
