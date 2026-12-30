/**
 * Navmesh leve e determinístico + A* com links de pulo, subida e túneis — Etapa 1
 *
 * Em vez de carregar WASM pesado no celular, este módulo gera uma malha de
 * navegação diretamente de OBSTACULOS_QUARTO (config.ts), diferenciando:
 * - 'andar': piso livre ou topo de móveis/andares da estante
 * - 'agachar': passagens baixas (túneis de rato, sob a cama/escrivaninha/mesinha)
 * - 'pular': transições verticais para subir/descer móveis escaláveis
 *
 * Também contém funções puras testáveis para decisão de prioridade por
 * personalidade, atraso de reação (0,2–0,8s), anti-travamento e anti-camping.
 */
import { GAME_CONFIG, type ObstaculoMapa } from './config';
import type { PersonagemId } from './catalog';
import type { PrioridadeBot, Vetor2D } from './types';

export type AcaoNoRota = 'andar' | 'agachar' | 'pular';

export interface PontoRota {
  x: number;
  y: number;
  z: number;
  acao: AcaoNoRota;
}

interface CelulaNav {
  ix: number;
  iz: number;
  x: number;
  z: number;
  bloqueadaMonstro: boolean;
  agachavelSobrev: boolean;
  alturaTopo: number; // maior superfície subível sob a célula
  bloqueadaAlta: boolean; // parede ou móvel não-subível
}

export class NavMeshQuarto {
  private readonly cell: number;
  private readonly cols: number;
  private readonly rows: number;
  private readonly minX: number;
  private readonly minZ: number;
  private readonly grid: CelulaNav[];
  private readonly obstaculos: ObstaculoMapa[];

  constructor(obstaculos: ObstaculoMapa[]) {
    this.obstaculos = obstaculos;
    this.cell = GAME_CONFIG.navmesh.tamanhoCelula;
    const { larguraX, comprimentoZ } = GAME_CONFIG.mapa;
    this.minX = -larguraX / 2;
    this.minZ = -comprimentoZ / 2;
    this.cols = Math.max(4, Math.floor(larguraX / this.cell));
    this.rows = Math.max(4, Math.floor(comprimentoZ / this.cell));
    this.grid = new Array(this.cols * this.rows);
    this.construir();
  }

  private idx(ix: number, iz: number): number {
    return iz * this.cols + ix;
  }

  private dentro(ix: number, iz: number): boolean {
    return ix >= 0 && ix < this.cols && iz >= 0 && iz < this.rows;
  }

  private mundoParaCelula(x: number, z: number): { ix: number; iz: number } {
    const ix = Math.max(0, Math.min(this.cols - 1, Math.floor((x - this.minX) / this.cell)));
    const iz = Math.max(0, Math.min(this.rows - 1, Math.floor((z - this.minZ) / this.cell)));
    return { ix, iz };
  }

  private construir(): void {
    const margem = GAME_CONFIG.navmesh.margemAgente;
    const altSurv = GAME_CONFIG.sobrevivente.alturaEmPe;
    const altSurvAg = GAME_CONFIG.sobrevivente.alturaAgachado;
    const altMonstro = 2.2;

    for (let iz = 0; iz < this.rows; iz++) {
      for (let ix = 0; ix < this.cols; ix++) {
        const x = this.minX + (ix + 0.5) * this.cell;
        const z = this.minZ + (iz + 0.5) * this.cell;
        const naBorda =
          ix === 0 || iz === 0 || ix === this.cols - 1 || iz === this.rows - 1;

        let bloqueadaAlta = naBorda;
        let bloqueadaMonstro = naBorda;
        let agachavelSobrev = false;
        let alturaTopo = 0;

        for (let i = 0; i < this.obstaculos.length; i++) {
          const ob = this.obstaculos[i];
          const hits =
            x >= ob.minX - margem &&
            x <= ob.maxX + margem &&
            z >= ob.minZ - margem &&
            z <= ob.maxZ + margem;
          if (!hits) continue;

          if (ob.subivel === false) {
            bloqueadaAlta = true;
            bloqueadaMonstro = true;
          } else {
            if (ob.alturaBase > 0) {
              // Teto suspenso (cama, escrivaninha, mesinha, túneis de rato!)
              if (ob.alturaBase < altMonstro) {
                bloqueadaMonstro = true;
              }
              if (ob.alturaBase >= altSurvAg + 0.08 && ob.alturaBase < altSurv + 0.05) {
                agachavelSobrev = true;
              }
            } else {
              // Sólido apoiado no chão (subível por pulo!)
              if (ob.alturaTopo > 0.45) {
                bloqueadaMonstro = true;
              }
              if (ob.alturaTopo > alturaTopo) {
                alturaTopo = ob.alturaTopo;
              }
            }
          }
        }

        this.grid[this.idx(ix, iz)] = {
          ix,
          iz,
          x,
          z,
          bloqueadaMonstro,
          agachavelSobrev,
          alturaTopo,
          bloqueadaAlta,
        };
      }
    }
  }

  public obterCelulaEm(x: number, z: number): CelulaNav {
    const { ix, iz } = this.mundoParaCelula(x, z);
    return this.grid[this.idx(ix, iz)];
  }

  /**
   * Retorna o ponto caminhável mais próximo (usado pelo sistema anti-travamento).
   */
  public encontrarPontoValidoMaisProximo(
    x: number,
    z: number,
    ehMonstro: boolean,
  ): Vetor2D {
    const origem = this.mundoParaCelula(x, z);
    let melhorIdx = -1;
    let melhorDist = Infinity;

    for (let r = 0; r <= 12; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
          const ix = origem.ix + dx;
          const iz = origem.iz + dz;
          if (!this.dentro(ix, iz)) continue;
          const iGrid = this.idx(ix, iz);
          const c = this.grid[iGrid];
          if (ehMonstro ? c.bloqueadaMonstro : c.bloqueadaAlta) continue;
          const d = Math.hypot(c.x - x, c.z - z);
          if (d < melhorDist) {
            melhorDist = d;
            melhorIdx = iGrid;
          }
        }
      }
      if (melhorIdx >= 0) {
        const m = this.grid[melhorIdx];
        return { x: m.x, z: m.z };
      }
    }

    return {
      x: GAME_CONFIG.spawn.sobrevivente.x,
      z: GAME_CONFIG.spawn.sobrevivente.z,
    };
  }

  /**
   * Verifica se há linha reta livre entre dois pontos no mesmo nível (corte de caminho).
   */
  private linhaLivre(ax: number, az: number, bx: number, bz: number, ehMonstro: boolean): boolean {
    const dist = Math.hypot(bx - ax, bz - az);
    const passos = Math.max(2, Math.ceil(dist / (this.cell * 0.65)));
    for (let i = 1; i < passos; i++) {
      const t = i / passos;
      const c = this.obterCelulaEm(ax + (bx - ax) * t, az + (bz - az) * t);
      if (ehMonstro) {
        if (c.bloqueadaMonstro) return false;
      } else {
        if (c.bloqueadaAlta || c.alturaTopo > GAME_CONFIG.navmesh.alturaDegrauAndar || c.agachavelSobrev) {
          return false;
        }
      }
    }
    return true;
  }

  /**
   * Busca rota A* com suporte a 8 direções, passagens baixas (túneis) e pulos.
   */
  public encontrarRota(
    inicio: { x: number; z: number; y?: number },
    fim: { x: number; z: number; y?: number },
    opcoes: {
      ehMonstro?: boolean;
      permitirPulo?: boolean;
      permitirAgachar?: boolean;
    } = {},
  ): PontoRota[] {
    const ehMonstro = Boolean(opcoes.ehMonstro);
    const permitirPulo = opcoes.permitirPulo ?? !ehMonstro;
    const permitirAgachar = opcoes.permitirAgachar ?? !ehMonstro;
    const cfgNav = GAME_CONFIG.navmesh;

    const iniVal = this.obterCelulaEm(inicio.x, inicio.z);
    const startPos = (ehMonstro ? iniVal.bloqueadaMonstro : iniVal.bloqueadaAlta)
      ? this.encontrarPontoValidoMaisProximo(inicio.x, inicio.z, ehMonstro)
      : { x: inicio.x, z: inicio.z };
    const endVal = this.obterCelulaEm(fim.x, fim.z);
    const endPos = (ehMonstro ? endVal.bloqueadaMonstro : endVal.bloqueadaAlta)
      ? this.encontrarPontoValidoMaisProximo(fim.x, fim.z, ehMonstro)
      : { x: fim.x, z: fim.z };

    const sCell = this.mundoParaCelula(startPos.x, startPos.z);
    const gCell = this.mundoParaCelula(endPos.x, endPos.z);
    const startIdx = this.idx(sCell.ix, sCell.iz);
    const goalIdx = this.idx(gCell.ix, gCell.iz);

    if (startIdx === goalIdx) {
      return [
        {
          x: endPos.x,
          y: fim.y ?? 0,
          z: endPos.z,
          acao: endVal.agachavelSobrev && permitirAgachar ? 'agachar' : 'andar',
        },
      ];
    }

    // Atalho direto se não houver nenhum obstáculo entre os dois pontos
    if (
      Math.hypot(endPos.x - startPos.x, endPos.z - startPos.z) <= GAME_CONFIG.monstro.raioCorteCaminho * 1.4 &&
      this.linhaLivre(startPos.x, startPos.z, endPos.x, endPos.z, ehMonstro)
    ) {
      return [{ x: endPos.x, y: fim.y ?? 0, z: endPos.z, acao: 'andar' }];
    }

    const total = this.cols * this.rows;
    const gScore = new Float32Array(total).fill(Infinity);
    const fScore = new Float32Array(total).fill(Infinity);
    const parent = new Int32Array(total).fill(-1);
    const closed = new Uint8Array(total);
    const inOpen = new Uint8Array(total);
    const open: number[] = [startIdx];

    gScore[startIdx] = 0;
    fScore[startIdx] = Math.hypot(gCell.ix - sCell.ix, gCell.iz - sCell.iz);
    inOpen[startIdx] = 1;

    const dirs = [
      [1, 0, 1.0],
      [-1, 0, 1.0],
      [0, 1, 1.0],
      [0, -1, 1.0],
      [1, 1, 1.414],
      [-1, 1, 1.414],
      [1, -1, 1.414],
      [-1, -1, 1.414],
    ];

    let iter = 0;
    let melhorNo = startIdx;
    let melhorH = fScore[startIdx];

    while (open.length > 0 && iter < cfgNav.maxIteracoesAStar) {
      iter++;
      let posMelhor = 0;
      let curr = open[0];
      let minF = fScore[curr];
      for (let i = 1; i < open.length; i++) {
        const cand = open[i];
        if (fScore[cand] < minF) {
          minF = fScore[cand];
          curr = cand;
          posMelhor = i;
        }
      }

      if (curr === goalIdx) {
        melhorNo = curr;
        break;
      }

      open.splice(posMelhor, 1);
      inOpen[curr] = 0;
      closed[curr] = 1;

      const cAtual = this.grid[curr];
      const hAtual = Math.hypot(gCell.ix - cAtual.ix, gCell.iz - cAtual.iz);
      if (hAtual < melhorH) {
        melhorH = hAtual;
        melhorNo = curr;
      }

      for (let d = 0; d < dirs.length; d++) {
        const nix = cAtual.ix + dirs[d][0];
        const niz = cAtual.iz + dirs[d][1];
        if (!this.dentro(nix, niz)) continue;
        const nIdx = this.idx(nix, niz);
        if (closed[nIdx]) continue;

        const cViz = this.grid[nIdx];
        if (ehMonstro) {
          if (cViz.bloqueadaMonstro) continue;
        } else {
          if (cViz.bloqueadaAlta) continue;
          if (cViz.agachavelSobrev && !permitirAgachar) continue;
        }

        // Evita cortar quina diagonal por dentro de parede
        if (dirs[d][0] !== 0 && dirs[d][1] !== 0) {
          const adj1 = this.grid[this.idx(cAtual.ix + dirs[d][0], cAtual.iz)];
          const adj2 = this.grid[this.idx(cAtual.ix, cAtual.iz + dirs[d][1])];
          if (ehMonstro ? adj1.bloqueadaMonstro || adj2.bloqueadaMonstro : adj1.bloqueadaAlta || adj2.bloqueadaAlta) {
            continue;
          }
        }

        const deltaAlt = cViz.alturaTopo - cAtual.alturaTopo;
        if (!ehMonstro && deltaAlt > cfgNav.alturaDegrauAndar) {
          if (!permitirPulo || deltaAlt > cfgNav.alturaMaxPulo) continue;
        }

        let multCusto: number = cfgNav.custoAndar;
        if (!ehMonstro && cViz.agachavelSobrev) multCusto = cfgNav.custoAgachar;
        else if (!ehMonstro && deltaAlt > cfgNav.alturaDegrauAndar) multCusto = cfgNav.custoPular;

        const tentG = gScore[curr] + dirs[d][2] * multCusto;
        if (tentG < gScore[nIdx]) {
          parent[nIdx] = curr;
          gScore[nIdx] = tentG;
          fScore[nIdx] = tentG + Math.hypot(gCell.ix - nix, gCell.iz - niz);
          if (!inOpen[nIdx]) {
            open.push(nIdx);
            inOpen[nIdx] = 1;
          }
        }
      }
    }

    // Reconstrói a rota do melhor nó alcançado até o início
    const caminhoBruto: CelulaNav[] = [];
    let p = melhorNo;
    while (p !== -1 && p !== startIdx) {
      caminhoBruto.push(this.grid[p]);
      p = parent[p];
    }
    caminhoBruto.reverse();

    if (caminhoBruto.length === 0) {
      return [{ x: endPos.x, y: fim.y ?? 0, z: endPos.z, acao: 'andar' }];
    }

    // Converte e simplifica pontos colineares redundantes
    const rota: PontoRota[] = [];
    let altAnt = inicio.y ?? 0;
    for (let i = 0; i < caminhoBruto.length; i++) {
      const c = caminhoBruto[i];
      let acao: AcaoNoRota = 'andar';
      if (!ehMonstro && c.agachavelSobrev) acao = 'agachar';
      else if (!ehMonstro && c.alturaTopo - altAnt > cfgNav.alturaDegrauAndar) acao = 'pular';
      altAnt = c.alturaTopo;

      const ehUltimo = i === caminhoBruto.length - 1;
      const prev = rota[rota.length - 1];
      if (
        !ehUltimo &&
        prev &&
        acao === 'andar' &&
        prev.acao === 'andar' &&
        this.linhaLivre(prev.x, prev.z, c.x, c.z, ehMonstro) &&
        Math.hypot(c.x - prev.x, c.z - prev.z) < 7.5
      ) {
        rota[rota.length - 1] = { x: c.x, y: c.alturaTopo, z: c.z, acao };
      } else {
        rota.push({ x: c.x, y: c.alturaTopo, z: c.z, acao });
      }
    }

    // Encerra exatamente na posição alvo se chegou ao objetivo
    if (melhorNo === goalIdx && rota.length > 0) {
      rota[rota.length - 1] = {
        x: endPos.x,
        y: fim.y ?? rota[rota.length - 1].y,
        z: endPos.z,
        acao: rota[rota.length - 1].acao,
      };
    }

    return rota;
  }
}

/**
 * Atraso humano aleatório de reação (0,2s a 0,8s configurável em config.ts).
 */
export function calcularAtrasoReacao(rng: () => number = Math.random): number {
  const { atrasoReacaoMin, atrasoReacaoMax } = GAME_CONFIG.ia;
  return atrasoReacaoMin + (atrasoReacaoMax - atrasoReacaoMin) * rng();
}

/**
 * Avaliação pura de prioridade para bots sobreviventes respeitando
 * personalidade (Claymond, Melissa, Harvey, Eddy) e situação da partida.
 */
export function escolherPrioridadeBot(params: {
  id: PersonagemId;
  distMonstro: number;
  johnnyAcordando: boolean;
  estaCarregandoPeca: boolean;
  temAliadoPresoSeguro: boolean;
  temAliadoFeridoSeguro: boolean;
  temPecaDisponivel: boolean;
  estadoVida: 'saudavel' | 'amassado';
  podeDistrair: boolean;
}): PrioridadeBot {
  const p = GAME_CONFIG.ia.personalidades[params.id];
  const cfg = GAME_CONFIG.ia;

  // Fuga imediata em pânico
  if (params.distMonstro < cfg.distanciaPanicoMonstro * p.fugir) {
    return 'fugir';
  }

  // Todos fogem quando Johnny está acordando e não há ameaça colada
  if (params.johnnyAcordando && params.distMonstro >= cfg.distanciaPanicoMonstro) {
    return 'escapar';
  }

  // Harvey provoca/distrai o monstro quando saudável e com recarga pronta
  if (
    params.podeDistrair &&
    params.estadoVida === 'saudavel' &&
    params.distMonstro < cfg.distanciaDistrairHarvey &&
    params.distMonstro >= cfg.distanciaPanicoMonstro &&
    p.distrair >= 1.2
  ) {
    return 'distrair';
  }

  // Esconder quando monstro está por perto (peso alto para Eddy!)
  if (
    params.distMonstro < cfg.distanciaEsconderMonstro &&
    !params.estaCarregandoPeca &&
    (params.id === 'eddy' || (p.esconder >= 1.1 && params.estadoVida === 'amassado'))
  ) {
    return 'esconder';
  }

  // Pontuação ponderada pelas personalidades
  const scores: Array<{ tipo: PrioridadeBot; nota: number }> = [
    { tipo: 'patrulhar', nota: 10 },
  ];

  if (params.temAliadoPresoSeguro) {
    scores.push({ tipo: 'resgatar', nota: 78 * p.resgatar });
  }
  if (params.temAliadoFeridoSeguro) {
    scores.push({ tipo: 'curar', nota: 52 * p.curar });
  }
  if (params.estaCarregandoPeca) {
    scores.push({ tipo: 'instalar', nota: 66 * p.instalar });
  } else if (params.temPecaDisponivel) {
    scores.push({ tipo: 'procurar', nota: 56 * p.procurar });
  }
  if (params.distMonstro < cfg.distanciaPerigoMonstro) {
    scores.push({ tipo: 'esconder', nota: 48 * p.esconder });
  }

  scores.sort((a, b) => b.nota - a.nota);
  return scores[0].tipo;
}

/**
 * Evita que o monstro acampe eternamente em cima de um abajur ocupado.
 */
export function deveSairDoCampAbajur(
  tempoPertoAbajur: number,
  perseguindoAlguem: boolean,
): boolean {
  if (perseguindoAlguem) return false;
  return tempoPertoAbajur >= GAME_CONFIG.monstro.tempoMaxCampAbajur;
}
