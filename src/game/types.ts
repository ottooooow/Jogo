/**
 * Tipos compartilhados do jogo — Pesadelo de Massinha (Fase 3: 1 vs 4 completo)
 */
import type { ObjetoId, PersonagemId } from './catalog';

export type FaseTela = 'title' | 'playing' | 'paused' | 'gameover';

export type ModoCamera = 'survivor3p' | 'monster1p';

/**
 * Estados de vida do boneco de massinha:
 * saudavel -> amassado -> achatado -> preso (no abajur) -> escapou / eliminado
 */
export type EstadoVida = 'saudavel' | 'amassado' | 'achatado' | 'preso' | 'escapou' | 'eliminado';

export type EstadoIA =
  | 'patrulha'
  | 'perseguicao'
  | 'preparando_ataque'
  | 'recuperacao'
  | 'investigando'
  | 'carregando'
  | 'atordoado';

export interface PreferenciasHud {
  escalaBotoes: number;
  opacidadeHud: number;
  sensibilidadeCamera: number;
}

export interface PecaEstado {
  id: string;
  nome: string;
  cor: string;
  x: number;
  y: number;
  z: number;
  estado: 'chao' | 'carregada' | 'instalada';
}

export interface TesteHabilidadeHud {
  ativo: boolean;
  progresso: number;
  zonaInicio: number;
  zonaFim: number;
}

export interface AcaoContextualHud {
  tipo: 'nenhuma' | 'pegar' | 'instalar' | 'escapar' | 'soltar_abajur' | 'resgatar' | 'curar' | 'buraco_rato' | 'carregar' | 'pendurar';
  rotulo: string;
  progresso: number;
}

export interface RetratoSobreviventeHud {
  id: string;
  personagemId: PersonagemId;
  nome: string;
  ehJogador: boolean;
  estadoVida: EstadoVida;
  capturas: number;
  barraSecagem: number;
  corMacacao: string;
  corTouca: string;
  corPele: string;
  levandoPeca: boolean;
}

export interface MarcadorPecaHud {
  id: string;
  nome: string;
  cor: string;
  telaX: number; // 0..1 porcentagem na tela
  telaY: number; // 0..1
  distancia: number;
}

export type ResultadoPartida =
  | 'vitoria'
  | 'vitoria_monstro'
  | 'empate'
  | 'derrota_monstro'
  | 'derrota_sobreviventes'
  | 'derrota_ressecado'
  | 'derrota_capturas'
  | 'derrota_tempo'
  | null;

export type PrioridadeBot =
  | 'fugir'
  | 'esconder'
  | 'resgatar'
  | 'curar'
  | 'procurar'
  | 'instalar'
  | 'distrair'
  | 'escapar'
  | 'patrulhar';

export interface InfoDebugBot {
  id: PersonagemId;
  nome: string;
  personalidade: string;
  prioridade: PrioridadeBot;
  estadoVida: EstadoVida;
  alvoDesc: string;
  nosRota: number;
  tempoTravado: number;
  reagindo: boolean;
  agachado: boolean;
}

export interface InfoDebugMonstro {
  estadoIA: EstadoIA;
  alvoDesc: string;
  nosRota: number;
  tempoCampAbajur: number;
  antiCampAtivo: boolean;
  memoriaRestante: number;
  ouvindoBarulho: boolean;
}

export interface SnapshotHud {
  papel: 'sobrevivente' | 'monstro';
  estadoVida: EstadoVida;
  personagemId: PersonagemId;
  personagemNome: string;
  ativaNome: string;
  ativaRecargaRestante: number;
  ativaRecargaTotal: number;
  ativaAtiva: boolean;
  disfarcado: boolean;
  objetoId: ObjetoId;
  objetoNome: string;
  objetoUsos: number;
  objetoUsosMax: number;
  agachado: boolean;
  escondido: boolean;
  tetoBaixo: boolean;
  noAr: boolean;
  modoCamera: ModoCamera;
  estadoIA: EstadoIA;
  tensao: number;
  distanciaMonstro: number;
  olhoBotaoDistancia: number | null; // mostra distância do monstro se vantagem ativa perto de abajur ocupado
  tempoSobrevivido: number;
  melhorTempo: number;
  golpesRecebidos: number;
  capturas: number;
  barraSecagem: number;
  abajurAtualNome: string;
  pecasInstaladas: number;
  totalPecas: number;
  pecaCarregadaNome: string | null;
  pecaCarregadaCor: string | null;
  johnnyAcordando: boolean;
  buracoRatoAberto: boolean;
  tempoFugaRestante: number;
  areaAtual: string;
  mutado: boolean;
  acaoContexto: AcaoContextualHud;
  testeHabilidade: TesteHabilidadeHud;
  retratos: RetratoSobreviventeHud[];
  marcadoresPecas: MarcadorPecaHud[];
  avisoAlerta: string | null;
  fugasTotal: number;
  // Estado exclusivo do modo Monstro (The Thing)
  monstroCargaInvestida: number; // 0..1 enquanto segura ataque
  monstroRecuperando: boolean;
  monstroCarregandoNome: string | null;
  rabiscoRecarga: number;
  rabiscoRecargaTotal: number;
  rabiscosAtivos: number;
  teleporteRecarga: number;
  teleporteRecargaTotal: number;
  pesadeloCarga: number; // 0..100
  pesadeloAtivo: boolean;
  eliminadosTotal: number;
  // Etapa 1: Depuração visual da IA (linhas de rota + estado)
  debugIA: boolean;
  debugBots: InfoDebugBot[];
  debugMonstro: InfoDebugMonstro;
  resultado: ResultadoPartida;
}

export interface Vetor2D {
  x: number;
  z: number;
}
