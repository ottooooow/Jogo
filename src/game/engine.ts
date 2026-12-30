/**
 * Motor principal da Fase 3 — Pesadelo de Massinha (1 vs 4 completo!)
 *
 * Recursos integrados:
 * - 4 sobreviventes jogáveis (Claymond, Melissa, Harvey, Eddy) + 3 bots aliados
 * - 8 vantagens combináveis (até 2 por partida) + 6 objetos com usos limitados
 * - Resgate e cura de aliados, instalação cooperativa de peças no carrinho
 * - Buraco de rato como fuga alternativa quando resta apenas 1 vivo
 * - Correções preservadas: iluminação noturna escura, movimentação fluida,
 *   mapa expandido 44x38m, plataformas escaláveis, farelos com fade curto e
 *   bloqueio de levantar sob teto baixo (anti-teleporte).
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AudioPesadelo } from './audio';
import {
  LOADOUT_PADRAO,
  PERSONAGENS,
  obterObjeto,
  obterPersonagem,
  type LoadoutPartida,
  type PersonagemId,
} from './catalog';
import { GAME_CONFIG, OBSTACULOS_QUARTO } from './config';
import {
  aplicarDanoSobrevivente,
  atualizarEstadoIA,
  avancarBarraSecagem,
  avancarCargaPesadelo,
  calcularEscalaFarelo,
  calcularModificadoresMonstro,
  calcularModificadoresSobrevivente,
  calcularResultado1v4,
  calcularTensao,
  diferencaAngular,
  encontrarAbajurMaisProximo,
  limitar,
  monstroPercebeSobrevivente,
  obterAlturaChao,
  obterNomeArea,
  obterTetoAcima,
  podeLevantar,
  proximoDesenhoParede,
  resolverColisaoXZ,
  sortearPecasMapa,
  verificarAcertoTesteHabilidade,
  verificarEscondido,
} from './rules';
import {
  NavMeshQuarto,
  calcularAtrasoReacao,
  deveSairDoCampAbajur,
  escolherPrioridadeBot,
  type PontoRota,
} from './navmesh';
import { construirCenaQuarto, type CenaQuartoConstruida } from './sceneBuilder';
import type {
  AcaoContextualHud,
  EstadoIA,
  EstadoVida,
  FaseTela,
  InfoDebugBot,
  InfoDebugMonstro,
  MarcadorPecaHud,
  ModoCamera,
  PecaEstado,
  PrioridadeBot,
  ResultadoPartida,
  RetratoSobreviventeHud,
  SnapshotHud,
  TesteHabilidadeHud,
  Vetor2D,
} from './types';

function detectarSoftwareGl(): boolean {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

const STORAGE_BEST_KEY = 'pesadelo_massinha_melhor_tempo';

export interface InputVirtual {
  moverX: number;
  moverY: number;
}

interface AtorBot {
  id: PersonagemId;
  nome: string;
  pos: THREE.Vector3;
  velY: number;
  yaw: number;
  estadoVida: EstadoVida;
  agachado: boolean;
  capturas: number;
  barraSecagem: number;
  abajurAlvo: (typeof GAME_CONFIG.abajuresSecagem)[number];
  pecaId: string | null;
  progressoCarro: number;
  timerInvuln: number;
  distanciaPassos: number;
  alvoWander: Vetor2D;
  timerWander: number;
  presoRabisco: number;
  timerFarelo: number;
  // Etapa 1: IA avançada, NavMesh, coordenação & anti-travamento
  prioridade: PrioridadeBot;
  alvoDesc: string;
  rota: PontoRota[];
  timerReplanejar: number;
  timerReacao: number;
  timerHesitacao: number;
  timerTravado: number;
  tentativasDestravar: number;
  timerContorno: number;
  dirContorno: number;
  ultimaPosCheck: Vetor2D;
  pecaReservadaId: string | null;
  resgateReservadoId: PersonagemId | null;
  curaReservadaId: PersonagemId | null;
  esconderijoAtual: Vetor2D | null;
  timerEsconder: number;
  cooldownDistrair: number;
  timerAvisoBot: number;
}

interface ArmadilhaAtiva {
  tipo: 'bolinha_gude' | 'cola_bastao' | 'caixinha_musica';
  x: number;
  z: number;
  tempoRestante: number;
}

export class EnginePesadelo {
  private readonly container: HTMLElement;
  private readonly onSnapshot: (snap: SnapshotHud) => void;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly cena: CenaQuartoConstruida;
  private readonly navMesh = new NavMeshQuarto(OBSTACULOS_QUARTO);
  private readonly audio = new AudioPesadelo();
  private readonly isSoftwareGl: boolean;
  private readonly luzJogador: THREE.PointLight;
  private debugIA = false;

  private frameId = 0;
  private destruido = false;
  private ultimoTempo = 0;
  private tempoTotal = 0;
  private timerHud = 0;

  // Estado geral & loadout
  private fase: FaseTela = 'title';
  private modoCamera: ModoCamera = 'survivor3p';
  private sensibilidadeCamera: number = GAME_CONFIG.hudPadrao.sensibilidadeCamera;
  private resultado: ResultadoPartida = null;
  private loadout: LoadoutPartida = { ...LOADOUT_PADRAO, vantagens: [...LOADOUT_PADRAO.vantagens] };

  // Jogador
  private sPos = new THREE.Vector3(GAME_CONFIG.spawn.sobrevivente.x, 0, GAME_CONFIG.spawn.sobrevivente.z);
  private sVel = new THREE.Vector3();
  private sYaw = GAME_CONFIG.spawn.sobrevivente.yaw;
  private estadoVida: EstadoVida = 'saudavel';
  private agachado = false;
  private escondido = false;
  private tetoBaixo = false;
  private chaoAtual = 0;
  private golpesRecebidos = 0;
  private capturas = 0;
  private barraSecagem = 0;
  private abajurAlvo: (typeof GAME_CONFIG.abajuresSecagem)[number] = GAME_CONFIG.abajuresSecagem[0];
  private progressoSoltarAbajur = 0;
  private usouSegundaForma = false;
  private timerInvulneravel = 0;
  private timerImpulsoDano = 0;
  private timerHitstop = 0;
  private timerCoyote = 0;
  private timerBufferPulo = 0;
  private tempoSobrevivido = 0;
  private melhorTempo = 0;
  private distanciaPassos = 0;
  private fasePassoAudio = 0;
  private escalaSquashX = 1;
  private escalaSquashY = 1;

  // Habilidade ativa & objeto (Fase 3)
  private ativaRecargaRestante = 0;
  private timerLupa = 0;
  private timerRemodelar = 0;
  private objetoUsos = 2;
  private armadilhaAtiva: ArmadilhaAtiva | null = null;
  private interagindoAliadoId: PersonagemId | null = null;
  private progressoAliado = 0;

  // Bots aliados (os outros 3 bonecos)
  private bots: AtorBot[] = [];

  // Farelos de massinha com fade rápido
  private timerFarelo = 0;
  private indiceFarelo = 0;
  private readonly farelos: Array<{ x: number; y: number; z: number; vidaRestante: number }> =
    Array.from({ length: 48 }, () => ({ x: 0, y: 0, z: 0, vidaRestante: 0 }));
  private readonly _fareloMatrix = new THREE.Matrix4();
  private readonly _fareloPos = new THREE.Vector3();
  private readonly _fareloQuat = new THREE.Quaternion();
  private readonly _fareloScale = new THREE.Vector3();

  // Peças, carrinho e buraco de rato
  private pecas: PecaEstado[] = [];
  private pecaCarregadaId: string | null = null;
  private instalandoPeca = false;
  private progressoInstalacao = 0;
  private johnnyAcordando = false;
  private buracoRatoAberto = false;
  private tempoFugaRestante: number = GAME_CONFIG.objetivo.tempoFugaSegundos;

  // Teste de habilidade
  private testeHabilidade: TesteHabilidadeHud = {
    ativo: false,
    progresso: 0,
    zonaInicio: 0.45,
    zonaFim: 0.65,
  };
  private timerProximoTeste: number = GAME_CONFIG.objetivo.intervaloTesteHabilidade;

  // Avisos rápidos
  private avisoAlerta: string | null = null;
  private timerAviso = 0;

  // Câmera
  private camYaw = 0;
  private camPitch = 0.14;
  private camPosAtual = new THREE.Vector3();
  private camAlvoAtual = new THREE.Vector3();
  private traumaCamera = 0;

  // Monstro bot (The Thing)
  private mPos = new THREE.Vector3(GAME_CONFIG.spawn.monstro.x, 0, GAME_CONFIG.spawn.monstro.z);
  private mYaw: number = GAME_CONFIG.spawn.monstro.yaw;
  private estadoIA: EstadoIA = 'patrulha';
  private carregandoId: PersonagemId | null = null; // null = carregando ninguém; pode ser jogador ou bot
  private timerAtordoado = 0;
  private waypointAtual = 1;
  private timerEstadoIA = 0;
  private timerSemVisao = 0;
  private timerPausaPatrulha = 0;
  private ultimoAlvoConhecido: Vetor2D = {
    x: GAME_CONFIG.waypointsPatrulha[1].x,
    z: GAME_CONFIG.waypointsPatrulha[1].z,
  };
  private alvoPerseguicaoId: PersonagemId | null = null;
  private golpeAplicadoNesteAtaque = false;
  private tensaoSuave = 0;
  private distanciaMonstro = 24;
  // Etapa 1: Memória, navmesh, barulho e anti-camping do monstro bot
  private rotaMonstro: PontoRota[] = [];
  private timerReplanejarMonstro = 0;
  private timerMemoriaMonstro = 0;
  private ouvindoBarulho = false;
  private monstroAlvoDesc = 'Patrulha';
  private timerCampAbajur = 0;
  private cooldownAntiCamp = 0;
  private timerTravadoMonstro = 0;
  private tentativasDestravarMonstro = 0;
  private ultimaPosCheckMonstro: Vetor2D = {
    x: GAME_CONFIG.spawn.monstro.x,
    z: GAME_CONFIG.spawn.monstro.z,
  };
  private timerBuscaEsconderijo = 0;

  // Monstro jogável (Fase 4 — The Thing, só 1ª pessoa)
  private segurandoAtaqueMonstro = false;
  private cargaInvestida = 0;
  private timerInvestida = 0;
  private timerRecuperacaoMonstro = 0;
  private timerAnimGarra = 0;
  private rabiscosAtivos: Array<{ x: number; z: number }> = [];
  private rabiscoRecarga = 0;
  private teleporteRecarga = 0;
  private indiceDesenhoAtual = 0;
  private pesadeloCarga = 0;
  private timerPesadelo = 0;
  private vigiaCarroTimer = 0;
  private botCarregadoId: PersonagemId | null = null;
  private ultimoAlertaVigia = 0;

  // Entradas unificadas
  private readonly teclas = new Set<string>();
  private inputVirtual: InputVirtual = { moverX: 0, moverY: 0 };
  private segurandoInteragir = false;

  // Vetores pré-alocados
  private readonly _frente = new THREE.Vector3();
  private readonly _direita = new THREE.Vector3();
  private readonly _desejado = new THREE.Vector3();
  private readonly _alvoOlhar = new THREE.Vector3();
  private readonly _camQuat = new THREE.Quaternion();
  private readonly _camEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly _projVec = new THREE.Vector3();

  private readonly resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, onSnapshot: (snap: SnapshotHud) => void) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.isSoftwareGl = detectarSoftwareGl();

    try {
      const salvo = Number(localStorage.getItem(STORAGE_BEST_KEY) ?? '0');
      if (Number.isFinite(salvo) && salvo > 0) this.melhorTempo = salvo;
    } catch {
      // Ignora erro
    }

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = GAME_CONFIG.iluminacao.exposicao;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = GAME_CONFIG.iluminacao.intensidadeAmbientePbr;
    pmrem.dispose();

    const aspect = (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(GAME_CONFIG.camera.fov3p, aspect, 0.1, 220);

    this.cena = construirCenaQuarto(this.scene, this.renderer, this.isSoftwareGl);
    this.camera.add(this.cena.monstro.garrasPrimeiraPessoa);
    this.scene.add(this.camera);

    // Luz suave que acompanha sempre o personagem escolhido pelo jogador
    this.luzJogador = new THREE.PointLight(0xffdfb0, 1.4, 4.4, 1.7);
    this.scene.add(this.luzJogador);

    this.inicializarBots();
    this.resetarPecas();
    this.objetoUsos = obterObjeto(this.loadout.objetoId).usosMax;

    this.camPosAtual.set(16.0, 9.2, 24.0);
    this.camAlvoAtual.set(-4.0, 2.2, -3.5);
    this.camera.position.copy(this.camPosAtual);
    this.camera.lookAt(this.camAlvoAtual);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.aoRedimensionar());
    this.resizeObserver.observe(container);

    window.addEventListener('keydown', this.aoTeclaPressionada);
    window.addEventListener('keyup', this.aoTeclaSolta);
    window.addEventListener('blur', this.limparEntradas);
    document.addEventListener('visibilitychange', this.aoMudarVisibilidade);

    this.ultimoTempo = performance.now();
    this.atualizarAnimacoes(0, false, 0);
    this.renderer.render(this.scene, this.camera);
    this.emitirSnapshot();
    this.agendarProximoFrame();
  }

  private inicializarBots(): void {
    const spawnsBot: Vetor2D[] = [
      { x: -4.2, z: 11.5 },
      { x: 4.5, z: 12.8 },
      { x: -3.2, z: 7.2 },
      { x: 2.2, z: 9.8 },
    ];
    let i = 0;
    const lista =
      this.loadout.papel === 'monstro'
        ? PERSONAGENS
        : PERSONAGENS.filter((p) => p.id !== this.loadout.personagemId);

    this.bots = lista.map((p) => {
      const sp = spawnsBot[i % spawnsBot.length];
      i++;
      const wp = GAME_CONFIG.waypointsPatrulha[(i * 3) % GAME_CONFIG.waypointsPatrulha.length];
      return {
        id: p.id,
        nome: p.nome,
        pos: new THREE.Vector3(sp.x, 0, sp.z),
        velY: 0,
        yaw: Math.PI,
        estadoVida: 'saudavel',
        agachado: false,
        capturas: 0,
        barraSecagem: 0,
        abajurAlvo: GAME_CONFIG.abajuresSecagem[i % GAME_CONFIG.abajuresSecagem.length],
        pecaId: null,
        progressoCarro: 0,
        timerInvuln: 0,
        distanciaPassos: 0,
        alvoWander: { x: wp.x, z: wp.z },
        timerWander: 2.0,
        presoRabisco: 0,
        timerFarelo: 0,
        prioridade: 'patrulhar',
        alvoDesc: 'Explorando',
        rota: [],
        timerReplanejar: 0.25 * i,
        timerReacao: 0,
        timerHesitacao: 0,
        timerTravado: 0,
        tentativasDestravar: 0,
        timerContorno: 0,
        dirContorno: i % 2 === 0 ? 1 : -1,
        ultimaPosCheck: { x: sp.x, z: sp.z },
        pecaReservadaId: null,
        resgateReservadoId: null,
        curaReservadaId: null,
        esconderijoAtual: null,
        timerEsconder: 0,
        cooldownDistrair: 4.0,
        timerAvisoBot: 0,
      };
    });
  }

  private getRigJogador() {
    return this.cena.sobreviventes.get(this.loadout.personagemId)!;
  }

  private contarVivos(): number {
    let n =
      this.loadout.papel === 'sobrevivente' &&
      this.estadoVida !== 'eliminado' &&
      this.estadoVida !== 'escapou'
        ? 1
        : 0;
    for (const b of this.bots) {
      if (b.estadoVida !== 'eliminado' && b.estadoVida !== 'escapou') n++;
    }
    return n;
  }

  private contarFugas(): number {
    let n = this.loadout.papel === 'sobrevivente' && this.estadoVida === 'escapou' ? 1 : 0;
    for (const b of this.bots) {
      if (b.estadoVida === 'escapou') n++;
    }
    return n;
  }

  private contarEliminados(): number {
    let n = this.loadout.papel === 'sobrevivente' && this.estadoVida === 'eliminado' ? 1 : 0;
    for (const b of this.bots) {
      if (b.estadoVida === 'eliminado') n++;
    }
    return n;
  }

  private getMods() {
    return calcularModificadoresSobrevivente(this.loadout, this.contarVivos() === 1);
  }

  private resetarPecas(): void {
    this.pecas = sortearPecasMapa();
    this.pecaCarregadaId = null;
    this.instalandoPeca = false;
    this.progressoInstalacao = 0;
    this.johnnyAcordando = false;
    this.buracoRatoAberto = false;
    this.tempoFugaRestante = GAME_CONFIG.objetivo.tempoFugaSegundos;
    this.testeHabilidade = { ativo: false, progresso: 0, zonaInicio: 0.45, zonaFim: 0.65 };
    this.timerProximoTeste = GAME_CONFIG.objetivo.intervaloTesteHabilidade;

    for (const p of this.pecas) {
      const mesh = this.cena.pecasMeshes.get(p.id);
      if (mesh) {
        mesh.position.set(p.x, p.y, p.z);
        mesh.visible = true;
      }
    }
    this.cena.sobreviventes.forEach((rig) => {
      rig.pecaNaMao.visible = false;
      rig.disfarceBloco.visible = false;
      rig.corpo.visible = true;
      rig.raiz.visible = true;
    });
    this.cena.carro.rodaFaltando.visible = false;
    this.cena.carro.farolMat.emissiveIntensity = 0.15;
    this.cena.carro.luzFarol.intensity = 0;
    this.cena.carro.haloMat.color.setHex(0xe5a93b);
    this.cena.carro.haloMat.opacity = 0.2;
    this.cena.carro.pecasVisuais.forEach((m) => (m.visible = false));

    this.cena.buracoRato.interiorMat.emissiveIntensity = 0;
    this.cena.buracoRato.haloMat.opacity = 0;
    this.cena.buracoRato.luz.intensity = 0;
    this.cena.armadilha.grupo.visible = false;
    this.armadilhaAtiva = null;
    this.rabiscosAtivos = [];
    this.cena.rabiscosChao.forEach((g) => (g.visible = false));

    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < 48; i++) {
      this.farelos[i].vidaRestante = 0;
      this.cena.farelosInstanced.setMatrixAt(i, zero);
    }
    this.cena.farelosInstanced.instanceMatrix.needsUpdate = true;
    this.indiceFarelo = 0;
  }

  private aoRedimensionar(): void {
    if (this.destruido) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private aoTeclaPressionada = (e: KeyboardEvent): void => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    this.audio.desbloquear();

    if (code === 'F3' && !e.repeat) {
      e.preventDefault();
      this.alternarDebugIA();
    }

    if (this.fase === 'playing') {
      if (this.loadout.papel === 'monstro') {
        if ((code === 'Space' || code === 'KeyF') && !e.repeat) {
          this.acionarAtaqueMonstro(true);
        }
        if (code === 'KeyQ' && !e.repeat) {
          this.acionarRabiscoNoChao();
        }
        if (code === 'KeyE' && !e.repeat) {
          this.acionarEntreDesenhos();
        }
        if (code === 'KeyR' && !e.repeat) {
          this.acionarPesadelo();
        }
      } else {
        if (code === 'Space' && !e.repeat) {
          if (this.testeHabilidade.ativo) {
            this.responderTesteHabilidade();
          } else {
            this.timerBufferPulo = GAME_CONFIG.sobrevivente.bufferPulo;
          }
        }
        if ((code === 'KeyF' || code === 'KeyE') && !e.repeat) {
          this.acionarInteracao(true);
        }
        if (code === 'KeyQ' && !e.repeat) {
          this.acionarHabilidadeAtiva();
        }
        if (code === 'KeyR' && !e.repeat) {
          this.acionarObjeto();
        }
        if ((code === 'KeyC' || code === 'Tab') && !e.repeat) {
          e.preventDefault();
          this.alternarCamera();
        }
        if ((code === 'ShiftLeft' || code === 'ShiftRight') && !e.repeat) {
          this.alternarAgachar();
        }
      }
    }
    this.teclas.add(code);
  };

  private aoTeclaSolta = (e: KeyboardEvent): void => {
    if (this.loadout.papel === 'monstro' && (e.code === 'Space' || e.code === 'KeyF')) {
      this.acionarAtaqueMonstro(false);
    }
    if (e.code === 'KeyF' || e.code === 'KeyE') {
      this.segurandoInteragir = false;
      this.interagindoAliadoId = null;
      this.progressoAliado = 0;
    }
    this.teclas.delete(e.code);
  };

  private limparEntradas = (): void => {
    this.teclas.clear();
    this.inputVirtual.moverX = 0;
    this.inputVirtual.moverY = 0;
    this.segurandoInteragir = false;
    this.segurandoAtaqueMonstro = false;
    this.cargaInvestida = 0;
    this.interagindoAliadoId = null;
    this.progressoAliado = 0;
    this.timerBufferPulo = 0;
  };

  private aoMudarVisibilidade = (): void => {
    if (document.hidden) this.limparEntradas();
  };

  // === API PÚBLICA ===

  public setLoadout(loadout: LoadoutPartida): void {
    this.loadout = {
      papel: loadout.papel ?? 'sobrevivente',
      personagemId: loadout.personagemId,
      vantagens: loadout.vantagens.slice(0, 2),
      objetoId: loadout.objetoId,
      vantagensMonstro: (loadout.vantagensMonstro ?? []).slice(0, 2),
    };
    this.objetoUsos = obterObjeto(this.loadout.objetoId).usosMax;
    if (this.loadout.papel === 'monstro') {
      this.modoCamera = 'monster1p';
      this.luzJogador.intensity = 0;
    } else {
      this.modoCamera = 'survivor3p';
      this.luzJogador.intensity = 1.4;
    }
    this.inicializarBots();
    this.aplicarEstadoVisualCamera();
    this.emitirSnapshot();
  }

  public setFase(novaFase: FaseTela): void {
    this.audio.desbloquear();
    const eraTitle = this.fase === 'title';
    this.fase = novaFase;
    document.body.dataset.state = novaFase;

    if (novaFase === 'playing') {
      this.limparEntradas();
      if (this.loadout.papel === 'monstro') {
        this.modoCamera = 'monster1p';
        this.luzJogador.intensity = 0;
        if (eraTitle) {
          this.camYaw = Math.PI + this.mYaw;
          this.camPitch = 0.04;
        }
      } else if (eraTitle) {
        this.modoCamera = 'survivor3p';
        this.luzJogador.intensity = 1.4;
        this.camYaw = 0;
        this.camPitch = 0.14;
        this.camPosAtual.set(this.sPos.x + 0.38, 2.0, this.sPos.z + 4.9);
        this.camAlvoAtual.set(this.sPos.x, 1.15, this.sPos.z - 2.0);
        this.camera.position.copy(this.camPosAtual);
        this.camera.lookAt(this.camAlvoAtual);
      }
      this.aplicarEstadoVisualCamera();
    }
    this.emitirSnapshot();
  }

  public reiniciarPartida(): void {
    this.audio.desbloquear();
    this.sPos.set(GAME_CONFIG.spawn.sobrevivente.x, 0, GAME_CONFIG.spawn.sobrevivente.z);
    this.sVel.set(0, 0, 0);
    this.sYaw = GAME_CONFIG.spawn.sobrevivente.yaw;
    this.camYaw = 0;
    this.camPitch = 0.14;
    this.camPosAtual.set(this.sPos.x + 0.38, 2.0, this.sPos.z + 4.9);
    this.camAlvoAtual.set(this.sPos.x, 1.15, this.sPos.z - 2.0);
    this.estadoVida = 'saudavel';
    this.agachado = false;
    this.escondido = false;
    this.tetoBaixo = false;
    this.chaoAtual = 0;
    this.golpesRecebidos = 0;
    this.capturas = 0;
    this.barraSecagem = 0;
    this.progressoSoltarAbajur = 0;
    this.usouSegundaForma = false;
    this.timerInvulneravel = 0;
    this.timerImpulsoDano = 0;
    this.timerHitstop = 0;
    this.tempoSobrevivido = 0;
    this.escalaSquashX = 1;
    this.escalaSquashY = 1;
    this.traumaCamera = 0;
    this.resultado = null;
    this.avisoAlerta = null;
    this.modoCamera = this.loadout.papel === 'monstro' ? 'monster1p' : 'survivor3p';
    this.luzJogador.intensity = this.loadout.papel === 'monstro' ? 0 : 1.4;

    this.ativaRecargaRestante = 0;
    this.timerLupa = 0;
    this.timerRemodelar = 0;
    this.objetoUsos = obterObjeto(this.loadout.objetoId).usosMax;
    this.interagindoAliadoId = null;
    this.progressoAliado = 0;

    this.mPos.set(GAME_CONFIG.spawn.monstro.x, 0, GAME_CONFIG.spawn.monstro.z);
    this.mYaw = GAME_CONFIG.spawn.monstro.yaw;
    if (this.loadout.papel === 'monstro') {
      this.camYaw = Math.PI + this.mYaw;
      this.camPitch = 0.04;
    }
    this.estadoIA = 'patrulha';
    this.carregandoId = null;
    this.alvoPerseguicaoId = null;
    this.timerAtordoado = 0;
    this.waypointAtual = 1;
    this.timerEstadoIA = 0;
    this.timerSemVisao = 0;
    this.timerPausaPatrulha = 0;
    this.golpeAplicadoNesteAtaque = false;
    this.tensaoSuave = 0;
    this.rotaMonstro = [];
    this.timerReplanejarMonstro = 0;
    this.timerMemoriaMonstro = 0;
    this.ouvindoBarulho = false;
    this.monstroAlvoDesc = 'Patrulha';
    this.timerCampAbajur = 0;
    this.cooldownAntiCamp = 0;
    this.timerTravadoMonstro = 0;
    this.tentativasDestravarMonstro = 0;
    this.ultimaPosCheckMonstro = { x: GAME_CONFIG.spawn.monstro.x, z: GAME_CONFIG.spawn.monstro.z };
    this.timerBuscaEsconderijo = 0;

    // Reseta timers exclusivos do Monstro jogável
    this.segurandoAtaqueMonstro = false;
    this.cargaInvestida = 0;
    this.timerInvestida = 0;
    this.timerRecuperacaoMonstro = 0;
    this.timerAnimGarra = 0;
    this.rabiscoRecarga = 0;
    this.teleporteRecarga = 0;
    this.indiceDesenhoAtual = 0;
    this.pesadeloCarga = 0;
    this.timerPesadelo = 0;
    this.vigiaCarroTimer = 0;
    this.botCarregadoId = null;
    this.ultimoAlertaVigia = 0;

    this.inicializarBots();
    this.resetarPecas();
    this.limparEntradas();
    this.aplicarEstadoVisualCamera();
    this.fase = 'playing';
    document.body.dataset.state = 'playing';
    this.emitirSnapshot();
  }

  public setJoystick(moverX: number, moverY: number): void {
    this.inputVirtual.moverX = limitar(moverX, -1, 1);
    this.inputVirtual.moverY = limitar(moverY, -1, 1);
  }

  public girarCamera(deltaX: number, deltaY: number): void {
    if (this.fase !== 'playing') return;
    const sx = GAME_CONFIG.camera.sensibilidadeBaseX * this.sensibilidadeCamera;
    const sy = GAME_CONFIG.camera.sensibilidadeBaseY * this.sensibilidadeCamera;
    this.camYaw -= deltaX * sx;
    const pitchMin =
      this.modoCamera === 'monster1p' ? GAME_CONFIG.camera.pitchMin1p : GAME_CONFIG.camera.pitchMin3p;
    const pitchMax =
      this.modoCamera === 'monster1p' ? GAME_CONFIG.camera.pitchMax1p : GAME_CONFIG.camera.pitchMax3p;
    this.camPitch = limitar(this.camPitch + deltaY * sy, pitchMin, pitchMax);
  }

  public alternarAgachar(): void {
    this.audio.desbloquear();
    if (this.fase !== 'playing' || this.estadoVida === 'preso') return;
    if (this.agachado) {
      const cfg = GAME_CONFIG.sobrevivente;
      const livre = podeLevantar(
        this.sPos.x,
        this.sPos.z,
        this.sPos.y,
        cfg.raioColisao,
        cfg.alturaEmPe,
        OBSTACULOS_QUARTO,
      );
      if (!livre) {
        this.mostrarAviso('Teto baixo! Saia antes de levantar');
        this.emitirSnapshot();
        return;
      }
    }
    this.agachado = !this.agachado;
    this.instalandoPeca = false;
    this.testeHabilidade.ativo = false;
    this.emitirSnapshot();
  }

  public acionarPulo(): void {
    this.audio.desbloquear();
    if (this.fase !== 'playing') return;
    if (this.testeHabilidade.ativo) {
      this.responderTesteHabilidade();
      return;
    }
    this.timerBufferPulo = GAME_CONFIG.sobrevivente.bufferPulo;
  }

  public acionarHabilidadeAtiva(): void {
    this.audio.desbloquear();
    if (this.fase !== 'playing' || this.estadoVida === 'preso' || this.estadoVida === 'eliminado') return;
    if (this.ativaRecargaRestante > 0) return;

    const p = obterPersonagem(this.loadout.personagemId);
    if (p.id === 'claymond') {
      if (this.estadoVida !== 'amassado') {
        this.mostrarAviso('Você já está saudável!');
        this.emitirSnapshot();
        return;
      }
      this.estadoVida = 'saudavel';
      this.ativaRecargaRestante = p.ativaRecarga;
      this.audio.tocarAcertoTeste();
      this.mostrarAviso('Remendo! Massinha restaurada');
    } else if (p.id === 'melissa') {
      this.timerLupa = GAME_CONFIG.fase3.duracaoLupa;
      this.ativaRecargaRestante = p.ativaRecarga;
      this.audio.tocarPegarPeca();
      this.mostrarAviso('Lupa! Peças reveladas por 5s');
    } else if (p.id === 'harvey') {
      this._frente.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
      this.sVel.x = this._frente.x * GAME_CONFIG.fase3.impulsoEstica;
      this.sVel.z = this._frente.z * GAME_CONFIG.fase3.impulsoEstica;
      this.sVel.y = Math.max(this.sVel.y, 4.2);
      this.escalaSquashX = 0.72;
      this.escalaSquashY = 1.38;
      this.ativaRecargaRestante = p.ativaRecarga;
      this.audio.tocarPulo();
      this.mostrarAviso('Estica!');
    } else if (p.id === 'eddy') {
      this.timerRemodelar = GAME_CONFIG.fase3.duracaoRemodelar;
      this.ativaRecargaRestante = p.ativaRecarga;
      this.audio.tocarCliqueCamera();
      this.mostrarAviso('Remodelar! Fique parado como brinquedo');
    }
    this.emitirSnapshot();
  }

  public acionarObjeto(): void {
    this.audio.desbloquear();
    if (this.fase !== 'playing' || this.estadoVida === 'preso' || this.estadoVida === 'eliminado') return;
    if (this.objetoUsos <= 0) return;

    const obj = obterObjeto(this.loadout.objetoId);
    const distM = Math.hypot(this.mPos.x - this.sPos.x, this.mPos.z - this.sPos.z);

    if (obj.id === 'borracha') {
      if (distM > 5.2) {
        this.mostrarAviso('Chegue mais perto do monstro!');
        this.emitirSnapshot();
        return;
      }
      this.atordoarMonstro(GAME_CONFIG.fase3.duracaoAtordoarBorracha, 'Borracha! The Thing atordoado!');
    } else if (obj.id === 'lanterna') {
      if (distM > 8.8) {
        this.mostrarAviso('Monstro muito longe para ofuscar!');
        this.emitirSnapshot();
        return;
      }
      this.atordoarMonstro(GAME_CONFIG.fase3.duracaoCegarLanterna, 'Lanterna! The Thing ofuscado!');
    } else if (obj.id === 'bolinha_gude') {
      this.posicionarArmadilha('bolinha_gude', 0x4cc3f7, 'Bolinha de gude no chão!');
    } else if (obj.id === 'cola_bastao') {
      this.posicionarArmadilha('cola_bastao', 0xc7e882, 'Cola bastão pronta!');
    } else if (obj.id === 'caixinha_musica') {
      this.posicionarArmadilha('caixinha_musica', 0xb993ff, 'Caixinha de música distraindo!');
      this.ultimoAlvoConhecido.x = this.sPos.x;
      this.ultimoAlvoConhecido.z = this.sPos.z;
      this.estadoIA = 'investigando';
      this.alvoPerseguicaoId = null;
      this.timerEstadoIA = 0;
    } else if (obj.id === 'potinho_massinha') {
      const aliadoFerido = this.encontrarAliadoProximo('amassado');
      if (aliadoFerido) {
        aliadoFerido.estadoVida = 'saudavel';
        this.mostrarAviso(`Curou ${aliadoFerido.nome}!`);
      } else if (this.estadoVida === 'amassado') {
        this.estadoVida = 'saudavel';
        this.mostrarAviso('Potinho de massinha! Curado!');
      } else {
        this.mostrarAviso('Ninguém ferido por perto');
        this.emitirSnapshot();
        return;
      }
      this.audio.tocarAcertoTeste();
    }

    this.objetoUsos--;
    this.emitirSnapshot();
  }

  private atordoarMonstro(duracao: number, aviso: string): void {
    this.estadoIA = 'atordoado';
    this.timerAtordoado = duracao;
    this.carregandoId = null;
    this.traumaCamera = 0.45;
    this.audio.tocarErroBarulho();
    this.mostrarAviso(aviso);
  }

  private posicionarArmadilha(
    tipo: 'bolinha_gude' | 'cola_bastao' | 'caixinha_musica',
    cor: number,
    aviso: string,
  ): void {
    this._frente.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    const ax = this.sPos.x + this._frente.x * 1.1;
    const az = this.sPos.z + this._frente.z * 1.1;
    this.armadilhaAtiva = {
      tipo,
      x: ax,
      z: az,
      tempoRestante: tipo === 'caixinha_musica' ? GAME_CONFIG.fase3.duracaoDistracaoMusica : 18.0,
    };
    this.cena.armadilha.grupo.position.set(ax, 0, az);
    this.cena.armadilha.meshMat.color.setHex(cor);
    this.cena.armadilha.meshMat.emissive.setHex(cor);
    this.cena.armadilha.grupo.visible = true;
    this.audio.tocarPegarPeca();
    this.mostrarAviso(aviso);
  }

  public enviarAvisoRapido(msg: string): void {
    this.audio.desbloquear();
    this.mostrarAviso(`Você: "${msg}"`);
    this.audio.tocarCliqueCamera();
    if (msg.includes('Socorro')) {
      // Motiva o bot saudável mais próximo a vir ajudar!
      const livre = this.bots.find(
        (b) => (b.estadoVida === 'saudavel' || b.estadoVida === 'amassado') && !b.pecaId,
      );
      if (livre) {
        livre.alvoWander = { x: this.sPos.x, z: this.sPos.z };
        livre.timerWander = 5.0;
      }
    }
    this.emitirSnapshot();
  }

  public acionarInteracao(segurando: boolean): void {
    this.audio.desbloquear();
    this.segurandoInteragir = segurando;
    if (!segurando || this.fase !== 'playing') {
      if (!segurando) {
        this.instalandoPeca = false;
        this.interagindoAliadoId = null;
        this.progressoAliado = 0;
        this.testeHabilidade.ativo = false;
      }
      return;
    }

    if (this.testeHabilidade.ativo) {
      this.responderTesteHabilidade();
      return;
    }

    if (this.estadoVida === 'preso') return;

    const acao = this.calcularAcaoContextual();
    if (acao.tipo === 'resgatar') {
      const bot = this.encontrarAliadoProximo('preso');
      if (bot) this.interagindoAliadoId = bot.id;
    } else if (acao.tipo === 'curar') {
      const bot = this.encontrarAliadoProximo('amassado');
      if (bot) this.interagindoAliadoId = bot.id;
    } else if (acao.tipo === 'buraco_rato') {
      this.estadoVida = 'escapou';
      this.finalizarPartidaPorFuga();
    } else if (acao.tipo === 'escapar') {
      this.estadoVida = 'escapou';
      this.finalizarPartidaPorFuga();
    } else if (acao.tipo === 'pegar') {
      const peca = this.encontrarPecaProxima();
      if (peca) {
        peca.estado = 'carregada';
        this.pecaCarregadaId = peca.id;
        const mesh = this.cena.pecasMeshes.get(peca.id);
        if (mesh) mesh.visible = false;
        const rig = this.getRigJogador();
        const matMao = rig.pecaNaMao.material as THREE.MeshStandardMaterial;
        matMao.color.set(peca.cor);
        matMao.emissive.set(peca.cor);
        rig.pecaNaMao.visible = true;
        this.audio.tocarPegarPeca();
        this.mostrarAviso(`Pegou: ${peca.nome}`);
        this.emitirSnapshot();
      }
    } else if (acao.tipo === 'instalar') {
      this.instalandoPeca = true;
      this.emitirSnapshot();
    }
  }

  public responderTesteHabilidade(): void {
    if (!this.testeHabilidade.ativo) return;
    const acertou = verificarAcertoTesteHabilidade(
      this.testeHabilidade.progresso,
      this.testeHabilidade.zonaInicio,
      this.testeHabilidade.zonaFim,
    );
    this.testeHabilidade.ativo = false;
    this.timerProximoTeste = GAME_CONFIG.objetivo.intervaloTesteHabilidade;

    if (acertou) {
      this.progressoInstalacao +=
        GAME_CONFIG.objetivo.bonusAcertoTeste / GAME_CONFIG.objetivo.tempoInstalacaoPeca;
      this.audio.tocarAcertoTeste();
      this.mostrarAviso('Encaixe perfeito!');
    } else {
      this.progressoInstalacao = Math.max(
        0,
        this.progressoInstalacao -
          GAME_CONFIG.objetivo.penalidadeErroTeste / GAME_CONFIG.objetivo.tempoInstalacaoPeca,
      );
      this.audio.tocarErroBarulho();
      this.traumaCamera = 0.65;
      this.mostrarAviso('Barulho! The Thing ouviu!');
      this.registrarBarulho(this.sPos.x, this.sPos.z, 'Erro no carro');
    }
    this.emitirSnapshot();
  }

  public alternarCamera(): void {
    if (this.loadout.papel === 'monstro') return; // The Thing é só 1ª pessoa!
    this.audio.desbloquear();
    this.modoCamera = this.modoCamera === 'survivor3p' ? 'monster1p' : 'survivor3p';
    this.audio.tocarCliqueCamera();
    this.aplicarEstadoVisualCamera();
    this.emitirSnapshot();
  }

  public setSensibilidadeCamera(valor: number): void {
    this.sensibilidadeCamera = limitar(valor, 0.4, 2.2);
  }

  public alternarMudo(): boolean {
    this.audio.desbloquear();
    const novo = !this.audio.isMutado();
    this.audio.setMutado(novo);
    this.emitirSnapshot();
    return novo;
  }

  public alternarDebugIA(): boolean {
    this.debugIA = !this.debugIA;
    this.cena.debugGrupo.visible = this.debugIA;
    if (this.debugIA) this.atualizarLinhasDebugIA();
    this.emitirSnapshot();
    return this.debugIA;
  }

  private registrarBarulho(x: number, z: number, origem: string, alcance: number = GAME_CONFIG.monstro.distanciaAudicaoBarulho): void {
    const dist = Math.hypot(x - this.mPos.x, z - this.mPos.z);
    if (dist > alcance) return;
    if (this.estadoIA === 'carregando' || this.estadoIA === 'atordoado') return;
    this.ultimoAlvoConhecido.x = x;
    this.ultimoAlvoConhecido.z = z;
    this.timerMemoriaMonstro = GAME_CONFIG.monstro.tempoMemoriaUltimaPos;
    this.ouvindoBarulho = true;
    this.monstroAlvoDesc = `Som: ${origem}`;
    this.rotaMonstro = this.navMesh.encontrarRota(this.mPos, { x, z }, { ehMonstro: true });
    this.timerReplanejarMonstro = GAME_CONFIG.navmesh.intervaloReplanejar;
    if (this.estadoIA === 'patrulha') {
      this.estadoIA = 'investigando';
      this.timerEstadoIA = 0;
    }
  }

  private atualizarLinhasDebugIA(): void {
    if (!this.debugIA) return;
    this.cena.debugRotasBots.forEach((line, id) => {
      const bot = this.bots.find((b) => b.id === id);
      if (!bot || bot.estadoVida === 'escapou' || bot.estadoVida === 'eliminado') {
        line.visible = false;
        return;
      }
      line.visible = true;
      const pts: number[] = [bot.pos.x, bot.pos.y + 0.35, bot.pos.z];
      for (const n of bot.rota) {
        pts.push(n.x, n.y + 0.35, n.z);
      }
      if (bot.rota.length === 0) {
        pts.push(bot.alvoWander.x, 0.35, bot.alvoWander.z);
      }
      line.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      line.geometry.computeBoundingSphere();
    });

    const lm = this.cena.debugRotaMonstro;
    if (this.loadout.papel === 'monstro') {
      lm.visible = false;
      return;
    }
    lm.visible = true;
    const mPts: number[] = [this.mPos.x, 0.55, this.mPos.z];
    for (const n of this.rotaMonstro) {
      mPts.push(n.x, 0.55, n.z);
    }
    if (this.rotaMonstro.length === 0) {
      mPts.push(this.ultimoAlvoConhecido.x, 0.55, this.ultimoAlvoConhecido.z);
    }
    lm.geometry.setAttribute('position', new THREE.Float32BufferAttribute(mPts, 3));
    lm.geometry.computeBoundingSphere();
  }

  private mostrarAviso(texto: string): void {
    this.avisoAlerta = texto;
    this.timerAviso = 2.6;
  }

  private aplicarEstadoVisualCamera(): void {
    const eh1p = this.modoCamera === 'monster1p' || this.loadout.papel === 'monstro';
    this.camera.fov = eh1p ? GAME_CONFIG.camera.fov1p : GAME_CONFIG.camera.fov3p;
    this.camera.updateProjectionMatrix();
    this.cena.monstro.garrasPrimeiraPessoa.visible = eh1p && this.fase === 'playing';
    this.cena.monstro.corpo.visible = !eh1p;
    // Em modo Monstro jogável, mantém o brilho vermelho no chão mostrando para onde olha!
    this.cena.monstro.coneVisao.visible = !eh1p || this.loadout.papel === 'monstro';
    this.cena.monstro.sombra.visible = !eh1p;
  }

  private encontrarPecaProxima(): PecaEstado | null {
    if (this.pecaCarregadaId) return null;
    let melhor: PecaEstado | null = null;
    let distMin: number = GAME_CONFIG.objetivo.distanciaInteracaoPeca;
    for (const p of this.pecas) {
      if (p.estado !== 'chao') continue;
      if (Math.abs(p.y - this.sPos.y) > GAME_CONFIG.objetivo.distanciaVerticalPeca) continue;
      const d = Math.hypot(p.x - this.sPos.x, p.z - this.sPos.z);
      if (d <= distMin) {
        distMin = d;
        melhor = p;
      }
    }
    return melhor;
  }

  private encontrarAliadoProximo(estado: EstadoVida): AtorBot | null {
    let melhor: AtorBot | null = null;
    let distMin: number = GAME_CONFIG.fase3.distanciaInteracaoAliado;
    for (const b of this.bots) {
      if (b.estadoVida !== estado) continue;
      const d = Math.hypot(b.pos.x - this.sPos.x, b.pos.z - this.sPos.z);
      if (d <= distMin) {
        distMin = d;
        melhor = b;
      }
    }
    return melhor;
  }

  private pertoDoCarro(): boolean {
    return (
      Math.hypot(
        this.sPos.x - GAME_CONFIG.spawn.carro.x,
        this.sPos.z - GAME_CONFIG.spawn.carro.z,
      ) <= GAME_CONFIG.objetivo.distanciaInteracaoCarro
    );
  }

  private pertoDoBuracoRato(): boolean {
    if (!this.buracoRatoAberto) return false;
    return (
      Math.hypot(
        this.sPos.x - GAME_CONFIG.spawn.buracoRato.x,
        this.sPos.z - GAME_CONFIG.spawn.buracoRato.z,
      ) <= GAME_CONFIG.fase3.distanciaBuracoRato
    );
  }

  private calcularAcaoContextual(): AcaoContextualHud {
    if (this.loadout.papel === 'monstro') {
      if (this.botCarregadoId) {
        const ab = encontrarAbajurMaisProximo(this.mPos.x, this.mPos.z);
        if (Math.hypot(ab.x - this.mPos.x, ab.z - this.mPos.z) <= GAME_CONFIG.monstroJogador.distanciaPendurarAbajur) {
          return { tipo: 'pendurar', rotulo: `Pendurar em ${ab.nome}`, progresso: 0 };
        }
        return { tipo: 'nenhuma', rotulo: '', progresso: 0 };
      }
      const achatado = this.bots.find(
        (b) =>
          b.estadoVida === 'achatado' &&
          Math.hypot(b.pos.x - this.mPos.x, b.pos.z - this.mPos.z) <=
            GAME_CONFIG.monstroJogador.distanciaPegarAchatado,
      );
      if (achatado) {
        return { tipo: 'carregar', rotulo: `Carregar ${achatado.nome}`, progresso: 0 };
      }
      return { tipo: 'nenhuma', rotulo: '', progresso: 0 };
    }

    if (this.estadoVida === 'preso') {
      const mods = this.getMods();
      const podeSozinho = mods.temSegundaForma && !this.usouSegundaForma;
      return {
        tipo: 'soltar_abajur',
        rotulo: podeSozinho ? 'Segunda Forma!' : 'Soltar-se',
        progresso: this.progressoSoltarAbajur,
      };
    }
    const botPreso = this.encontrarAliadoProximo('preso');
    if (botPreso) {
      return {
        tipo: 'resgatar',
        rotulo: `Resgatar ${botPreso.nome}`,
        progresso: this.interagindoAliadoId === botPreso.id ? this.progressoAliado : 0,
      };
    }
    const botFerido = this.encontrarAliadoProximo('amassado');
    if (botFerido) {
      return {
        tipo: 'curar',
        rotulo: `Curar ${botFerido.nome}`,
        progresso: this.interagindoAliadoId === botFerido.id ? this.progressoAliado : 0,
      };
    }
    if (this.pertoDoBuracoRato()) {
      return { tipo: 'buraco_rato', rotulo: 'Buraco de rato!', progresso: 0 };
    }
    if (this.johnnyAcordando && this.pertoDoCarro()) {
      return { tipo: 'escapar', rotulo: 'Entrar e Fugir!', progresso: 0 };
    }
    if (this.pecaCarregadaId && this.pertoDoCarro()) {
      return {
        tipo: 'instalar',
        rotulo: this.instalandoPeca ? 'Instalando...' : 'Instalar peça',
        progresso: this.progressoInstalacao,
      };
    }
    const pecaProx = this.encontrarPecaProxima();
    if (pecaProx) {
      return { tipo: 'pegar', rotulo: `Pegar ${pecaProx.nome}`, progresso: 0 };
    }
    return { tipo: 'nenhuma', rotulo: '', progresso: 0 };
  }

  // === LOOP PRINCIPAL ===

  private agendarProximoFrame(): void {
    if (this.destruido) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    gl.flush();
    const poll = () => {
      if (this.destruido) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.destruido) return;
    const agora = performance.now();
    const rawDt = (agora - this.ultimoTempo) / 1000;
    this.ultimoTempo = agora;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.tempoTotal += dt;

    this.atualizarAmbienteVisual();

    if (this.fase === 'title') {
      this.atualizarCameraMenu(dt);
      this.atualizarAnimacoes(dt, false, 0);
      this.audio.atualizar(dt, 0, false);
    } else if (this.fase === 'playing') {
      if (this.timerAviso > 0) {
        this.timerAviso -= dt;
        if (this.timerAviso <= 0) this.avisoAlerta = null;
      }
      if (this.ativaRecargaRestante > 0) this.ativaRecargaRestante = Math.max(0, this.ativaRecargaRestante - dt);
      if (this.timerLupa > 0) this.timerLupa = Math.max(0, this.timerLupa - dt);
      if (this.timerRemodelar > 0) this.timerRemodelar = Math.max(0, this.timerRemodelar - dt);

      if (this.timerHitstop > 0) {
        this.timerHitstop -= dt;
      } else if (this.loadout.papel === 'monstro') {
        this.tempoSobrevivido += dt;
        this.atualizarMonstroJogador(dt);
        this.atualizarFarelos(dt);
        this.atualizarBotsAliados(dt);
        this.atualizarContagemFuga(dt);
        this.verificarBuracoRato();
        this.verificarFimPartidaMonstro();
      } else {
        this.tempoSobrevivido += dt;
        this.atualizarSobrevivente(dt);
        this.atualizarFarelos(dt);
        this.atualizarArmadilha(dt);
        this.atualizarInteracaoAliado(dt);
        this.atualizarBotsAliados(dt);
        this.atualizarInstalacaoETeste(dt);
        this.atualizarCapturaESecagem(dt);
        this.atualizarMonstroIA(dt);
        this.atualizarContagemFuga(dt);
        this.verificarBuracoRato();
      }

      if (this.loadout.papel === 'monstro') {
        this.tensaoSuave = THREE.MathUtils.damp(
          this.tensaoSuave,
          this.timerPesadelo > 0 ? 0.85 : this.pesadeloCarga >= 100 ? 0.32 : 0.14,
          4.0,
          dt,
        );
      } else {
        this.atualizarTensao(dt);
      }
      this.atualizarCameraJogo(dt);
      this.atualizarAnimacoes(dt, true, Math.hypot(this.sVel.x, this.sVel.z));
      if (this.debugIA) this.atualizarLinhasDebugIA();
      this.audio.atualizar(dt, this.loadout.papel === 'monstro' ? 0.18 : this.tensaoSuave, true);

      this.timerHud += dt;
      if (this.timerHud >= 0.09) {
        this.timerHud = 0;
        this.emitirSnapshot();
      }
    } else {
      this.audio.atualizar(dt, 0, false);
    }

    this.renderer.render(this.scene, this.camera);
    this.agendarProximoFrame();
  };

  private atualizarAmbienteVisual(): void {
    const ilum = GAME_CONFIG.iluminacao;
    const t = this.tempoTotal * ilum.frequenciaPiscarAbajur;
    const falha =
      Math.sin(t * 2.1) * Math.sin(t * 7.7) > 0.72 || Math.sin(t * 17.3) > 0.94 ? 0.18 : 1.0;
    this.cena.luzAbajurEscrivaninha.intensity = ilum.intensidadeAbajurEscrivaninha * falha;
    this.cena.bulboAbajurEscrivaninha.emissiveIntensity = 2.2 * falha;
    this.cena.luzAbajurCama.intensity = ilum.intensidadeAbajurCama * (0.9 + Math.sin(t * 1.4) * 0.1);

    for (const ab of this.cena.abajures) {
      const ocupado =
        (this.estadoVida === 'preso' && this.abajurAlvo.id === ab.id) ||
        this.bots.some((b) => b.estadoVida === 'preso' && b.abajurAlvo.id === ab.id);
      const pulso = 0.85 + Math.sin(this.tempoTotal * (ocupado ? 9 : 2.2)) * 0.15;
      ab.bulboMat.emissiveIntensity = (ocupado ? 3.2 : 1.15) * pulso;
      ab.haloMat.opacity = ocupado ? 0.55 * pulso : 0.16;
    }

    for (const p of this.pecas) {
      if (p.estado !== 'chao') continue;
      const mesh = this.cena.pecasMeshes.get(p.id);
      if (mesh) {
        mesh.rotation.y = this.tempoTotal * 1.3;
        mesh.position.set(p.x, p.y + Math.sin(this.tempoTotal * 2.8 + p.x) * 0.08, p.z);
      }
    }

    if (this.buracoRatoAberto) {
      const p = 0.8 + Math.sin(this.tempoTotal * 4.5) * 0.2;
      this.cena.buracoRato.interiorMat.emissiveIntensity = 2.2 * p;
      this.cena.buracoRato.haloMat.opacity = 0.55 * p;
      this.cena.buracoRato.luz.intensity = 10 * p;
    }
  }

  private verificarBuracoRato(): void {
    if (!this.buracoRatoAberto && this.contarVivos() === 1) {
      this.buracoRatoAberto = true;
      this.audio.tocarPecaInstalada();
      this.mostrarAviso('Último vivo! Buraco de rato aberto na parede oeste!');
      this.emitirSnapshot();
    }
  }

  private atualizarArmadilha(dt: number): void {
    if (!this.armadilhaAtiva) return;
    this.armadilhaAtiva.tempoRestante -= dt;
    if (this.armadilhaAtiva.tempoRestante <= 0) {
      this.armadilhaAtiva = null;
      this.cena.armadilha.grupo.visible = false;
      return;
    }
    const dM = Math.hypot(this.mPos.x - this.armadilhaAtiva.x, this.mPos.z - this.armadilhaAtiva.z);
    if (this.armadilhaAtiva.tipo === 'caixinha_musica') {
      if (this.estadoIA === 'patrulha' || this.estadoIA === 'investigando') {
        this.registrarBarulho(
          this.armadilhaAtiva.x,
          this.armadilhaAtiva.z,
          'Caixinha de música',
        );
      }
    } else if (dM <= 1.85 && this.estadoIA !== 'atordoado') {
      const dur =
        this.armadilhaAtiva.tipo === 'bolinha_gude'
          ? GAME_CONFIG.fase3.duracaoEscorregarGude
          : GAME_CONFIG.fase3.duracaoCola;
      const msg =
        this.armadilhaAtiva.tipo === 'bolinha_gude'
          ? 'The Thing escorregou nas bolinhas de gude!'
          : 'The Thing ficou preso na cola!';
      this.atordoarMonstro(dur, msg);
      this.armadilhaAtiva = null;
      this.cena.armadilha.grupo.visible = false;
    }
  }

  private atualizarInteracaoAliado(dt: number): void {
    if (!this.interagindoAliadoId || !this.segurandoInteragir) {
      this.interagindoAliadoId = null;
      this.progressoAliado = 0;
      return;
    }
    const bot = this.bots.find((b) => b.id === this.interagindoAliadoId);
    if (!bot || (bot.estadoVida !== 'preso' && bot.estadoVida !== 'amassado')) {
      this.interagindoAliadoId = null;
      this.progressoAliado = 0;
      return;
    }
    const d = Math.hypot(bot.pos.x - this.sPos.x, bot.pos.z - this.sPos.z);
    if (d > GAME_CONFIG.fase3.distanciaInteracaoAliado + 0.6) {
      this.interagindoAliadoId = null;
      this.progressoAliado = 0;
      return;
    }
    const mods = this.getMods();
    const base =
      bot.estadoVida === 'preso' ? GAME_CONFIG.fase3.tempoResgateBase : GAME_CONFIG.fase3.tempoCuraBase;
    this.progressoAliado += (dt * mods.multCura) / base;
    if (this.progressoAliado >= 1) {
      if (bot.estadoVida === 'preso') {
        bot.estadoVida = 'amassado';
        bot.timerInvuln = 3.0;
        this.mostrarAviso(`Você resgatou ${bot.nome}!`);
      } else {
        bot.estadoVida = 'saudavel';
        this.mostrarAviso(`Você curou ${bot.nome}!`);
      }
      this.audio.tocarAcertoTeste();
      this.interagindoAliadoId = null;
      this.progressoAliado = 0;
      this.emitirSnapshot();
    }
  }

  private anunciarBot(b: AtorBot, msg: string): void {
    if (b.timerAvisoBot > 0) return;
    b.timerAvisoBot = GAME_CONFIG.ia.intervaloAvisoBot;
    this.mostrarAviso(`${b.nome}: ${msg}`);
  }

  private atualizarBotsAliados(dt: number): void {
    const carro = GAME_CONFIG.spawn.carro;
    const cfgIA = GAME_CONFIG.ia;
    const cfgSurv = GAME_CONFIG.sobrevivente;

    // Quadro de coordenação ("blackboard"): evita 2 bots irem na mesma peça ou resgate!
    const pecasReservadas = new Set<string>();
    const resgatesReservados = new Set<PersonagemId>();
    const curasReservadas = new Set<PersonagemId>();
    for (const o of this.bots) {
      if (o.estadoVida === 'escapou' || o.estadoVida === 'eliminado') continue;
      if (o.pecaReservadaId) pecasReservadas.add(o.pecaReservadaId);
      if (o.resgateReservadoId) resgatesReservados.add(o.resgateReservadoId);
      if (o.curaReservadaId) curasReservadas.add(o.curaReservadaId);
    }

    for (const b of this.bots) {
      if (b.timerInvuln > 0) b.timerInvuln -= dt;
      if (b.timerAvisoBot > 0) b.timerAvisoBot -= dt;
      if (b.cooldownDistrair > 0) b.cooldownDistrair -= dt;
      if (b.timerReacao > 0) b.timerReacao -= dt;
      if (b.timerHesitacao > 0) b.timerHesitacao -= dt;
      if (b.timerContorno > 0) b.timerContorno -= dt;
      if (b.timerEsconder > 0) b.timerEsconder -= dt;
      if (b.timerReplanejar > 0) b.timerReplanejar -= dt;

      if (b.estadoVida === 'escapou' || b.estadoVida === 'eliminado') continue;

      if (b.estadoVida === 'preso') {
        b.barraSecagem = avancarBarraSecagem(b.barraSecagem, dt, 0.85);
        b.agachado = false;
        b.pecaReservadaId = null;
        b.resgateReservadoId = null;
        b.curaReservadaId = null;
        if (b.barraSecagem >= 1) {
          b.estadoVida = 'eliminado';
          this.mostrarAviso(`${b.nome} ressecou no abajur!`);
        }
        continue;
      }

      if (this.estadoIA === 'carregando' && this.carregandoId === b.id) {
        b.pos.set(this.mPos.x, 0.85, this.mPos.z);
        continue;
      }

      if (b.estadoVida === 'achatado') {
        b.agachado = true;
        b.timerFarelo -= dt;
        if (this.loadout.papel === 'monstro' && b.timerFarelo <= 0) {
          b.timerFarelo = 0.55;
          const modsM = calcularModificadoresMonstro(this.loadout.vantagensMonstro);
          this.soltarFareloEm(b.pos.x, b.pos.z, 0.04, modsM.multDuracaoRastro);
        }
        continue;
      }

      if (b.presoRabisco > 0) {
        b.presoRabisco = Math.max(0, b.presoRabisco - dt);
        continue;
      }

      if (this.loadout.papel === 'monstro' && b.estadoVida === 'amassado') {
        b.timerFarelo -= dt;
        if (b.timerFarelo <= 0) {
          b.timerFarelo = 0.45;
          const modsM = calcularModificadoresMonstro(this.loadout.vantagensMonstro);
          this.soltarFareloEm(b.pos.x, b.pos.z, 0.04, modsM.multDuracaoRastro);
        }
      }

      const dMonstro = Math.hypot(b.pos.x - this.mPos.x, b.pos.z - this.mPos.z);
      // Localiza possíveis alvos de resgate / cura / peça respeitando reservas
      const playerPresoSeguro =
        this.loadout.papel === 'sobrevivente' &&
        this.estadoVida === 'preso' &&
        Math.hypot(this.abajurAlvo.x - this.mPos.x, this.abajurAlvo.z - this.mPos.z) > 6.5 &&
        (!resgatesReservados.has(this.loadout.personagemId) || b.resgateReservadoId === this.loadout.personagemId);

      const botPresoSeguro = this.bots.find(
        (outro) =>
          outro.id !== b.id &&
          outro.estadoVida === 'preso' &&
          Math.hypot(outro.abajurAlvo.x - this.mPos.x, outro.abajurAlvo.z - this.mPos.z) > 6.5 &&
          (!resgatesReservados.has(outro.id) || b.resgateReservadoId === outro.id),
      );

      const botFeridoSeguro = this.bots.find(
        (outro) =>
          outro.id !== b.id &&
          outro.estadoVida === 'amassado' &&
          Math.hypot(outro.pos.x - this.mPos.x, outro.pos.z - this.mPos.z) > 8.5 &&
          (!curasReservadas.has(outro.id) || b.curaReservadaId === outro.id),
      );

      const pecasLivres = this.pecas.filter(
        (p) =>
          p.estado === 'chao' &&
          (!pecasReservadas.has(p.id) || b.pecaReservadaId === p.id),
      );
      const pecaMaisProxima = pecasLivres.sort(
        (a, c) =>
          Math.hypot(a.x - b.pos.x, a.z - b.pos.z) - Math.hypot(c.x - b.pos.x, c.z - b.pos.z),
      )[0] ?? null;

      // Decisão de prioridade com atraso de reação humano (0.2s–0.8s)
      const novaPrio = escolherPrioridadeBot({
        id: b.id,
        distMonstro: dMonstro,
        johnnyAcordando: this.johnnyAcordando,
        estaCarregandoPeca: b.pecaId !== null,
        temAliadoPresoSeguro: Boolean(playerPresoSeguro || botPresoSeguro),
        temAliadoFeridoSeguro: Boolean(botFeridoSeguro),
        temPecaDisponivel: Boolean(pecaMaisProxima),
        estadoVida: b.estadoVida,
        podeDistrair: b.cooldownDistrair <= 0,
      });

      if (novaPrio !== b.prioridade) {
        if (b.timerReacao <= 0) {
          // Atraso de reação realista + pequena chance de hesitação
          b.timerReacao = calcularAtrasoReacao();
          if (Math.random() < cfgIA.chanceHesitacao) {
            b.timerHesitacao =
              cfgIA.duracaoHesitacaoMin +
              Math.random() * (cfgIA.duracaoHesitacaoMax - cfgIA.duracaoHesitacaoMin);
          }
          // Limpa reservas antigas antes de assumir nova tarefa
          if (b.pecaReservadaId && novaPrio !== 'procurar') {
            pecasReservadas.delete(b.pecaReservadaId);
            b.pecaReservadaId = null;
          }
          if (b.resgateReservadoId && novaPrio !== 'resgatar') {
            resgatesReservados.delete(b.resgateReservadoId);
            b.resgateReservadoId = null;
          }
          if (b.curaReservadaId && novaPrio !== 'curar') {
            curasReservadas.delete(b.curaReservadaId);
            b.curaReservadaId = null;
          }
          b.prioridade = novaPrio;
          b.timerReplanejar = 0;
        }
      }

      if (b.timerHesitacao > 0) {
        b.alvoDesc = 'Hesitando...';
        continue;
      }

      let destX = b.alvoWander.x;
      let destY = 0;
      let destZ = b.alvoWander.z;
      let querAgachar = false;
      let correndo = false;

      if (b.prioridade === 'fugir') {
        const dx = b.pos.x - this.mPos.x;
        const dz = b.pos.z - this.mPos.z;
        const len = Math.max(0.1, Math.hypot(dx, dz));
        const jitter = (Math.random() - 0.5) * cfgIA.erroAlvoRaio * 2;
        destX = limitar(b.pos.x + (dx / len) * 14 + jitter, -40, 40);
        destZ = limitar(b.pos.z + (dz / len) * 14 - jitter, -34, 34);
        correndo = true;
        b.alvoDesc = 'Fugindo!';
        this.anunciarBot(b, 'Ele está atrás de mim!');
      } else if (b.prioridade === 'distrair') {
        // Harvey provoca com barulho e corre!
        b.cooldownDistrair = cfgIA.cooldownDistrairHarvey;
        this.anunciarBot(b, 'Ei, monstro! Vem cá!');
        this.registrarBarulho(b.pos.x, b.pos.z, `${b.nome} provocando`, 28);
        const dx = b.pos.x - this.mPos.x;
        const dz = b.pos.z - this.mPos.z;
        const len = Math.max(0.1, Math.hypot(dx, dz));
        destX = limitar(b.pos.x + (dx / len) * 15, -40, 40);
        destZ = limitar(b.pos.z + (dz / len) * 15, -34, 34);
        correndo = true;
        b.alvoDesc = 'Provocando!';
        b.prioridade = 'fugir';
      } else if (b.prioridade === 'esconder') {
        if (!b.esconderijoAtual || b.timerEsconder <= 0) {
          const esc = [...GAME_CONFIG.esconderijos].sort(
            (a, c) =>
              Math.hypot(a.x - b.pos.x, a.z - b.pos.z) -
              Math.hypot(c.x - b.pos.x, c.z - b.pos.z),
          )[0];
          b.esconderijoAtual = { x: esc.x, z: esc.z };
          b.timerEsconder =
            cfgIA.tempoMinEsconder +
            Math.random() * (cfgIA.tempoMaxEsconder - cfgIA.tempoMinEsconder);
          b.alvoDesc = `Escond.: ${esc.nome.split(' ')[0]}`;
        }
        destX = b.esconderijoAtual.x;
        destZ = b.esconderijoAtual.z;
        if (Math.hypot(b.pos.x - destX, b.pos.z - destZ) < 1.8) {
          querAgachar = true;
          b.agachado = true;
          b.alvoDesc = 'Escondido';
          continue;
        }
      } else if (b.prioridade === 'escapar') {
        destX = carro.x;
        destZ = carro.z;
        b.alvoDesc = 'Indo ao carro';
        if (Math.hypot(b.pos.x - carro.x, b.pos.z - carro.z) < 3.2) {
          b.estadoVida = 'escapou';
          this.mostrarAviso(`${b.nome} entrou no carrinho!`);
          continue;
        }
      } else if (b.prioridade === 'resgatar') {
        if (playerPresoSeguro) {
          b.resgateReservadoId = this.loadout.personagemId;
          resgatesReservados.add(this.loadout.personagemId);
          destX = this.abajurAlvo.x;
          destZ = this.abajurAlvo.z;
          b.alvoDesc = 'Resgatando você';
          this.anunciarBot(b, 'Vou te resgatar!');
          if (Math.hypot(b.pos.x - destX, b.pos.z - destZ) < 2.2) {
            this.estadoVida = 'amassado';
            this.timerInvulneravel = 3.0;
            b.resgateReservadoId = null;
            this.audio.tocarAcertoTeste();
            this.mostrarAviso(`${b.nome} resgatou você!`);
            continue;
          }
        } else if (botPresoSeguro) {
          b.resgateReservadoId = botPresoSeguro.id;
          resgatesReservados.add(botPresoSeguro.id);
          destX = botPresoSeguro.abajurAlvo.x;
          destZ = botPresoSeguro.abajurAlvo.z;
          b.alvoDesc = `Resgatar ${botPresoSeguro.nome}`;
          this.anunciarBot(b, `Indo resgatar ${botPresoSeguro.nome}!`);
          if (Math.hypot(b.pos.x - destX, b.pos.z - destZ) < 2.2) {
            botPresoSeguro.estadoVida = 'amassado';
            botPresoSeguro.timerInvuln = 3.0;
            b.resgateReservadoId = null;
            this.mostrarAviso(`${b.nome} resgatou ${botPresoSeguro.nome}!`);
            continue;
          }
        }
      } else if (b.prioridade === 'curar' && botFeridoSeguro) {
        b.curaReservadaId = botFeridoSeguro.id;
        curasReservadas.add(botFeridoSeguro.id);
        destX = botFeridoSeguro.pos.x;
        destZ = botFeridoSeguro.pos.z;
        b.alvoDesc = `Curar ${botFeridoSeguro.nome}`;
        if (Math.hypot(b.pos.x - destX, b.pos.z - destZ) < 2.1) {
          botFeridoSeguro.estadoVida = 'saudavel';
          b.curaReservadaId = null;
          this.mostrarAviso(`${b.nome} curou ${botFeridoSeguro.nome}!`);
          continue;
        }
      } else if (b.prioridade === 'instalar' && b.pecaId) {
        destX = carro.x;
        destZ = carro.z;
        b.alvoDesc = 'Instalando peça';
        if (Math.hypot(b.pos.x - carro.x, b.pos.z - carro.z) < 3.4) {
          const pDef = obterPersonagem(b.id);
          if (this.loadout.papel === 'monstro') {
            const modsM = calcularModificadoresMonstro(this.loadout.vantagensMonstro);
            if (modsM.temVigia && this.ultimoAlertaVigia <= 0) {
              this.vigiaCarroTimer = 4.0;
              this.ultimoAlertaVigia = 5.0;
              this.mostrarAviso(`Vigia: ${b.nome} está mexendo no carrinho!`);
            }
          }
          b.progressoCarro += (dt * pDef.modInstalacao * 0.78) / GAME_CONFIG.objetivo.tempoInstalacaoPeca;
          if (b.progressoCarro >= 1) {
            b.progressoCarro = 0;
            this.instalarPecaPorId(b.pecaId, b.nome);
            b.pecaId = null;
            b.pecaReservadaId = null;
            const rigB = this.cena.sobreviventes.get(b.id);
            if (rigB) rigB.pecaNaMao.visible = false;
          }
          continue;
        }
      } else if (b.prioridade === 'procurar' && pecaMaisProxima) {
        if (b.pecaReservadaId !== pecaMaisProxima.id) {
          b.pecaReservadaId = pecaMaisProxima.id;
          pecasReservadas.add(pecaMaisProxima.id);
          this.anunciarBot(b, `Indo buscar ${pecaMaisProxima.nome}`);
        }
        destX = pecaMaisProxima.x;
        destY = pecaMaisProxima.y;
        destZ = pecaMaisProxima.z;
        b.alvoDesc = `Peça: ${pecaMaisProxima.nome.split(' ')[0]}`;
        if (
          Math.hypot(b.pos.x - destX, b.pos.z - destZ) < 2.2 &&
          Math.abs(b.pos.y - destY) < 1.9
        ) {
          pecaMaisProxima.estado = 'carregada';
          b.pecaId = pecaMaisProxima.id;
          b.pecaReservadaId = null;
          const mesh = this.cena.pecasMeshes.get(pecaMaisProxima.id);
          if (mesh) mesh.visible = false;
          const rigB = this.cena.sobreviventes.get(b.id);
          if (rigB) {
            const matMao = rigB.pecaNaMao.material as THREE.MeshStandardMaterial;
            matMao.color.set(pecaMaisProxima.cor);
            matMao.emissive.set(pecaMaisProxima.cor);
            rigB.pecaNaMao.visible = true;
          }
          this.mostrarAviso(`${b.nome} achou: ${pecaMaisProxima.nome}`);
          b.timerReplanejar = 0;
        }
      } else {
        b.timerWander -= dt;
        if (b.timerWander <= 0 || Math.hypot(b.pos.x - b.alvoWander.x, b.pos.z - b.alvoWander.z) < 2.5) {
          const wp = GAME_CONFIG.waypointsPatrulha[Math.floor(Math.random() * GAME_CONFIG.waypointsPatrulha.length)];
          b.alvoWander = { x: wp.x, z: wp.z };
          b.timerWander = 5.5;
          b.timerReplanejar = 0;
        }
        destX = b.alvoWander.x;
        destZ = b.alvoWander.z;
        b.alvoDesc = 'Explorando zonas';
      }

      // === NAVEGAÇÃO NAVMESH (A* com túneis e pulos!) ===
      if (b.timerReplanejar <= 0 || b.rota.length === 0) {
        b.rota = this.navMesh.encontrarRota(
          { x: b.pos.x, z: b.pos.z, y: b.pos.y },
          { x: destX, z: destZ, y: destY },
          { ehMonstro: false, permitirPulo: true, permitirAgachar: true },
        );
        b.timerReplanejar = GAME_CONFIG.navmesh.intervaloReplanejar + Math.random() * 0.3;
      }

      const noAtual = b.rota[0] ?? { x: destX, y: destY, z: destZ, acao: 'andar' };
      const distNo = Math.hypot(noAtual.x - b.pos.x, noAtual.z - b.pos.z);
      if (distNo <= GAME_CONFIG.navmesh.distanciaChegadaNo && b.rota.length > 1) {
        b.rota.shift();
      }
      const alvoPasso = b.rota[0] ?? noAtual;

      const pDef = obterPersonagem(b.id);
      const fatorPesadelo = this.loadout.papel === 'monstro' && this.timerPesadelo > 0 ? 0.68 : 1.0;
      b.agachado = querAgachar || alvoPasso.acao === 'agachar';
      const velBase = correndo ? cfgIA.velocidadeBotFuga : cfgIA.velocidadeBotBase;
      const vAtual = velBase * pDef.modVelocidade * fatorPesadelo * (b.agachado ? 0.72 : 1.0);

      let dx = alvoPasso.x - b.pos.x;
      let dz = alvoPasso.z - b.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.12) {
        dx /= dist;
        dz /= dist;
        // Desvio lateral suave durante manobra de contorno anti-travamento
        if (b.timerContorno > 0) {
          const px = -dz * b.dirContorno;
          const pz = dx * b.dirContorno;
          dx = dx * 0.35 + px * 0.85;
          dz = dz * 0.35 + pz * 0.85;
          const ml = Math.hypot(dx, dz);
          dx /= ml;
          dz /= ml;
        }

        // Pulo automático quando o link do navmesh pede subida!
        const chaoAtualB = obterAlturaChao(b.pos.x, b.pos.z, b.pos.y, cfgSurv.raioColisao, OBSTACULOS_QUARTO);
        if (
          b.pos.y <= chaoAtualB + 0.06 &&
          (alvoPasso.acao === 'pular' || alvoPasso.y > b.pos.y + 0.45) &&
          !b.agachado
        ) {
          b.velY = cfgSurv.velocidadePulo * pDef.modPulo;
        }

        const altB = b.agachado ? cfgSurv.alturaAgachado : cfgSurv.alturaEmPe;
        const res = resolverColisaoXZ(
          b.pos.x + dx * vAtual * dt,
          b.pos.z + dz * vAtual * dt,
          cfgSurv.raioColisao,
          altB,
          OBSTACULOS_QUARTO,
          b.pos.y,
        );
        b.pos.x = res.x;
        b.pos.z = res.z;

        const chaoNovoB = obterAlturaChao(b.pos.x, b.pos.z, b.pos.y, cfgSurv.raioColisao, OBSTACULOS_QUARTO);
        b.velY -= cfgSurv.gravidade * dt;
        b.pos.y += b.velY * dt;
        if (b.pos.y <= chaoNovoB) {
          b.pos.y = chaoNovoB;
          b.velY = 0;
        }
        b.yaw += diferencaAngular(b.yaw, Math.atan2(dx, dz)) * (1 - Math.exp(-10 * dt));
        b.distanciaPassos += vAtual * dt;
      }

      // === ANTI-TRAVAMENTO (1,5s sem se mover -> recalcular / pular / contornar -> snap) ===
      const moveuDesdeCheck = Math.hypot(
        b.pos.x - b.ultimaPosCheck.x,
        b.pos.z - b.ultimaPosCheck.z,
      );
      if (moveuDesdeCheck >= cfgIA.distanciaMinMovimentoTravado) {
        b.ultimaPosCheck.x = b.pos.x;
        b.ultimaPosCheck.z = b.pos.z;
        b.timerTravado = 0;
        b.tentativasDestravar = 0;
      } else {
        b.timerTravado += dt;
        if (b.timerTravado >= cfgIA.tempoDetectarTravado) {
          b.tentativasDestravar++;
          if (b.tentativasDestravar === 1) {
            // 1ª tentativa: recalcular rota, pular e contornar!
            b.timerContorno = cfgIA.tempoRecuoContorno;
            b.dirContorno *= -1;
            b.velY = cfgSurv.velocidadePulo * 0.85;
            b.rota = this.navMesh.encontrarRota(
              { x: b.pos.x, z: b.pos.z, y: b.pos.y },
              { x: destX, z: destZ, y: destY },
              { ehMonstro: false, permitirPulo: true, permitirAgachar: true },
            );
          } else {
            // Último recurso: volta para o ponto caminhável válido mais próximo!
            const seguro = this.navMesh.encontrarPontoValidoMaisProximo(b.pos.x, b.pos.z, false);
            b.pos.set(seguro.x, 0, seguro.z);
            b.velY = 0;
            b.tentativasDestravar = 0;
            b.rota = [];
            b.timerReplanejar = 0;
          }
          b.timerTravado = 0;
          b.ultimaPosCheck.x = b.pos.x;
          b.ultimaPosCheck.z = b.pos.z;
        }
      }
    }
  }

  private atualizarCameraMenu(dt: number): void {
    const ang = this.tempoTotal * 0.14;
    this._desejado.set(
      Math.sin(ang) * 11.2 + 2.8,
      5.4 + Math.sin(ang * 1.3) * 0.45,
      Math.cos(ang) * 9.5 + 2.2,
    );
    this._alvoOlhar.set(-2.5, 1.5, -0.5);
    const k = 1 - Math.exp(-2.8 * dt);
    this.camPosAtual.lerp(this._desejado, k);
    this.camAlvoAtual.lerp(this._alvoOlhar, k);
    this.camera.position.copy(this.camPosAtual);
    this.camera.lookAt(this.camAlvoAtual);
    this.cena.monstro.garrasPrimeiraPessoa.visible = false;
  }

  private atualizarSobrevivente(dt: number): void {
    const cfg = GAME_CONFIG.sobrevivente;
    const mods = this.getMods();
    if (this.timerInvulneravel > 0) this.timerInvulneravel -= dt;
    if (this.timerImpulsoDano > 0) this.timerImpulsoDano -= dt;

    if (
      this.estadoVida === 'preso' ||
      this.estadoVida === 'escapou' ||
      this.estadoVida === 'eliminado' ||
      (this.estadoIA === 'carregando' && this.carregandoId === this.loadout.personagemId)
    ) {
      this.sVel.set(0, 0, 0);
      return;
    }

    if (this.instalandoPeca || this.interagindoAliadoId) {
      this.sVel.x *= Math.exp(-18 * dt);
      this.sVel.z *= Math.exp(-18 * dt);
      return;
    }

    let moveX = this.inputVirtual.moverX;
    let moveFrente = this.inputVirtual.moverY;
    if (this.teclas.has('KeyA') || this.teclas.has('ArrowLeft')) moveX -= 1;
    if (this.teclas.has('KeyD') || this.teclas.has('ArrowRight')) moveX += 1;
    if (this.teclas.has('KeyW') || this.teclas.has('ArrowUp')) moveFrente += 1;
    if (this.teclas.has('KeyS') || this.teclas.has('ArrowDown')) moveFrente -= 1;

    const mag = Math.hypot(moveX, moveFrente);
    if (mag > 1) {
      moveX /= mag;
      moveFrente /= mag;
    }

    this._frente.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    this._direita.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));

    let velMax = (this.agachado
      ? cfg.velocidadeAgachado
      : this.pecaCarregadaId
        ? cfg.velocidadeCarregandoPeca
        : cfg.velocidadeAndar) * mods.multVelocidade;
    if (this.timerImpulsoDano > 0) {
      velMax += mods.temRolinho ? cfg.velocidadeFeridoExtra * 1.45 : cfg.velocidadeFeridoExtra;
    }

    const alvoVx = (this._frente.x * moveFrente + this._direita.x * moveX) * velMax;
    const alvoVz = (this._frente.z * moveFrente + this._direita.z * moveX) * velMax;

    const taxa = mag > 0.05 ? cfg.aceleracao : cfg.desaceleracao;
    const fLerp = 1 - Math.exp(-taxa * dt);
    this.sVel.x = THREE.MathUtils.lerp(this.sVel.x, alvoVx, fLerp);
    this.sVel.z = THREE.MathUtils.lerp(this.sVel.z, alvoVz, fLerp);

    const tetoAcima = obterTetoAcima(
      this.sPos.x,
      this.sPos.z,
      this.sPos.y,
      cfg.raioColisao,
      OBSTACULOS_QUARTO,
    );
    this.tetoBaixo = this.sPos.y + cfg.alturaEmPe > tetoAcima;

    const noChao = this.sPos.y <= this.chaoAtual + 0.015;
    if (noChao) this.timerCoyote = cfg.tempoCoyote;
    else this.timerCoyote = Math.max(0, this.timerCoyote - dt);

    if (this.timerBufferPulo > 0) this.timerBufferPulo -= dt;

    if (this.timerBufferPulo > 0 && this.timerCoyote > 0 && !this.tetoBaixo) {
      this.sVel.y = cfg.velocidadePulo * mods.multPulo;
      this.timerBufferPulo = 0;
      this.timerCoyote = 0;
      this.agachado = false;
      this.escalaSquashX = 0.85;
      this.escalaSquashY = 1.2;
      this.audio.tocarPulo();
    }

    const alturaAtual = this.agachado ? cfg.alturaAgachado : cfg.alturaEmPe;
    const resolvido = resolverColisaoXZ(
      this.sPos.x + this.sVel.x * dt,
      this.sPos.z + this.sVel.z * dt,
      cfg.raioColisao,
      alturaAtual,
      OBSTACULOS_QUARTO,
      this.sPos.y,
    );
    this.sPos.x = resolvido.x;
    this.sPos.z = resolvido.z;

    const novoChao = obterAlturaChao(
      this.sPos.x,
      this.sPos.z,
      this.sPos.y,
      cfg.raioColisao,
      OBSTACULOS_QUARTO,
    );
    this.chaoAtual = novoChao;

    const novoTeto = obterTetoAcima(
      this.sPos.x,
      this.sPos.z,
      this.sPos.y,
      cfg.raioColisao,
      OBSTACULOS_QUARTO,
    );
    this.tetoBaixo = this.sPos.y + cfg.alturaEmPe > novoTeto;

    this.sVel.y -= cfg.gravidade * dt;
    this.sPos.y += this.sVel.y * dt;

    if (this.sPos.y + alturaAtual > novoTeto) {
      this.sPos.y = Math.max(novoChao, novoTeto - alturaAtual);
      if (this.sVel.y > 0) this.sVel.y = 0;
    }

    if (this.sPos.y <= novoChao) {
      if (this.sVel.y < -3.0) {
        this.escalaSquashX = 1.22;
        this.escalaSquashY = 0.78;
      }
      this.sPos.y = novoChao;
      this.sVel.y = 0;
    }

    const esc = verificarEscondido(
      this.sPos.x,
      this.sPos.z,
      this.agachado,
      OBSTACULOS_QUARTO,
      this.sPos.y,
    );
    this.escondido = esc.escondido;

    const apoiado = this.sPos.y <= this.chaoAtual + 0.02;
    const velHoriz = Math.hypot(this.sVel.x, this.sVel.z);
    if (velHoriz > 0.25) {
      const yawAlvo = Math.atan2(this.sVel.x, this.sVel.z);
      this.sYaw += diferencaAngular(this.sYaw, yawAlvo) * (1 - Math.exp(-15 * dt));
      if (apoiado) {
        this.distanciaPassos += velHoriz * dt;
        this.fasePassoAudio += velHoriz * dt;
        if (this.fasePassoAudio >= (this.agachado ? 1.15 : 1.55)) {
          this.fasePassoAudio = 0;
          this.audio.tocarPasso(this.agachado);
        }
        if (this.estadoVida === 'amassado') {
          this.timerFarelo -= dt;
          if (this.timerFarelo <= 0) {
            this.timerFarelo = cfg.intervaloFarelo;
            this.soltarFarelo();
          }
        }
      }
    }

    this.escalaSquashX = THREE.MathUtils.damp(this.escalaSquashX, 1, 12, dt);
    this.escalaSquashY = THREE.MathUtils.damp(this.escalaSquashY, 1, 12, dt);
  }

  private soltarFarelo(): void {
    this.soltarFareloEm(this.sPos.x, this.sPos.z, this.chaoAtual + 0.04, 1.0);
  }

  private soltarFareloEm(x: number, z: number, y: number, multDuracao = 1.0): void {
    const idx = this.indiceFarelo % 48;
    this.indiceFarelo++;
    const f = this.farelos[idx];
    f.x = x + (Math.random() - 0.5) * 0.25;
    f.y = y;
    f.z = z + (Math.random() - 0.5) * 0.25;
    f.vidaRestante = GAME_CONFIG.sobrevivente.duracaoFarelo * multDuracao;
    this._fareloPos.set(f.x, f.y, f.z);
    this._fareloScale.set(1, 1, 1);
    this._fareloMatrix.compose(this._fareloPos, this._fareloQuat, this._fareloScale);
    this.cena.farelosInstanced.setMatrixAt(idx, this._fareloMatrix);
    this.cena.farelosInstanced.instanceMatrix.needsUpdate = true;
  }

  // === AÇÕES E LOOP DO MONSTRO JOGÁVEL (FASE 4 — THE THING) ===

  public acionarAtaqueMonstro(segurando: boolean): void {
    this.audio.desbloquear();
    if (this.fase !== 'playing' || this.loadout.papel !== 'monstro') return;

    if (segurando) {
      if (this.botCarregadoId) {
        // Pendura o sobrevivente no abajur mais próximo!
        const ab = encontrarAbajurMaisProximo(this.mPos.x, this.mPos.z);
        if (Math.hypot(ab.x - this.mPos.x, ab.z - this.mPos.z) <= GAME_CONFIG.monstroJogador.distanciaPendurarAbajur) {
          const bot = this.bots.find((b) => b.id === this.botCarregadoId);
          this.botCarregadoId = null;
          this.carregandoId = null;
          this.estadoIA = 'patrulha';
          if (bot) {
            bot.capturas++;
            bot.abajurAlvo = ab;
            bot.pos.set(ab.x, 0, ab.z);
            if (bot.capturas >= GAME_CONFIG.captura.maxCapturas) {
              bot.estadoVida = 'eliminado';
              this.mostrarAviso(`${bot.nome} eliminado (3ª captura)!`);
            } else {
              bot.estadoVida = 'preso';
              bot.barraSecagem = 0;
              this.mostrarAviso(`${bot.nome} preso em ${ab.nome}!`);
            }
          }
          this.audio.tocarErroBarulho();
          this.emitirSnapshot();
          return;
        }
      } else {
        // Tenta pegar um sobrevivente achatado próximo!
        const achatado = this.bots.find(
          (b) =>
            b.estadoVida === 'achatado' &&
            Math.hypot(b.pos.x - this.mPos.x, b.pos.z - this.mPos.z) <=
              GAME_CONFIG.monstroJogador.distanciaPegarAchatado,
        );
        if (achatado) {
          this.botCarregadoId = achatado.id;
          this.carregandoId = achatado.id;
          this.estadoIA = 'carregando';
          this.mostrarAviso(`Carregando ${achatado.nome}! Leve ao abajur!`);
          this.audio.tocarPegarPeca();
          this.emitirSnapshot();
          return;
        }
      }

      if (this.timerRecuperacaoMonstro <= 0 && !this.botCarregadoId) {
        this.segurandoAtaqueMonstro = true;
      }
    } else if (this.segurandoAtaqueMonstro) {
      this.segurandoAtaqueMonstro = false;
      this.executarGolpeMonstro(this.cargaInvestida >= 0.92);
      this.cargaInvestida = 0;
    }
  }

  private executarGolpeMonstro(investida: boolean): void {
    if (this.timerRecuperacaoMonstro > 0 || this.botCarregadoId) return;
    const cfg = GAME_CONFIG.monstroJogador;
    const mods = calcularModificadoresMonstro(this.loadout.vantagensMonstro);

    this.timerAnimGarra = 0.28;
    this.audio.tocarDano();
    if (investida) {
      this.timerInvestida = cfg.duracaoInvestida * mods.multDuracaoInvestida;
      this.traumaCamera = 0.35;
      this.mostrarAviso('Investida!');
    }

    // Verifica acerto frontal nos bots sobreviventes
    const dirX = Math.sin(this.mYaw);
    const dirZ = Math.cos(this.mYaw);
    const alcance = investida ? cfg.alcanceGolpe + 1.15 : cfg.alcanceGolpe;
    let acertou = false;

    for (const b of this.bots) {
      if (b.estadoVida !== 'saudavel' && b.estadoVida !== 'amassado') continue;
      if (b.timerInvuln > 0) continue;
      const dx = b.pos.x - this.mPos.x;
      const dz = b.pos.z - this.mPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > alcance) continue;
      const dot = (dx * dirX + dz * dirZ) / Math.max(0.01, dist);
      if (dot < 0.28) continue;

      b.estadoVida = aplicarDanoSobrevivente(b.estadoVida);
      b.timerInvuln = 1.6;
      b.presoRabisco = 0;
      this.pesadeloCarga = limitar(this.pesadeloCarga + cfg.cargaPesadeloPorGolpe, 0, 100);
      this.timerHitstop = 0.055;
      this.traumaCamera = 0.55;
      acertou = true;
      this.mostrarAviso(
        b.estadoVida === 'achatado'
          ? `${b.nome} achatado! Aperte F para carregar!`
          : `Acertou ${b.nome}!`,
      );
      break;
    }

    this.timerRecuperacaoMonstro = cfg.tempoRecuperacaoAtaque * mods.multRecuperacao * (acertou ? 1.05 : 0.85);
    this.estadoIA = 'recuperacao';
    this.emitirSnapshot();
  }

  public acionarRabiscoNoChao(): void {
    this.audio.desbloquear();
    if (this.fase !== 'playing' || this.loadout.papel !== 'monstro') return;
    if (this.rabiscoRecarga > 0) return;

    const cfg = GAME_CONFIG.monstroJogador;
    if (this.rabiscosAtivos.length >= cfg.maxRabiscos) {
      this.rabiscosAtivos.shift();
    }
    this.rabiscosAtivos.push({ x: this.mPos.x, z: this.mPos.z });
    this.sincronizarMalhasRabisco();
    this.rabiscoRecarga = cfg.recargaRabisco;
    this.audio.tocarErroBarulho();
    this.mostrarAviso('Rabisco no chão ativado!');
    this.emitirSnapshot();
  }

  private sincronizarMalhasRabisco(): void {
    for (let i = 0; i < this.cena.rabiscosChao.length; i++) {
      const mesh = this.cena.rabiscosChao[i];
      const trap = this.rabiscosAtivos[i];
      if (trap) {
        mesh.position.set(trap.x, 0, trap.z);
        mesh.visible = true;
      } else {
        mesh.visible = false;
      }
    }
  }

  public acionarEntreDesenhos(): void {
    this.audio.desbloquear();
    if (this.fase !== 'playing' || this.loadout.papel !== 'monstro') return;
    if (this.teleporteRecarga > 0) return;

    const desenhos = GAME_CONFIG.monstroJogador.desenhosParede;
    this.indiceDesenhoAtual = proximoDesenhoParede(this.indiceDesenhoAtual, desenhos.length);
    const destino = desenhos[this.indiceDesenhoAtual];
    this.mPos.set(destino.x, 0, destino.z);
    this.mYaw = destino.yaw;
    this.camYaw = Math.PI + destino.yaw;
    this.teleporteRecarga = GAME_CONFIG.monstroJogador.recargaTeleporte;
    this.traumaCamera = 0.5;
    this.audio.tocarCliqueCamera();
    this.mostrarAviso(`Entre Desenhos: ${destino.nome}`);
    this.emitirSnapshot();
  }

  public acionarPesadelo(): void {
    this.audio.desbloquear();
    if (this.fase !== 'playing' || this.loadout.papel !== 'monstro') return;
    if (this.pesadeloCarga < 100) return;

    this.pesadeloCarga = 0;
    this.timerPesadelo = GAME_CONFIG.monstroJogador.duracaoPesadelo;
    this.traumaCamera = 0.72;
    this.audio.tocarErroBarulho();
    this.mostrarAviso('PESADELO! Todos os bonecos revelados!');
    this.emitirSnapshot();
  }

  private atualizarMonstroJogador(dt: number): void {
    const cfg = GAME_CONFIG.monstroJogador;
    const mods = calcularModificadoresMonstro(this.loadout.vantagensMonstro);

    if (this.rabiscoRecarga > 0) this.rabiscoRecarga = Math.max(0, this.rabiscoRecarga - dt);
    if (this.teleporteRecarga > 0) this.teleporteRecarga = Math.max(0, this.teleporteRecarga - dt);
    if (this.timerPesadelo > 0) this.timerPesadelo = Math.max(0, this.timerPesadelo - dt);
    if (this.vigiaCarroTimer > 0) this.vigiaCarroTimer = Math.max(0, this.vigiaCarroTimer - dt);
    if (this.ultimoAlertaVigia > 0) this.ultimoAlertaVigia = Math.max(0, this.ultimoAlertaVigia - dt);
    if (this.timerAnimGarra > 0) this.timerAnimGarra = Math.max(0, this.timerAnimGarra - dt);
    if (this.timerRecuperacaoMonstro > 0) {
      this.timerRecuperacaoMonstro = Math.max(0, this.timerRecuperacaoMonstro - dt);
      if (this.timerRecuperacaoMonstro <= 0 && !this.botCarregadoId) {
        this.estadoIA = 'patrulha';
      }
    }

    // Carrega o especial Pesadelo ao longo do tempo
    if (this.timerPesadelo <= 0) {
      this.pesadeloCarga = avancarCargaPesadelo(this.pesadeloCarga, dt);
    }

    // Carrega investida enquanto segura botão
    if (this.segurandoAtaqueMonstro) {
      this.cargaInvestida = limitar(this.cargaInvestida + dt / cfg.tempoCargaInvestida, 0, 1);
    }

    // Sincroniza yaw do monstro com a câmera em 1ª pessoa
    this.mYaw = this.camYaw - Math.PI;

    let inputX = this.inputVirtual.moverX;
    let inputY = this.inputVirtual.moverY;
    if (this.teclas.has('KeyA') || this.teclas.has('ArrowLeft')) inputX -= 1;
    if (this.teclas.has('KeyD') || this.teclas.has('ArrowRight')) inputX += 1;
    if (this.teclas.has('KeyW') || this.teclas.has('ArrowUp')) inputY += 1;
    if (this.teclas.has('KeyS') || this.teclas.has('ArrowDown')) inputY -= 1;
    const mag = Math.hypot(inputX, inputY);
    if (mag > 1) {
      inputX /= mag;
      inputY /= mag;
    }

    const velBase = this.botCarregadoId
      ? cfg.velocidadeCarregando
      : this.timerRecuperacaoMonstro > 0
        ? cfg.velocidadeBase * 0.48
        : this.segurandoAtaqueMonstro
          ? cfg.velocidadeBase * 0.65
          : cfg.velocidadeBase;

    let moveX = 0;
    let moveZ = 0;
    if (this.timerInvestida > 0) {
      this.timerInvestida = Math.max(0, this.timerInvestida - dt);
      const vInv = cfg.velocidadeInvestida * mods.multVelInvestida;
      moveX = Math.sin(this.mYaw) * vInv * dt;
      moveZ = Math.cos(this.mYaw) * vInv * dt;
      // Verifica colisão de golpe durante a investida!
      for (const b of this.bots) {
        if ((b.estadoVida === 'saudavel' || b.estadoVida === 'amassado') && b.timerInvuln <= 0) {
          if (Math.hypot(b.pos.x - this.mPos.x, b.pos.z - this.mPos.z) <= 1.85) {
            b.estadoVida = aplicarDanoSobrevivente(b.estadoVida);
            b.timerInvuln = 1.6;
            this.pesadeloCarga = limitar(this.pesadeloCarga + cfg.cargaPesadeloPorGolpe, 0, 100);
            this.audio.tocarDano();
            this.traumaCamera = 0.65;
            this.timerInvestida = 0;
            this.mostrarAviso(`Investida acertou ${b.nome}!`);
            break;
          }
        }
      }
    } else if (mag > 0.05) {
      this._frente.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
      this._direita.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
      moveX = (this._frente.x * inputY + this._direita.x * inputX) * velBase * dt;
      moveZ = (this._frente.z * inputY + this._direita.z * inputX) * velBase * dt;
    }

    if (moveX !== 0 || moveZ !== 0) {
      const res = resolverColisaoXZ(
        this.mPos.x + moveX,
        this.mPos.z + moveZ,
        GAME_CONFIG.monstro.raioColisao,
        2.2,
        OBSTACULOS_QUARTO,
        0,
      );
      this.mPos.x = res.x;
      this.mPos.z = res.z;
    }

    // Pulsa os rabiscos e checa se algum sobrevivente pisou!
    for (let i = 0; i < this.cena.rabiscosChao.length; i++) {
      const g = this.cena.rabiscosChao[i];
      if (!g.visible) continue;
      g.rotation.y = this.tempoTotal * 1.4 + i;
      const trap = this.rabiscosAtivos[i];
      if (!trap) continue;
      const vitima = this.bots.find(
        (b) =>
          (b.estadoVida === 'saudavel' || b.estadoVida === 'amassado') &&
          b.presoRabisco <= 0 &&
          Math.hypot(b.pos.x - trap.x, b.pos.z - trap.z) <= cfg.raioRabisco,
      );
      if (vitima) {
        vitima.presoRabisco = cfg.duracaoRaizRabisco;
        this.rabiscosAtivos.splice(i, 1);
        this.sincronizarMalhasRabisco();
        this.audio.tocarErroBarulho();
        this.mostrarAviso(`${vitima.nome} pisou num Rabisco no Chão!`);
        break;
      }
    }
  }

  private verificarFimPartidaMonstro(): void {
    const vivos = this.contarVivos();
    if (vivos > 0) return;
    const fugas = this.contarFugas();
    if (fugas <= 1) this.finalizarPartida('vitoria_monstro');
    else if (fugas === 2) this.finalizarPartida('empate');
    else this.finalizarPartida('derrota_sobreviventes');
  }

  private atualizarFarelos(dt: number): void {
    let mudou = false;
    const durFade = GAME_CONFIG.sobrevivente.duracaoFadeFarelo;
    for (let i = 0; i < 48; i++) {
      const f = this.farelos[i];
      if (f.vidaRestante <= 0) continue;
      f.vidaRestante = Math.max(0, f.vidaRestante - dt);
      const s = calcularEscalaFarelo(f.vidaRestante, durFade);
      this._fareloPos.set(f.x, f.y, f.z);
      this._fareloScale.set(s, s, s);
      this._fareloMatrix.compose(this._fareloPos, this._fareloQuat, this._fareloScale);
      this.cena.farelosInstanced.setMatrixAt(i, this._fareloMatrix);
      mudou = true;
    }
    if (mudou) {
      this.cena.farelosInstanced.instanceMatrix.needsUpdate = true;
    }
  }

  private atualizarInstalacaoETeste(dt: number): void {
    if (!this.instalandoPeca) return;
    if (!this.pecaCarregadaId || !this.pertoDoCarro() || !this.segurandoInteragir) {
      this.instalandoPeca = false;
      this.testeHabilidade.ativo = false;
      return;
    }

    const mods = this.getMods();
    this.progressoInstalacao += (dt * mods.multInstalacao) / GAME_CONFIG.objetivo.tempoInstalacaoPeca;

    if (this.testeHabilidade.ativo) {
      this.testeHabilidade.progresso +=
        (dt * mods.multVelTeste) / GAME_CONFIG.objetivo.duracaoTesteHabilidade;
      if (this.testeHabilidade.progresso > 1.0) {
        this.responderTesteHabilidade();
      }
    } else {
      this.timerProximoTeste -= dt;
      if (this.timerProximoTeste <= 0 && this.progressoInstalacao < 0.85) {
        const larguraZona = 0.2 * mods.multZonaTeste;
        const inicio = 0.34 + Math.random() * (0.5 - larguraZona);
        this.testeHabilidade = {
          ativo: true,
          progresso: 0,
          zonaInicio: inicio,
          zonaFim: inicio + larguraZona,
        };
      }
    }

    if (this.progressoInstalacao >= 1) {
      this.instalarPecaPorId(this.pecaCarregadaId, 'Você');
      this.pecaCarregadaId = null;
      this.getRigJogador().pecaNaMao.visible = false;
      this.instalandoPeca = false;
      this.progressoInstalacao = 0;
      this.testeHabilidade.ativo = false;
      this.emitirSnapshot();
    }
  }

  private instalarPecaPorId(pecaId: string, quem: string): void {
    const peca = this.pecas.find((p) => p.id === pecaId);
    if (!peca) return;
    peca.estado = 'instalada';
    const idx = this.pecas.indexOf(peca);
    if (idx >= 0 && this.cena.carro.pecasVisuais[idx]) {
      this.cena.carro.pecasVisuais[idx].visible = true;
    }
    if (peca.id === 'roda_tampinha') {
      this.cena.carro.rodaFaltando.visible = true;
    }
    this.audio.tocarPecaInstalada();

    const instaladas = this.pecas.filter((p) => p.estado === 'instalada').length;
    if (instaladas >= GAME_CONFIG.objetivo.totalPecas && !this.johnnyAcordando) {
      this.johnnyAcordando = true;
      this.tempoFugaRestante = GAME_CONFIG.objetivo.tempoFugaSegundos;
      this.cena.carro.farolMat.emissiveIntensity = 2.8;
      this.cena.carro.luzFarol.intensity = 18;
      this.cena.carro.haloMat.color.setHex(0x4ade80);
      this.cena.carro.haloMat.opacity = 0.45;
      this.mostrarAviso('Johnny acordando! Corram para o carrinho!');
    } else {
      this.mostrarAviso(`${quem} instalou peça (${instaladas}/${GAME_CONFIG.objetivo.totalPecas})`);
    }
  }

  private atualizarCapturaESecagem(dt: number): void {
    if (this.estadoVida !== 'preso') return;
    const mods = this.getMods();

    this.barraSecagem = avancarBarraSecagem(this.barraSecagem, dt, mods.multSecagem);
    if (this.barraSecagem >= 1) {
      this.estadoVida = 'eliminado';
      this.finalizarPartidaComContagem('derrota_ressecado');
      return;
    }

    const podeSozinho = mods.temSegundaForma && !this.usouSegundaForma;
    if (this.segurandoInteragir) {
      const fator = podeSozinho ? 1.0 : 0.45;
      this.progressoSoltarAbajur += (dt * fator) / GAME_CONFIG.captura.tempoEscaparAbajur;
      if (this.progressoSoltarAbajur >= 1) {
        this.progressoSoltarAbajur = 0;
        if (podeSozinho) this.usouSegundaForma = true;
        this.estadoVida = 'amassado';
        this.timerInvulneravel = GAME_CONFIG.captura.tempoPausaAposEscape;
        this.timerImpulsoDano = 1.4;
        this.audio.tocarPulo();
        this.mostrarAviso(podeSozinho ? 'Segunda Forma! Escapou do abajur!' : 'Você se soltou do abajur!');
        this.emitirSnapshot();
      }
    } else {
      this.progressoSoltarAbajur = Math.max(0, this.progressoSoltarAbajur - dt * 0.4);
    }
  }

  private atualizarContagemFuga(dt: number): void {
    if (!this.johnnyAcordando) return;
    this.tempoFugaRestante = Math.max(0, this.tempoFugaRestante - dt);
    if (this.tempoFugaRestante <= 0) {
      this.finalizarPartidaComContagem('derrota_tempo');
    }
  }

  private atualizarMonstroIA(dt: number): void {
    const cfg = GAME_CONFIG.monstro;
    if (this.cooldownAntiCamp > 0) this.cooldownAntiCamp = Math.max(0, this.cooldownAntiCamp - dt);
    if (this.timerMemoriaMonstro > 0) {
      this.timerMemoriaMonstro = Math.max(0, this.timerMemoriaMonstro - dt);
      if (this.timerMemoriaMonstro <= 0) this.ouvindoBarulho = false;
    }
    if (this.timerReplanejarMonstro > 0) this.timerReplanejarMonstro -= dt;
    if (this.timerBuscaEsconderijo > 0) this.timerBuscaEsconderijo -= dt;

    // Estado atordoado / escorregado / preso na cola
    if (this.estadoIA === 'atordoado') {
      this.timerAtordoado -= dt;
      this.monstroAlvoDesc = 'Atordoado';
      if (this.timerAtordoado <= 0) {
        this.estadoIA = 'investigando';
        this.timerEstadoIA = 0;
      }
      return;
    }

    // Carregando jogador ou bot até o abajur mais próximo via navmesh!
    if (this.estadoIA === 'carregando' && this.carregandoId) {
      const carregandoJogador = this.carregandoId === this.loadout.personagemId;
      const bot = carregandoJogador ? null : this.bots.find((b) => b.id === this.carregandoId) ?? null;
      const alvoAbajur = carregandoJogador ? this.abajurAlvo : bot?.abajurAlvo ?? this.abajurAlvo;
      this.monstroAlvoDesc = `Levando ao ${alvoAbajur.nome}`;

      const d = Math.hypot(alvoAbajur.x - this.mPos.x, alvoAbajur.z - this.mPos.z);
      if (d <= 1.2) {
        if (carregandoJogador) {
          this.estadoVida = 'preso';
          this.sPos.set(alvoAbajur.x, 0, alvoAbajur.z);
          this.mostrarAviso(`Preso no ${alvoAbajur.nome}!`);
        } else if (bot) {
          bot.estadoVida = 'preso';
          bot.pos.set(alvoAbajur.x, 0, alvoAbajur.z);
          this.mostrarAviso(`${bot.nome} preso no ${alvoAbajur.nome}!`);
        }
        this.carregandoId = null;
        this.estadoIA = 'patrulha';
        this.escolherNovoAlvoPatrulhaMonstro(alvoAbajur);
        this.emitirSnapshot();
        return;
      }

      if (this.timerReplanejarMonstro <= 0 || this.rotaMonstro.length === 0) {
        this.rotaMonstro = this.navMesh.encontrarRota(this.mPos, alvoAbajur, { ehMonstro: true });
        this.timerReplanejarMonstro = GAME_CONFIG.navmesh.intervaloReplanejar;
      }
      const no = this.rotaMonstro[0] ?? { x: alvoAbajur.x, y: 0, z: alvoAbajur.z, acao: 'andar' };
      if (Math.hypot(no.x - this.mPos.x, no.z - this.mPos.z) <= 1.1 && this.rotaMonstro.length > 1) {
        this.rotaMonstro.shift();
      }
      const passo = this.rotaMonstro[0] ?? no;
      const dx = passo.x - this.mPos.x;
      const dz = passo.z - this.mPos.z;
      const l = Math.max(0.05, Math.hypot(dx, dz));
      const nx = dx / l;
      const nz = dz / l;
      this.mYaw += diferencaAngular(this.mYaw, Math.atan2(nx, nz)) * (1 - Math.exp(-6 * dt));
      const res = resolverColisaoXZ(
        this.mPos.x + nx * GAME_CONFIG.captura.velocidadeMonstroCarregando * dt,
        this.mPos.z + nz * GAME_CONFIG.captura.velocidadeMonstroCarregando * dt,
        cfg.raioColisao,
        2.5,
        OBSTACULOS_QUARTO,
      );
      this.mPos.x = res.x;
      this.mPos.z = res.z;
      if (carregandoJogador) this.sPos.set(this.mPos.x, 0.85, this.mPos.z);
      else if (bot) bot.pos.set(this.mPos.x, 0.85, this.mPos.z);
      return;
    }

    // Percepção justa: SÓ sabe o que vê ou ouve!
    const mods = this.getMods();
    this.distanciaMonstro = Math.hypot(this.sPos.x - this.mPos.x, this.sPos.z - this.mPos.z);

    let melhorAlvoId: PersonagemId | null = null;
    let melhorDist = Infinity;
    let melhorX = this.ultimoAlvoConhecido.x;
    let melhorZ = this.ultimoAlvoConhecido.z;
    let percebeuAlguem = false;

    const checarCandidato = (
      id: PersonagemId,
      x: number,
      z: number,
      agachado: boolean,
      escondido: boolean,
      seMovendo: boolean,
      multRuido: number,
      disfarcado: boolean,
    ) => {
      const p = monstroPercebeSobrevivente({
        mx: this.mPos.x,
        mz: this.mPos.z,
        mYaw: this.mYaw,
        sx: x,
        sz: z,
        agachado,
        escondido,
        seMovendo,
        multiplicadorRuido: multRuido,
        disfarcado,
        obstaculos: OBSTACULOS_QUARTO,
      });
      if (p.percebe && p.distancia < melhorDist) {
        melhorDist = p.distancia;
        melhorAlvoId = id;
        melhorX = x;
        melhorZ = z;
        percebeuAlguem = true;
      }
    };

    if (this.estadoVida === 'saudavel' || this.estadoVida === 'amassado') {
      const velJ = Math.hypot(this.sVel.x, this.sVel.z);
      checarCandidato(
        this.loadout.personagemId,
        this.sPos.x,
        this.sPos.z,
        this.agachado,
        this.escondido,
        velJ > 0.6,
        mods.multRuido,
        this.timerRemodelar > 0,
      );
    }
    for (const b of this.bots) {
      if (b.estadoVida !== 'saudavel' && b.estadoVida !== 'amassado') continue;
      checarCandidato(b.id, b.pos.x, b.pos.z, b.agachado, b.agachado, true, obterPersonagem(b.id).modRuido, false);
    }

    if (percebeuAlguem) {
      this.timerSemVisao = 0;
      this.alvoPerseguicaoId = melhorAlvoId;
      this.ultimoAlvoConhecido.x = melhorX;
      this.ultimoAlvoConhecido.z = melhorZ;
      this.timerMemoriaMonstro = cfg.tempoMemoriaUltimaPos;
      this.ouvindoBarulho = false;
      this.monstroAlvoDesc = 'Perseguindo alvo!';
    } else {
      this.timerSemVisao += dt;
    }

    // Anti-camping: se ficar perto de um abajur ocupado sem perseguir ninguém, sai dali!
    const abajurOcupadoPerto =
      (this.estadoVida === 'preso' ? this.abajurAlvo : null) ??
      this.bots.find((b) => b.estadoVida === 'preso')?.abajurAlvo ??
      null;
    if (
      abajurOcupadoPerto &&
      Math.hypot(this.mPos.x - abajurOcupadoPerto.x, this.mPos.z - abajurOcupadoPerto.z) < cfg.raioCampAbajur
    ) {
      this.timerCampAbajur += dt;
      if (deveSairDoCampAbajur(this.timerCampAbajur, percebeuAlguem) && this.cooldownAntiCamp <= 0) {
        this.timerCampAbajur = 0;
        this.cooldownAntiCamp = cfg.tempoCooldownAntiCamp;
        this.estadoIA = 'patrulha';
        this.escolherNovoAlvoPatrulhaMonstro(abajurOcupadoPerto);
        this.monstroAlvoDesc = 'Saindo do abajur (anti-camp)';
      }
    } else {
      this.timerCampAbajur = Math.max(0, this.timerCampAbajur - dt * 0.6);
    }

    let destinoX = this.ultimoAlvoConhecido.x;
    let destinoZ = this.ultimoAlvoConhecido.z;
    if (this.estadoIA === 'patrulha') {
      const wp = GAME_CONFIG.waypointsPatrulha[this.waypointAtual];
      destinoX = wp.x;
      destinoZ = wp.z;
    }

    const distDestino = Math.hypot(destinoX - this.mPos.x, destinoZ - this.mPos.z);
    const chegouNoAlvo = distDestino <= cfg.distanciaChegadaWaypoint;

    const estadoAnterior = this.estadoIA;
    this.estadoIA = atualizarEstadoIA({
      estadoAtual: this.estadoIA,
      percebeAlvo: percebeuAlguem,
      distanciaAlvo: melhorDist,
      timerEstado: this.timerEstadoIA,
      timerSemVisao: this.timerSemVisao,
      chegouNoAlvo,
    });

    if (this.estadoIA !== estadoAnterior) {
      this.timerEstadoIA = 0;
      this.timerReplanejarMonstro = 0;
      if (this.estadoIA === 'preparando_ataque') {
        this.golpeAplicadoNesteAtaque = false;
        this.audio.tocarAvisoAtaque();
      } else if (this.estadoIA === 'investigando' && !this.ouvindoBarulho && Math.random() < cfg.chanceProcurarEsconderijo) {
        // Procura em esconderijo próximo da última posição conhecida!
        const esc = [...GAME_CONFIG.esconderijos].sort(
          (a, c) =>
            Math.hypot(a.x - this.ultimoAlvoConhecido.x, a.z - this.ultimoAlvoConhecido.z) -
            Math.hypot(c.x - this.ultimoAlvoConhecido.x, c.z - this.ultimoAlvoConhecido.z),
        )[0];
        this.ultimoAlvoConhecido.x = esc.x;
        this.ultimoAlvoConhecido.z = esc.z;
        this.monstroAlvoDesc = `Checando: ${esc.nome.split(' ')[0]}`;
        this.timerBuscaEsconderijo = 3.5;
      }
    } else {
      this.timerEstadoIA += dt;
    }

    if (this.estadoIA === 'patrulha' && chegouNoAlvo) {
      this.timerPausaPatrulha += dt;
      if (this.timerPausaPatrulha >= cfg.tempoPausaPatrulha) {
        this.timerPausaPatrulha = 0;
        this.escolherNovoAlvoPatrulhaMonstro(null);
      }
      return;
    }

    if (this.estadoIA === 'preparando_ataque') {
      const ehJog = !this.alvoPerseguicaoId || this.alvoPerseguicaoId === this.loadout.personagemId;
      const botAlvo = ehJog ? null : this.bots.find((b) => b.id === this.alvoPerseguicaoId) ?? null;
      const ax = botAlvo ? botAlvo.pos.x : this.sPos.x;
      const az = botAlvo ? botAlvo.pos.z : this.sPos.z;
      const ay = botAlvo ? botAlvo.pos.y : this.sPos.y;
      const yawAlvo = Math.atan2(ax - this.mPos.x, az - this.mPos.z);
      this.mYaw += diferencaAngular(this.mYaw, yawAlvo) * (1 - Math.exp(-8 * dt));
      if (!this.golpeAplicadoNesteAtaque && this.timerEstadoIA >= cfg.tempoPreparacaoAtaque * 0.78) {
        this.golpeAplicadoNesteAtaque = true;
        const dGolpe = Math.hypot(ax - this.mPos.x, az - this.mPos.z);
        if (dGolpe <= cfg.alcanceAtaque + 0.55 && Math.abs(ay - this.mPos.y) <= cfg.alcanceVerticalAtaque) {
          if (botAlvo && botAlvo.timerInvuln <= 0) {
            this.registrarDanoBot(botAlvo);
          } else if (!botAlvo && this.timerInvulneravel <= 0) {
            this.registrarDanoSobrevivente();
          }
        }
      }
      return;
    }

    // Planejamento NavMesh A* (corta caminho e contorna zonas!)
    if (this.timerReplanejarMonstro <= 0 || this.rotaMonstro.length === 0) {
      this.rotaMonstro = this.navMesh.encontrarRota(
        this.mPos,
        { x: destinoX, z: destinoZ },
        { ehMonstro: true },
      );
      this.timerReplanejarMonstro = GAME_CONFIG.navmesh.intervaloReplanejar;
    }
    const noM = this.rotaMonstro[0] ?? { x: destinoX, y: 0, z: destinoZ, acao: 'andar' };
    if (Math.hypot(noM.x - this.mPos.x, noM.z - this.mPos.z) <= 1.25 && this.rotaMonstro.length > 1) {
      this.rotaMonstro.shift();
    }
    const passoM = this.rotaMonstro[0] ?? noM;

    let vel: number = cfg.velocidadePatrulha;
    if (this.estadoIA === 'perseguicao') vel = cfg.velocidadePerseguicao;
    else if (this.estadoIA === 'investigando') vel = cfg.velocidadeInvestigacao;
    else if (this.estadoIA === 'recuperacao') vel = cfg.velocidadeRecuperacao;

    const dPasso = Math.hypot(passoM.x - this.mPos.x, passoM.z - this.mPos.z);
    if (dPasso > 0.15) {
      const nx = (passoM.x - this.mPos.x) / dPasso;
      const nz = (passoM.z - this.mPos.z) / dPasso;
      const yawAlvo = Math.atan2(nx, nz);
      this.mYaw += diferencaAngular(this.mYaw, yawAlvo) * (1 - Math.exp(-cfg.velocidadeGiro * dt));

      const resolvido = resolverColisaoXZ(
        this.mPos.x + nx * vel * dt,
        this.mPos.z + nz * vel * dt,
        cfg.raioColisao,
        2.5,
        OBSTACULOS_QUARTO,
      );
      this.mPos.x = resolvido.x;
      this.mPos.z = resolvido.z;
    }

    // Anti-travamento do monstro (1,5s)
    this.timerTravadoMonstro += dt;
    if (this.timerTravadoMonstro >= GAME_CONFIG.ia.tempoDetectarTravado) {
      const moveu = Math.hypot(
        this.mPos.x - this.ultimaPosCheckMonstro.x,
        this.mPos.z - this.ultimaPosCheckMonstro.z,
      );
      if (moveu < GAME_CONFIG.ia.distanciaMinMovimentoTravado) {
        this.tentativasDestravarMonstro++;
        if (this.tentativasDestravarMonstro >= 2) {
          const pVal = this.navMesh.encontrarPontoValidoMaisProximo(this.mPos.x, this.mPos.z, true);
          this.mPos.set(pVal.x, 0, pVal.z);
          this.tentativasDestravarMonstro = 0;
        }
        this.rotaMonstro = [];
        this.escolherNovoAlvoPatrulhaMonstro(null);
      } else {
        this.tentativasDestravarMonstro = 0;
      }
      this.timerTravadoMonstro = 0;
      this.ultimaPosCheckMonstro.x = this.mPos.x;
      this.ultimaPosCheckMonstro.z = this.mPos.z;
    }
  }

  private escolherNovoAlvoPatrulhaMonstro(evitar: Vetor2D | null): void {
    const pecasChao = this.pecas.filter((p) => p.estado === 'chao');
    if (pecasChao.length > 0 && Math.random() < GAME_CONFIG.monstro.chancePatrulharPeca) {
      const p = pecasChao[Math.floor(Math.random() * pecasChao.length)];
      if (!evitar || Math.hypot(p.x - evitar.x, p.z - evitar.z) > 10) {
        this.ultimoAlvoConhecido.x = p.x;
        this.ultimoAlvoConhecido.z = p.z;
        this.monstroAlvoDesc = `Patrulha peça (${p.nome.split(' ')[0]})`;
        this.rotaMonstro = this.navMesh.encontrarRota(this.mPos, { x: p.x, z: p.z }, { ehMonstro: true });
        return;
      }
    }
    let idx = (this.waypointAtual + 1) % GAME_CONFIG.waypointsPatrulha.length;
    if (evitar) {
      let melhorDist = -1;
      GAME_CONFIG.waypointsPatrulha.forEach((wp, i) => {
        const d = Math.hypot(wp.x - evitar.x, wp.z - evitar.z);
        if (d > melhorDist && Math.random() < 0.7) {
          melhorDist = d;
          idx = i;
        }
      });
    }
    this.waypointAtual = idx;
    const wp = GAME_CONFIG.waypointsPatrulha[idx];
    this.ultimoAlvoConhecido.x = wp.x;
    this.ultimoAlvoConhecido.z = wp.z;
    this.monstroAlvoDesc = `Patrulha WP ${idx + 1}`;
    this.rotaMonstro = this.navMesh.encontrarRota(this.mPos, wp, { ehMonstro: true });
  }

  private registrarDanoBot(bot: AtorBot): void {
    bot.estadoVida = aplicarDanoSobrevivente(bot.estadoVida);
    bot.timerInvuln = 2.0;
    if (bot.estadoVida === 'achatado') {
      bot.capturas++;
      if (bot.capturas >= GAME_CONFIG.captura.maxCapturas) {
        bot.estadoVida = 'eliminado';
        this.mostrarAviso(`${bot.nome} foi eliminado!`);
        return;
      }
      bot.abajurAlvo = encontrarAbajurMaisProximo(this.mPos.x, this.mPos.z);
      this.carregandoId = bot.id;
      this.estadoIA = 'carregando';
      this.mostrarAviso(`${bot.nome} foi achatado!`);
    } else {
      this.mostrarAviso(`${bot.nome} foi amassado!`);
    }
  }

  private registrarDanoSobrevivente(): void {
    const mods = this.getMods();
    this.estadoVida = aplicarDanoSobrevivente(this.estadoVida);
    this.golpesRecebidos++;
    this.instalandoPeca = false;
    this.interagindoAliadoId = null;
    this.testeHabilidade.ativo = false;
    this.timerRemodelar = 0;
    this.timerInvulneravel = GAME_CONFIG.sobrevivente.invulnerabilidadeDano;
    this.timerImpulsoDano = mods.temRolinho
      ? GAME_CONFIG.sobrevivente.duracaoImpulsoDano * 1.45
      : GAME_CONFIG.sobrevivente.duracaoImpulsoDano;
    this.timerHitstop = 0.06;
    this.traumaCamera = 1.0;
    this.escalaSquashX = 1.38;
    this.escalaSquashY = 0.64;
    this.audio.tocarDano();

    if (this.estadoVida === 'achatado') {
      this.capturas++;
      if (this.capturas >= GAME_CONFIG.captura.maxCapturas) {
        this.estadoVida = 'eliminado';
        this.finalizarPartidaComContagem('derrota_capturas');
        return;
      }
      this.abajurAlvo = encontrarAbajurMaisProximo(this.mPos.x, this.mPos.z);
      this.carregandoId = this.loadout.personagemId;
      this.estadoIA = 'carregando';
      this.mostrarAviso(`Achatado! Indo para ${this.abajurAlvo.nome}`);
    } else {
      const dx = this.sPos.x - this.mPos.x;
      const dz = this.sPos.z - this.mPos.z;
      const dist = Math.max(0.1, Math.hypot(dx, dz));
      this.sVel.x = (dx / dist) * 7.2;
      this.sVel.z = (dz / dist) * 7.2;
    }
    this.emitirSnapshot();
  }

  private finalizarPartidaPorFuga(): void {
    const fugas = this.contarFugas();
    const res1v4 = calcularResultado1v4(fugas);
    // Se o jogador escapou sozinho (buraco de rato ou 1º no carro), garante vitória pessoal se 3+ ou empate/resultado real
    this.finalizarPartida(fugas >= 3 ? 'vitoria' : res1v4 === 'empate' ? 'empate' : 'vitoria');
  }

  private finalizarPartidaComContagem(motivoLocal: ResultadoPartida): void {
    const fugas = this.contarFugas();
    if (fugas >= 3) this.finalizarPartida('vitoria');
    else if (fugas === 2) this.finalizarPartida('empate');
    else this.finalizarPartida(motivoLocal);
  }

  private finalizarPartida(res: ResultadoPartida): void {
    this.resultado = res;
    if (res === 'vitoria') {
      this.audio.tocarVitoria();
    } else {
      this.audio.tocarDano();
    }
    if (this.tempoSobrevivido > this.melhorTempo && res === 'vitoria') {
      this.melhorTempo = this.tempoSobrevivido;
      try {
        localStorage.setItem(STORAGE_BEST_KEY, String(Math.floor(this.melhorTempo)));
      } catch {
        // Ignora
      }
    }
    this.fase = 'gameover';
    document.body.dataset.state = 'gameover';
    this.emitirSnapshot();
  }

  private atualizarTensao(dt: number): void {
    const alvo = calcularTensao(this.distanciaMonstro);
    const extra =
      this.estadoIA === 'perseguicao' || this.estadoIA === 'preparando_ataque' || this.estadoVida === 'preso'
        ? 0.25
        : 0;
    this.tensaoSuave = THREE.MathUtils.damp(
      this.tensaoSuave,
      limitar(alvo + extra, 0, 1),
      GAME_CONFIG.tensao.suavizacao,
      dt,
    );
  }

  private atualizarCameraJogo(dt: number): void {
    this.traumaCamera = Math.max(0, this.traumaCamera - dt * 1.8);
    const shake = this.traumaCamera * this.traumaCamera * 0.12;

    if (this.modoCamera === 'monster1p') {
      this.camera.position.set(
        this.mPos.x + (Math.random() - 0.5) * shake,
        GAME_CONFIG.monstro.alturaOlhos + Math.sin(this.tempoTotal * 4.2) * 0.06,
        this.mPos.z + (Math.random() - 0.5) * shake,
      );
      this._camEuler.set(-this.camPitch, this.mYaw + Math.PI, 0, 'YXZ');
      this._camQuat.setFromEuler(this._camEuler);
      this.camera.quaternion.copy(this._camQuat);

      const slash =
        this.timerAnimGarra > 0
          ? Math.sin((this.timerAnimGarra / 0.28) * Math.PI) * 0.95
          : -this.cargaInvestida * 0.45;
      const tremor =
        this.estadoIA === 'atordoado'
          ? Math.sin(this.tempoTotal * 40) * 0.09
          : Math.sin(this.tempoTotal * 18) * 0.012;
      this.cena.monstro.garraEsq1p.rotation.z = tremor - slash * 0.35;
      this.cena.monstro.garraDir1p.rotation.z = -tremor + slash * 0.35;
      this.cena.monstro.garraEsq1p.rotation.x = -slash;
      this.cena.monstro.garraDir1p.rotation.x = -slash;
      this.cena.monstro.garraEsq1p.position.y = -0.36 + Math.sin(this.tempoTotal * 5) * 0.018;
      this.cena.monstro.garraDir1p.position.y = -0.36 + Math.cos(this.tempoTotal * 5) * 0.018;
      return;
    }

    const cfgCam = GAME_CONFIG.camera;
    const altAlvo = this.agachado ? 0.65 : 1.05;
    this._alvoOlhar.set(this.sPos.x, this.sPos.y + altAlvo, this.sPos.z);

    const cosP = Math.cos(this.camPitch);
    const sinP = Math.sin(this.camPitch);
    const dist = this.escondido ? 2.85 : cfgCam.distancia3p;

    let desiredX =
      this._alvoOlhar.x + Math.sin(this.camYaw) * cosP * dist + Math.cos(this.camYaw) * cfgCam.offsetDireita3p;
    let desiredY = this._alvoOlhar.y + sinP * dist + (this.agachado ? 0.52 : 0.82);
    let desiredZ =
      this._alvoOlhar.z + Math.cos(this.camYaw) * cosP * dist - Math.sin(this.camYaw) * cfgCam.offsetDireita3p;

    const halfX = GAME_CONFIG.mapa.larguraX / 2 - 0.55;
    const halfZ = GAME_CONFIG.mapa.comprimentoZ / 2 - 0.55;
    desiredX = limitar(desiredX, -halfX, halfX);
    desiredZ = limitar(desiredZ, -halfZ, halfZ);
    desiredY = limitar(desiredY, 0.72, GAME_CONFIG.mapa.alturaTeto - 0.8);

    this._desejado.set(desiredX, desiredY, desiredZ);
    const k = 1 - Math.exp(-cfgCam.suavizacao3p * dt);
    this.camPosAtual.lerp(this._desejado, k);
    this.camAlvoAtual.lerp(this._alvoOlhar, k);

    this.camera.position.set(
      this.camPosAtual.x + (Math.random() - 0.5) * shake,
      this.camPosAtual.y + (Math.random() - 0.5) * shake,
      this.camPosAtual.z,
    );
    this.camera.lookAt(this.camAlvoAtual);
  }

  private atualizarAnimacoes(_dt: number, emJogo: boolean, velHoriz: number): void {
    const fpsStop = GAME_CONFIG.sobrevivente.fpsStopMotion;

    // Atualiza rig do jogador (oculto quando jogando como Monstro The Thing!)
    const rigS = this.getRigJogador();
    rigS.raiz.visible =
      this.loadout.papel === 'sobrevivente' &&
      this.estadoVida !== 'escapou' &&
      this.estadoVida !== 'eliminado';
    rigS.raiz.position.set(this.sPos.x, this.sPos.y, this.sPos.z);
    rigS.raiz.rotation.y = this.sYaw;
    this.luzJogador.position.set(this.sPos.x, this.sPos.y + 1.45, this.sPos.z);

    const disfarcado = this.timerRemodelar > 0;
    rigS.corpo.visible = !disfarcado;
    rigS.disfarceBloco.visible = disfarcado;

    const tPasso =
      fpsStop > 0
        ? Math.floor(this.distanciaPassos * (fpsStop / 3.0)) * (3.0 / fpsStop)
        : this.distanciaPassos;

    const swing = emJogo && velHoriz > 0.3 && this.estadoVida !== 'preso' ? Math.sin(tPasso * 4.4) * 0.55 : 0;
    const bob = emJogo && velHoriz > 0.3 && this.estadoVida !== 'preso' ? Math.abs(Math.cos(tPasso * 4.4)) * 0.055 : 0;
    const escalaAgachadoY = this.agachado ? 0.62 : 1.0;

    rigS.corpo.position.y = bob;
    rigS.corpo.scale.set(
      this.escalaSquashX * (this.agachado ? 1.1 : 1),
      this.escalaSquashY * escalaAgachadoY,
      this.escalaSquashX * (this.agachado ? 1.1 : 1),
    );
    rigS.pernaEsq.rotation.x = swing;
    rigS.pernaDir.rotation.x = -swing;
    rigS.bracoEsq.rotation.x = -swing * 0.68;
    rigS.bracoDir.rotation.x = swing * 0.68;
    rigS.cabeca.rotation.z = Math.sin(this.tempoTotal * 2.2) * 0.035;

    const flashDano = this.timerInvulneravel > 0 && Math.floor(this.tempoTotal * 14) % 2 === 0;
    for (const mat of rigS.materiaisMassinha) {
      mat.emissive.setHex(flashDano ? 0x6b1818 : 0x000000);
    }

    const alturaSobreChao = Math.max(0, this.sPos.y - this.chaoAtual);
    const fatorAltura = limitar(1 - alturaSobreChao * 0.35, 0.35, 1);
    rigS.sombra.position.y = this.chaoAtual - this.sPos.y + 0.025;
    rigS.sombra.scale.set(fatorAltura, fatorAltura, 1);

    // Atualiza rigs dos 3 bots aliados
    for (const b of this.bots) {
      const rigB = this.cena.sobreviventes.get(b.id);
      if (!rigB) continue;
      rigB.raiz.visible = b.estadoVida !== 'escapou' && b.estadoVida !== 'eliminado';
      rigB.raiz.position.copy(b.pos);
      rigB.raiz.rotation.y = b.yaw;
      rigB.corpo.visible = true;
      rigB.disfarceBloco.visible = false;
      rigB.corpo.scale.set(b.agachado ? 1.08 : 1, b.agachado ? 0.62 : 1, b.agachado ? 1.08 : 1);
      const swingB = b.estadoVida !== 'preso' ? Math.sin(b.distanciaPassos * 4.4) * 0.5 : 0;
      rigB.pernaEsq.rotation.x = swingB;
      rigB.pernaDir.rotation.x = -swingB;
      rigB.bracoEsq.rotation.x = -swingB * 0.65;
      rigB.bracoDir.rotation.x = swingB * 0.65;
      const flashB = b.timerInvuln > 0 && Math.floor(this.tempoTotal * 12) % 2 === 0;
      for (const mat of rigB.materiaisMassinha) {
        mat.emissive.setHex(flashB ? 0x6b1818 : 0x000000);
      }
      const chaoB = obterAlturaChao(b.pos.x, b.pos.z, b.pos.y, 0.3, OBSTACULOS_QUARTO);
      rigB.sombra.position.y = chaoB - b.pos.y + 0.025;
    }

    // Monstro The Thing
    const rigM = this.cena.monstro;
    rigM.raiz.position.set(this.mPos.x, 0, this.mPos.z);
    rigM.raiz.rotation.y = this.mYaw;

    const atord = this.estadoIA === 'atordoado';
    const tremor = atord ? 0.095 : 0.032;
    rigM.corpo.position.set(
      Math.sin(this.tempoTotal * (atord ? 48 : 29)) * tremor,
      atord ? -0.35 : Math.abs(Math.sin(this.tempoTotal * 4.5)) * 0.14,
      Math.cos(this.tempoTotal * (atord ? 52 : 33)) * tremor,
    );
    rigM.corpo.rotation.z = atord ? 0.35 : 0;
    rigM.cabeca.rotation.z = Math.sin(this.tempoTotal * 7.5) * 0.09;

    const preparando = this.estadoIA === 'preparando_ataque';
    const inclinacaoBraco =
      preparando || this.estadoIA === 'carregando' ? -1.4 : Math.sin(this.tempoTotal * 3.8) * 0.22;
    rigM.bracoEsq.rotation.x = inclinacaoBraco;
    rigM.bracoDir.rotation.x = preparando || this.estadoIA === 'carregando' ? -1.4 : -inclinacaoBraco;

    const coneMat = rigM.coneVisao.material as THREE.MeshBasicMaterial;
    coneMat.opacity = atord ? 0.15 : this.estadoIA === 'perseguicao' || preparando ? 0.96 : 0.72;
  }

  private calcularMarcadoresPecas(): MarcadorPecaHud[] {
    const marcadores: MarcadorPecaHud[] = [];
    if (this.loadout.papel === 'monstro') {
      // Revela sobreviventes durante Pesadelo, presos no rabisco ou pendurados no abajur!
      for (const b of this.bots) {
        if (b.estadoVida === 'escapou' || b.estadoVida === 'eliminado') continue;
        const revelado =
          this.timerPesadelo > 0 || b.presoRabisco > 0 || b.estadoVida === 'preso' || b.estadoVida === 'achatado';
        if (!revelado) continue;
        this._projVec.set(b.pos.x, b.pos.y + 1.2, b.pos.z);
        this._projVec.project(this.camera);
        if (this._projVec.z > 1) continue;
        const dist = Math.hypot(b.pos.x - this.mPos.x, b.pos.z - this.mPos.z);
        marcadores.push({
          id: b.id,
          nome: b.nome,
          cor: b.presoRabisco > 0 ? '#ff3b3b' : b.estadoVida === 'preso' ? '#ff9f43' : '#ff6b6b',
          telaX: limitar((this._projVec.x + 1) / 2, 0.06, 0.94),
          telaY: limitar((-this._projVec.y + 1) / 2, 0.14, 0.86),
          distancia: Math.round(dist),
        });
      }
      if (this.vigiaCarroTimer > 0) {
        const c = GAME_CONFIG.spawn.carro;
        this._projVec.set(c.x, 1.4, c.z);
        this._projVec.project(this.camera);
        if (this._projVec.z <= 1) {
          marcadores.push({
            id: 'vigia_carro',
            nome: 'Carro',
            cor: '#ffdf6b',
            telaX: limitar((this._projVec.x + 1) / 2, 0.06, 0.94),
            telaY: limitar((-this._projVec.y + 1) / 2, 0.14, 0.86),
            distancia: Math.round(Math.hypot(c.x - this.mPos.x, c.z - this.mPos.z)),
          });
        }
      }
      return marcadores;
    }

    if (this.loadout.personagemId !== 'melissa') return [];
    const alcance = this.timerLupa > 0 ? 55 : GAME_CONFIG.fase3.alcancePassivaMelissa;
    for (const p of this.pecas) {
      if (p.estado !== 'chao') continue;
      const dist = Math.hypot(p.x - this.sPos.x, p.z - this.sPos.z);
      if (dist > alcance) continue;
      this._projVec.set(p.x, p.y + 0.65, p.z);
      this._projVec.project(this.camera);
      if (this._projVec.z > 1) continue;
      marcadores.push({
        id: p.id,
        nome: p.nome,
        cor: p.cor,
        telaX: limitar((this._projVec.x + 1) / 2, 0.06, 0.94),
        telaY: limitar((-this._projVec.y + 1) / 2, 0.14, 0.86),
        distancia: Math.round(dist),
      });
    }
    return marcadores;
  }

  private emitirSnapshot(): void {
    const pDef = obterPersonagem(this.loadout.personagemId);
    const oDef = obterObjeto(this.loadout.objetoId);
    const mods = this.getMods();
    const pecaAtual = this.pecas.find((p) => p.id === this.pecaCarregadaId) ?? null;

    const retratosBots = this.bots.map((b) => {
      const defB = obterPersonagem(b.id);
      return {
        id: b.id,
        personagemId: b.id,
        nome: b.nome,
        ehJogador: false,
        estadoVida: b.estadoVida,
        capturas: b.capturas,
        barraSecagem: b.barraSecagem,
        corMacacao: defB.corMacacao,
        corTouca: defB.corTouca,
        corPele: defB.corPele,
        levandoPeca: b.pecaId !== null,
      };
    });

    const retratos: RetratoSobreviventeHud[] =
      this.loadout.papel === 'monstro'
        ? retratosBots
        : [
            {
              id: pDef.id,
              personagemId: pDef.id,
              nome: pDef.nome,
              ehJogador: true,
              estadoVida: this.estadoVida,
              capturas: this.capturas,
              barraSecagem: this.barraSecagem,
              corMacacao: pDef.corMacacao,
              corTouca: pDef.corTouca,
              corPele: pDef.corPele,
              levandoPeca: this.pecaCarregadaId !== null,
            },
            ...retratosBots,
          ];

    // Vantagem Olho de Botão: revela distância do monstro se houver abajur ocupado
    let olhoBotaoDistancia: number | null = null;
    if (this.loadout.papel === 'sobrevivente' && mods.temOlhoBotao) {
      const abOcupado =
        this.estadoVida === 'preso'
          ? this.abajurAlvo
          : this.bots.find((b) => b.estadoVida === 'preso')?.abajurAlvo ?? null;
      if (abOcupado) {
        const dM = Math.hypot(this.mPos.x - abOcupado.x, this.mPos.z - abOcupado.z);
        if (dM <= 14) olhoBotaoDistancia = Math.round(dM);
      }
    }

    const botCarregado = this.botCarregadoId
      ? this.bots.find((b) => b.id === this.botCarregadoId)?.nome ?? null
      : null;

    this.onSnapshot({
      papel: this.loadout.papel,
      estadoVida: this.estadoVida,
      personagemId: pDef.id,
      personagemNome: this.loadout.papel === 'monstro' ? 'The Thing' : pDef.nome,
      ativaNome: pDef.ativaNome,
      ativaRecargaRestante: this.ativaRecargaRestante,
      ativaRecargaTotal: pDef.ativaRecarga,
      ativaAtiva: this.timerLupa > 0 || this.timerRemodelar > 0,
      disfarcado: this.timerRemodelar > 0,
      objetoId: oDef.id,
      objetoNome: oDef.nome,
      objetoUsos: this.objetoUsos,
      objetoUsosMax: oDef.usosMax,
      agachado: this.agachado,
      escondido: this.escondido,
      tetoBaixo: this.tetoBaixo,
      noAr: this.sPos.y > this.chaoAtual + 0.05,
      modoCamera: this.modoCamera,
      estadoIA: this.estadoIA,
      tensao: this.tensaoSuave,
      distanciaMonstro: this.distanciaMonstro,
      olhoBotaoDistancia,
      tempoSobrevivido: this.tempoSobrevivido,
      melhorTempo: Math.max(this.melhorTempo, this.tempoSobrevivido),
      golpesRecebidos: this.golpesRecebidos,
      capturas: this.capturas,
      barraSecagem: this.barraSecagem,
      abajurAtualNome: this.abajurAlvo.nome,
      pecasInstaladas: this.pecas.filter((p) => p.estado === 'instalada').length,
      totalPecas: GAME_CONFIG.objetivo.totalPecas,
      pecaCarregadaNome: pecaAtual?.nome ?? null,
      pecaCarregadaCor: pecaAtual?.cor ?? null,
      johnnyAcordando: this.johnnyAcordando,
      buracoRatoAberto: this.buracoRatoAberto,
      tempoFugaRestante: this.tempoFugaRestante,
      areaAtual:
        this.loadout.papel === 'monstro'
          ? obterNomeArea(this.mPos.x, this.mPos.z, false, 0)
          : obterNomeArea(this.sPos.x, this.sPos.z, this.escondido, this.sPos.y),
      mutado: this.audio.isMutado(),
      acaoContexto: this.calcularAcaoContextual(),
      testeHabilidade: { ...this.testeHabilidade },
      retratos,
      marcadoresPecas: this.calcularMarcadoresPecas(),
      avisoAlerta: this.avisoAlerta,
      fugasTotal: this.contarFugas(),
      monstroCargaInvestida: this.cargaInvestida,
      monstroRecuperando: this.timerRecuperacaoMonstro > 0,
      monstroCarregandoNome: botCarregado,
      rabiscoRecarga: this.rabiscoRecarga,
      rabiscoRecargaTotal: GAME_CONFIG.monstroJogador.recargaRabisco,
      rabiscosAtivos: this.rabiscosAtivos.length,
      teleporteRecarga: this.teleporteRecarga,
      teleporteRecargaTotal: GAME_CONFIG.monstroJogador.recargaTeleporte,
      pesadeloCarga: this.pesadeloCarga,
      pesadeloAtivo: this.timerPesadelo > 0,
      eliminadosTotal: this.contarEliminados(),
      debugIA: this.debugIA,
      debugBots: this.bots.map(
        (b): InfoDebugBot => ({
          id: b.id,
          nome: b.nome,
          personalidade: GAME_CONFIG.ia.personalidades[b.id].rotulo,
          prioridade: b.prioridade,
          estadoVida: b.estadoVida,
          alvoDesc: b.alvoDesc,
          nosRota: b.rota.length,
          tempoTravado: Number(b.timerTravado.toFixed(1)),
          reagindo: b.timerReacao > 0,
          agachado: b.agachado,
        }),
      ),
      debugMonstro: {
        estadoIA: this.estadoIA,
        alvoDesc: this.monstroAlvoDesc,
        nosRota: this.rotaMonstro.length,
        tempoCampAbajur: Number(this.timerCampAbajur.toFixed(1)),
        antiCampAtivo: this.cooldownAntiCamp > 0,
        memoriaRestante: Number(this.timerMemoriaMonstro.toFixed(1)),
        ouvindoBarulho: this.ouvindoBarulho,
      } satisfies InfoDebugMonstro,
      resultado: this.resultado,
    });
  }

  public descartar(): void {
    this.destruido = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.aoTeclaPressionada);
    window.removeEventListener('keyup', this.aoTeclaSolta);
    window.removeEventListener('blur', this.limparEntradas);
    document.removeEventListener('visibilitychange', this.aoMudarVisibilidade);
    this.cena.descartar();
    this.audio.descartar();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
