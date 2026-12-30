/**
 * Regras puras e matemática desacoplada da renderização 3D e do React.
 * Inclui colisões horizontais/verticais, checagem de teto baixo (impede
 * teleportar ao levantar embaixo da cama), fade de farelos de massinha,
 * visão do monstro, peças aleatórias, teste de habilidade e abajures.
 */
import { GAME_CONFIG, type ObstaculoMapa } from './config';
import { obterPersonagem, type LoadoutPartida, type VantagemMonstroId } from './catalog';
import type { EstadoIA, EstadoVida, PecaEstado, Vetor2D } from './types';

export interface ModificadoresSobrevivente {
  multVelocidade: number;
  multInstalacao: number;
  multCura: number;
  multPulo: number;
  multRuido: number;
  multSecagem: number;
  multZonaTeste: number;
  multVelTeste: number;
  temSegundaForma: boolean;
  temRolinho: boolean;
  temUltimaLasca: boolean;
  temOlhoBotao: boolean;
}

/**
 * Calcula todos os multiplicadores finais combinando personagem + até 2 vantagens.
 */
export function calcularModificadoresSobrevivente(
  loadout: LoadoutPartida,
  ultimoVivo = false,
): ModificadoresSobrevivente {
  const p = obterPersonagem(loadout.personagemId);
  const v = new Set(loadout.vantagens);
  const temUltima = v.has('ultima_lasca');

  return {
    multVelocidade: p.modVelocidade * (ultimoVivo && temUltima ? 1.18 : 1.0),
    multInstalacao: p.modInstalacao * (v.has('maos_artesao') ? 1.3 : 1.0),
    multCura: p.modCura * (v.has('amigo_fiel') ? 1.45 : 1.0),
    multPulo: p.modPulo,
    multRuido: p.modRuido * (v.has('pes_feltro') ? 0.6 : 1.0),
    multSecagem: v.has('endurecido') ? 0.7 : 1.0,
    multZonaTeste: p.modZonaTeste,
    multVelTeste: p.modVelTeste,
    temSegundaForma: v.has('segunda_forma'),
    temRolinho: v.has('rolinho'),
    temUltimaLasca: temUltima,
    temOlhoBotao: v.has('olho_botao'),
  };
}

/**
 * Regra oficial 1 vs 4:
 * 3 ou mais fugas = vitória dos sobreviventes; 2 = empate; 0 ou 1 = vitória do monstro.
 */
export function calcularResultado1v4(fugas: number): 'vitoria' | 'empate' | 'derrota_monstro' {
  if (fugas >= 3) return 'vitoria';
  if (fugas === 2) return 'empate';
  return 'derrota_monstro';
}

export interface ModificadoresMonstro {
  multDuracaoRastro: number;
  multRecuperacao: number;
  multDuracaoInvestida: number;
  multVelInvestida: number;
  temVigia: boolean;
}

/**
 * Combina até 2 vantagens do monstro (The Thing).
 */
export function calcularModificadoresMonstro(
  vantagens: VantagemMonstroId[],
): ModificadoresMonstro {
  const v = new Set(vantagens);
  return {
    multDuracaoRastro: v.has('faro_giz') ? 1.85 : 1.0,
    multRecuperacao: v.has('raiva_infantil') ? 0.72 : 1.0,
    multDuracaoInvestida: v.has('ponta_afiada') ? 1.48 : 1.0,
    multVelInvestida: v.has('ponta_afiada') ? 1.24 : 1.0,
    temVigia: v.has('vigia'),
  };
}

export function avancarCargaPesadelo(atual: number, dt: number): number {
  return limitar(atual + dt * GAME_CONFIG.monstroJogador.cargaPesadeloPorSeg, 0, 100);
}

export function proximoDesenhoParede(indiceAtual: number, total: number): number {
  if (total <= 0) return 0;
  return (indiceAtual + 1) % total;
}

export function limitar(valor: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, valor));
}

export function diferencaAngular(atual: number, alvo: number): number {
  let diff = (alvo - atual) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function calcularTensao(distancia: number): number {
  const { distanciaMaxima, distanciaCritica } = GAME_CONFIG.tensao;
  if (distancia >= distanciaMaxima) return 0;
  if (distancia <= distanciaCritica) return 1;
  const t = (distanciaMaxima - distancia) / (distanciaMaxima - distanciaCritica);
  return limitar(t * t * 0.65 + t * 0.35, 0, 1);
}

/**
 * Testa se um círculo XZ sobrepõe uma caixa AABB (com margem opcional).
 */
function circuloSobrepoeAABB(
  x: number,
  z: number,
  raio: number,
  ob: ObstaculoMapa,
): boolean {
  const maisProximoX = limitar(x, ob.minX, ob.maxX);
  const maisProximoZ = limitar(z, ob.minZ, ob.maxZ);
  const dx = x - maisProximoX;
  const dz = z - maisProximoZ;
  return dx * dx + dz * dz < raio * raio;
}

/**
 * Resolve colisão círculo-AABB com deslizamento suave pelas quinas.
 * Permite passar por baixo (agachado) E passar/andar por cima de obstáculos subíveis!
 */
export function resolverColisaoXZ(
  x: number,
  z: number,
  raio: number,
  alturaEntidade: number,
  obstaculos: ObstaculoMapa[],
  yAtual = 0,
): Vetor2D {
  let rx = x;
  let rz = z;

  const halfX = GAME_CONFIG.mapa.larguraX / 2 - GAME_CONFIG.mapa.margemParede - raio;
  const halfZ = GAME_CONFIG.mapa.comprimentoZ / 2 - GAME_CONFIG.mapa.margemParede - raio;
  const folgaTopo = GAME_CONFIG.sobrevivente.toleranciaSubida;

  // Duas passadas garantem deslizamento suave em cantos formados por 2 móveis
  for (let passo = 0; passo < 2; passo++) {
    for (let i = 0; i < obstaculos.length; i++) {
      const ob = obstaculos[i];
      // Se o boneco cabe inteiro por baixo (ex.: cama, escrivaninha, mesinha)
      if (ob.alturaBase > 0 && yAtual + alturaEntidade <= ob.alturaBase + 0.001) {
        continue;
      }
      // Se o boneco já está alto o bastante para subir/pular por cima do móvel
      if (ob.subivel !== false && yAtual >= ob.alturaTopo - folgaTopo) {
        continue;
      }

      const maisProximoX = limitar(rx, ob.minX, ob.maxX);
      const maisProximoZ = limitar(rz, ob.minZ, ob.maxZ);
      const dx = rx - maisProximoX;
      const dz = rz - maisProximoZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < raio * raio) {
        if (distSq > 0.000001) {
          const dist = Math.sqrt(distSq);
          const empurrao = raio - dist;
          rx += (dx / dist) * empurrao;
          rz += (dz / dist) * empurrao;
        } else {
          const penEsq = Math.abs(rx - ob.minX);
          const penDir = Math.abs(ob.maxX - rx);
          const penNorte = Math.abs(rz - ob.minZ);
          const penSul = Math.abs(ob.maxZ - rz);
          const menor = Math.min(penEsq, penDir, penNorte, penSul);
          if (menor === penEsq) rx = ob.minX - raio;
          else if (menor === penDir) rx = ob.maxX + raio;
          else if (menor === penNorte) rz = ob.minZ - raio;
          else rz = ob.maxZ + raio;
        }
      }
    }
  }

  rx = limitar(rx, -halfX, halfX);
  rz = limitar(rz, -halfZ, halfZ);

  return { x: rx, z: rz };
}

/**
 * Encontra a altura da superfície de apoio logo abaixo do boneco (chão = 0
 * ou topo de um móvel/brinquedo subível).
 */
export function obterAlturaChao(
  x: number,
  z: number,
  yAtual: number,
  raio: number,
  obstaculos: ObstaculoMapa[],
): number {
  let maiorAltura = 0;
  const folga = GAME_CONFIG.sobrevivente.toleranciaSubida;
  // Raio um pouco menor para evitar ficar "flutuando" na quina externa do móvel
  const raioApoio = raio * 0.72;

  for (let i = 0; i < obstaculos.length; i++) {
    const ob = obstaculos[i];
    if (ob.subivel === false) continue;
    if (ob.alturaTopo <= yAtual + folga && ob.alturaTopo > maiorAltura) {
      if (circuloSobrepoeAABB(x, z, raioApoio, ob)) {
        maiorAltura = ob.alturaTopo;
      }
    }
  }

  return maiorAltura;
}

/**
 * Encontra o teto mais baixo acima da cabeça do boneco (ex.: estrado da cama,
 * tampo da escrivaninha ou da mesinha). Retorna Infinity se estiver a céu aberto.
 */
export function obterTetoAcima(
  x: number,
  z: number,
  yAtual: number,
  raio: number,
  obstaculos: ObstaculoMapa[],
): number {
  let menorTeto = Infinity;
  const raioCheck = raio * 0.85;

  for (let i = 0; i < obstaculos.length; i++) {
    const ob = obstaculos[i];
    if (ob.alturaBase <= 0) continue;
    if (ob.alturaBase >= yAtual + 0.1 && ob.alturaBase < menorTeto) {
      if (circuloSobrepoeAABB(x, z, raioCheck, ob)) {
        menorTeto = ob.alturaBase;
      }
    }
  }

  return menorTeto;
}

/**
 * Impede levantar embaixo da cama/escrivaninha/mesinha, evitando o bug
 * de teleporte para fora do móvel!
 */
export function podeLevantar(
  x: number,
  z: number,
  yAtual: number,
  raio: number,
  alturaEmPe: number,
  obstaculos: ObstaculoMapa[],
): boolean {
  const teto = obterTetoAcima(x, z, yAtual, raio, obstaculos);
  return yAtual + alturaEmPe <= teto;
}

/**
 * Escala visual de um farelo de massinha conforme seu tempo de vida restante.
 * Mantém tamanho cheio até os últimos segundos e depois encolhe até 0.
 */
export function calcularEscalaFarelo(vidaRestante: number, duracaoFade: number): number {
  if (vidaRestante <= 0) return 0;
  if (duracaoFade <= 0 || vidaRestante >= duracaoFade) return 1;
  return limitar(vidaRestante / duracaoFade, 0, 1);
}

/**
 * Verifica se o boneco está agachado EMBAIXO de um esconderijo (e não em cima!).
 */
export function verificarEscondido(
  x: number,
  z: number,
  agachado: boolean,
  obstaculos: ObstaculoMapa[],
  yAtual = 0,
): { escondido: boolean; nomeArea: string } {
  if (!agachado) return { escondido: false, nomeArea: '' };
  for (let i = 0; i < obstaculos.length; i++) {
    const ob = obstaculos[i];
    if (!ob.permiteEsconder) continue;
    if (yAtual >= ob.alturaBase) continue;
    if (x >= ob.minX && x <= ob.maxX && z >= ob.minZ && z <= ob.maxZ) {
      return { escondido: true, nomeArea: `Embaixo de ${ob.nome}` };
    }
  }
  return { escondido: false, nomeArea: '' };
}

export function segmentoCruzaAABB(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  ob: ObstaculoMapa,
): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  let tMin = 0;
  let tMax = 1;

  if (Math.abs(dx) < 1e-8) {
    if (ax < ob.minX || ax > ob.maxX) return false;
  } else {
    const inv = 1 / dx;
    let t1 = (ob.minX - ax) * inv;
    let t2 = (ob.maxX - ax) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  if (Math.abs(dz) < 1e-8) {
    if (az < ob.minZ || az > ob.maxZ) return false;
  } else {
    const inv = 1 / dz;
    let t1 = (ob.minZ - az) * inv;
    let t2 = (ob.maxZ - az) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  return true;
}

export function monstroPercebeSobrevivente(params: {
  mx: number;
  mz: number;
  mYaw: number;
  sx: number;
  sz: number;
  agachado: boolean;
  escondido: boolean;
  seMovendo: boolean;
  obstaculos: ObstaculoMapa[];
  multiplicadorRuido?: number;
  disfarcado?: boolean;
}): { percebe: boolean; distancia: number; porVisao: boolean } {
  const {
    mx,
    mz,
    mYaw,
    sx,
    sz,
    agachado,
    escondido,
    seMovendo,
    obstaculos,
    multiplicadorRuido = 1,
    disfarcado = false,
  } = params;
  const dx = sx - mx;
  const dz = sz - mz;
  const distancia = Math.hypot(dx, dz);

  // Disfarce do Eddy ("Remodelar"): se ficar parado vira brinquedo e passa despercebido!
  if (disfarcado && !seMovendo && distancia > 1.8) {
    return { percebe: false, distancia, porVisao: false };
  }

  const alcanceAudicaoBase = agachado
    ? GAME_CONFIG.monstro.distanciaAudicaoAgachado
    : GAME_CONFIG.monstro.distanciaAudicao;
  const alcanceAudicao = alcanceAudicaoBase * multiplicadorRuido;

  if (!escondido && seMovendo && distancia <= alcanceAudicao) {
    return { percebe: true, distancia, porVisao: false };
  }

  if (escondido && distancia > 2.2) {
    return { percebe: false, distancia, porVisao: false };
  }

  if (distancia > GAME_CONFIG.monstro.distanciaVisao) {
    return { percebe: false, distancia, porVisao: false };
  }

  const anguloParaAlvo = Math.atan2(dx, dz);
  const diff = Math.abs(diferencaAngular(mYaw, anguloParaAlvo));
  const meiaAbertura = ((GAME_CONFIG.monstro.anguloVisaoGraus / 2) * Math.PI) / 180;

  if (diff > meiaAbertura) {
    return { percebe: false, distancia, porVisao: false };
  }

  for (let i = 0; i < obstaculos.length; i++) {
    const ob = obstaculos[i];
    if (!ob.bloqueiaVisao) continue;
    if (segmentoCruzaAABB(mx, mz, sx, sz, ob)) {
      return { percebe: false, distancia, porVisao: false };
    }
  }

  return { percebe: true, distancia, porVisao: true };
}

export function aplicarDanoSobrevivente(estadoAtual: EstadoVida): EstadoVida {
  if (estadoAtual === 'saudavel') return 'amassado';
  if (estadoAtual === 'amassado') return 'achatado';
  return estadoAtual;
}

export function atualizarEstadoIA(params: {
  estadoAtual: EstadoIA;
  percebeAlvo: boolean;
  distanciaAlvo: number;
  timerEstado: number;
  timerSemVisao: number;
  chegouNoAlvo: boolean;
}): EstadoIA {
  const { estadoAtual, percebeAlvo, distanciaAlvo, timerEstado, timerSemVisao, chegouNoAlvo } = params;

  if (estadoAtual === 'carregando' || estadoAtual === 'atordoado') {
    return estadoAtual;
  }

  if (estadoAtual === 'preparando_ataque') {
    if (timerEstado >= GAME_CONFIG.monstro.tempoPreparacaoAtaque) {
      return 'recuperacao';
    }
    return 'preparando_ataque';
  }

  if (estadoAtual === 'recuperacao') {
    if (timerEstado >= GAME_CONFIG.monstro.tempoRecuperacaoAtaque) {
      return percebeAlvo ? 'perseguicao' : 'investigando';
    }
    return 'recuperacao';
  }

  if (percebeAlvo) {
    if (distanciaAlvo <= GAME_CONFIG.monstro.alcanceAtaque) {
      return 'preparando_ataque';
    }
    return 'perseguicao';
  }

  if (estadoAtual === 'perseguicao') {
    if (timerSemVisao >= GAME_CONFIG.monstro.tempoPerdaVisao || chegouNoAlvo) {
      return 'investigando';
    }
    return 'perseguicao';
  }

  if (estadoAtual === 'investigando') {
    if (chegouNoAlvo || timerEstado >= 3.2) {
      return 'patrulha';
    }
    return 'investigando';
  }

  return 'patrulha';
}

/**
 * Sorteia 6 locais distintos (incluindo pontos elevados!) para as peças do carrinho.
 */
export function sortearPecasMapa(rng: () => number = Math.random): PecaEstado[] {
  const pontos = [...GAME_CONFIG.pontosSpawnPecas];
  for (let i = pontos.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pontos[i], pontos[j]] = [pontos[j], pontos[i]];
  }
  return GAME_CONFIG.pecasCatalogo.map((peca, idx) => ({
    id: peca.id,
    nome: peca.nome,
    cor: peca.cor,
    x: pontos[idx].x,
    y: pontos[idx].y ?? 0,
    z: pontos[idx].z,
    estado: 'chao',
  }));
}

export function verificarAcertoTesteHabilidade(
  progresso: number,
  zonaInicio: number,
  zonaFim: number,
): boolean {
  return progresso >= zonaInicio && progresso <= zonaFim;
}

export function encontrarAbajurMaisProximo(x: number, z: number): (typeof GAME_CONFIG.abajuresSecagem)[number] {
  let melhor: (typeof GAME_CONFIG.abajuresSecagem)[number] = GAME_CONFIG.abajuresSecagem[0];
  let melhorDist = Infinity;
  for (const ab of GAME_CONFIG.abajuresSecagem) {
    const d = Math.hypot(ab.x - x, ab.z - z);
    if (d < melhorDist) {
      melhorDist = d;
      melhor = ab;
    }
  }
  return melhor;
}

export function avancarBarraSecagem(atual: number, dt: number, multVelocidade = 1): number {
  return limitar(atual + (dt * multVelocidade) / GAME_CONFIG.captura.tempoSecagemTotal, 0, 1);
}

export function obterNomeArea(x: number, z: number, escondido: boolean, yAtual = 0): string {
  if (escondido) {
    if (x < -39.8 && z > -9 && z < 14.5) return 'Túnel de Rato Oeste';
    if (x > 39.8 && z > -9 && z < 12.5) return 'Túnel de Rato Leste';
    if (z < -33.8 && x > 14 && x < 30) return 'Túnel de Rato Norte';
    if (x < -19 && z > 4 && z < 25) return 'Área Escura sob a Cama';
    if (x > 24 && z < -12) return 'Embaixo da Escrivaninha';
    if (x > 11 && x < 18 && z < -12) return 'Embaixo da Mesinha';
    return 'Ponte de Blocos';
  }
  if (yAtual >= 2.0) {
    if (x < -19 && z > 4 && z < 25) return 'Em cima da Cama';
    if (x > 24 && z < -12) return 'Em cima da Escrivaninha';
    if (Math.abs(x) < 13 && z < -29) return 'Estante (Andares Altos)';
    if (x > 19 && z > 7 && z < 31) return 'Muralha do Baú';
  }
  if (yAtual >= 1.0 && Math.abs(x) < 14 && z < -29) return 'Estante (1º Andar)';
  if (x < -21 && z < -9.5) return 'Labirinto do Guarda-roupa';
  if (x < -39.8 && z > -9 && z < 14.5) return 'Túnel de Rato Oeste';
  if (x > 39.8 && z > -9 && z < 12.5) return 'Túnel de Rato Leste';
  if (z < -33.8 && x > 14 && x < 30) return 'Túnel de Rato Norte';
  if (Math.abs(x) < 17 && z < -24) return 'Estante de Vários Andares';
  if (x > 20 && z < -9) return 'Escrivaninha do Johnny';
  if (x > 19 && z > 7 && z < 31) return 'Cemitério no Baú';
  if (x < -19 && z > 3.5 && z < 26) return 'Área da Cama';
  if (Math.hypot(x - GAME_CONFIG.spawn.carro.x, z - GAME_CONFIG.spawn.carro.z) < 6.0) return 'Carrinho de Fuga';
  if (Math.abs(x) < 13 && z > -12 && z < 6) return 'Cidade de Blocos';
  if (Math.abs(x) < 14 && z >= 6 && z < 24) return 'Tapete-pista';
  return 'Quarto do Johnny';
}
