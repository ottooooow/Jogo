/**
 * Arquivo central de ajuste — PESADELO DE MASSINHA
 * Etapa 1 (IA avançada + Navmesh + Depuração) & Etapa 2 (Mapa ~2x: 88×76m com 6 zonas).
 *
 * Altere qualquer velocidade, tempo, distância, parâmetro de IA, iluminação ou
 * sensibilidade aqui. Tudo está em metros virtuais (m) e segundos (s).
 */

export const GAME_CONFIG = {
  // === DIMENSÕES DO QUARTO DO JOHNNY (DOBRO: 88×76m!) ===
  mapa: {
    larguraX: 88,          // X vai de -44 até +44
    comprimentoZ: 76,      // Z vai de -38 até +38
    alturaTeto: 16.0,      // Teto gigante do quarto
    margemParede: 0.75,    // Distância mínima das paredes externas
  },

  // === SOBREVIVENTE (BONECO DE MASSINHA) ===
  sobrevivente: {
    velocidadeAndar: 7.8,          // Mais ágil para cruzar as 6 zonas do mapa 2x
    velocidadeCarregandoPeca: 6.75,
    velocidadeAgachado: 4.1,       // Bom ritmo dentro dos túneis de rato e sob a cama
    velocidadeFeridoExtra: 1.45,
    duracaoImpulsoDano: 1.7,
    velocidadePulo: 9.4,           // Pulo ~2.1m para subir degraus/andares da estante
    gravidade: 21.0,
    tempoCoyote: 0.14,
    bufferPulo: 0.15,
    toleranciaSubida: 0.24,
    raioColisao: 0.38,
    alturaEmPe: 1.18,
    alturaAgachado: 0.62,
    aceleracao: 26.0,
    desaceleracao: 22.0,
    fpsStopMotion: 16,
    invulnerabilidadeDano: 2.0,
    intervaloFarelo: 0.42,
    duracaoFarelo: 3.6,
    duracaoFadeFarelo: 1.0,
  },

  // === OBJETIVO: PEÇAS, CARRINHO E FUGA ===
  objetivo: {
    totalPecas: 6,
    distanciaInteracaoPeca: 2.4,
    distanciaVerticalPeca: 1.6,
    distanciaInteracaoCarro: 3.6,
    tempoInstalacaoPeca: 3.4,
    bonusAcertoTeste: 0.9,
    penalidadeErroTeste: 0.7,
    tempoFugaSegundos: 90,
    intervaloTesteHabilidade: 2.2,
    duracaoTesteHabilidade: 1.65,
  },

  // === ABAJURES DE SECAGEM E CAPTURAS ===
  captura: {
    maxCapturas: 3,
    tempoSecagemTotal: 22.0,
    distanciaInteracaoAbajur: 1.6,
    tempoCarregarAteAbajur: 2.2,
    velocidadeMonstroCarregando: 5.0,
    tempoPausaAposEscape: 2.5,
    tempoEscaparAbajur: 2.2,
  },

  // === MONSTRO: THE THING (BOT) ===
  monstro: {
    velocidadePatrulha: 4.5,
    velocidadePerseguicao: 6.5,
    velocidadeInvestigacao: 5.2,
    velocidadeRecuperacao: 2.1,
    raioColisao: 0.56,
    alturaOlhos: 2.35,
    distanciaVisao: 16.5,
    anguloVisaoGraus: 64,
    distanciaAudicao: 6.2,
    distanciaAudicaoAgachado: 2.1,
    distanciaAudicaoBarulho: 32.0,
    alcanceAtaque: 2.0,
    alcanceVerticalAtaque: 2.6,
    tempoPreparacaoAtaque: 0.45,
    tempoRecuperacaoAtaque: 1.75,
    tempoPerdaVisao: 4.5,
    tempoMemoriaUltimaPos: 8.5,    // Lembra última posição vista/ouvida por 8.5s
    distanciaChegadaWaypoint: 1.6,
    tempoPausaPatrulha: 0.85,
    velocidadeGiro: 5.8,
    // Anti-camping nos abajures ocupados
    raioCampAbajur: 9.5,
    tempoMaxCampAbajur: 6.0,       // Sai do abajur após 6s sem perseguição ativa
    tempoCooldownAntiCamp: 10.0,
    chanceProcurarEsconderijo: 0.55,
    chancePatrulharPeca: 0.65,
    raioCorteCaminho: 10.0,
  },

  // === ETAPA 1: NAVEGAÇÃO (NAVMESH + A*) ===
  navmesh: {
    tamanhoCelula: 2.0,            // Grade 44×38 células (leve e rápida no celular!)
    margemAgente: 0.42,            // Folga lateral ao marcar obstáculos altos
    alturaDegrauAndar: 0.35,       // Sobe sozinho se menor que 0.35m
    alturaMaxPulo: 1.55,           // Pode pular até móveis de 1.55m acima do atual
    custoAndar: 1.0,
    custoAgachar: 1.65,            // Prefere caminho livre, mas usa túneis/cama se for atalho
    custoPular: 1.8,               // Permite links de subida/salto entre plataformas
    maxIteracoesAStar: 900,        // Garante resposta instantânea em celular
    distanciaChegadaNo: 1.05,
    intervaloReplanejar: 0.65,
  },

  // === ETAPA 1: IA DOS BOTS (SOBREVIVENTES & ANTI-TRAVAMENTO) ===
  ia: {
    // Reações humanas com pequeno atraso aleatório (0.2s a 0.8s)
    atrasoReacaoMin: 0.2,
    atrasoReacaoMax: 0.8,
    chanceHesitacao: 0.08,
    duracaoHesitacaoMin: 0.25,
    duracaoHesitacaoMax: 0.65,
    erroAlvoRaio: 1.15,            // Pequeno desvio natural no destino
    // Anti-travamento (1.5s)
    tempoDetectarTravado: 1.5,
    distanciaMinMovimentoTravado: 0.45,
    tempoRecuoContorno: 0.75,
    // Velocidades & raios de decisão
    velocidadeBotBase: 5.05,
    velocidadeBotFuga: 5.95,
    distanciaPerigoMonstro: 14.5,
    distanciaPanicoMonstro: 7.5,
    distanciaEsconderMonstro: 12.0,
    tempoMinEsconder: 2.6,
    tempoMaxEsconder: 5.5,
    distanciaDistrairHarvey: 13.5,
    cooldownDistrairHarvey: 14.0,
    intervaloAvisoBot: 3.5,
    // Pesos de personalidade (multiplicadores por ação)
    personalidades: {
      claymond: {
        rotulo: 'Protetor/Cura',
        fugir: 1.0,
        esconder: 0.85,
        resgatar: 1.45,
        curar: 1.55,
        procurar: 0.85,
        instalar: 0.9,
        distrair: 0.4,
      },
      melissa: {
        rotulo: 'Exploradora',
        fugir: 1.0,
        esconder: 0.9,
        resgatar: 1.0,
        curar: 0.75,
        procurar: 1.55,
        instalar: 1.25,
        distrair: 0.45,
      },
      harvey: {
        rotulo: 'Provocador/Ágil',
        fugir: 1.2,
        esconder: 0.55,
        resgatar: 1.05,
        curar: 0.9,
        procurar: 1.0,
        instalar: 0.95,
        distrair: 1.5,
      },
      eddy: {
        rotulo: 'Furtivo/Solitário',
        fugir: 1.15,
        esconder: 1.55,
        resgatar: 0.72,
        curar: 0.75,
        procurar: 1.2,
        instalar: 1.05,
        distrair: 0.3,
      },
    },
  },

  // === TENSÃO E TERROR ===
  tensao: {
    distanciaMaxima: 22.0,
    distanciaCritica: 5.0,
    suavizacao: 4.2,
  },

  // === CÂMERAS ===
  camera: {
    distancia3p: 5.2,
    altura3p: 2.15,
    offsetDireita3p: 0.4,
    fov3p: 65,
    pitchMin3p: -0.32,
    pitchMax3p: 0.8,
    suavizacao3p: 11.5,

    fov1p: 72,
    pitchMin1p: -0.65,
    pitchMax1p: 0.65,

    sensibilidadePadrao: 1.0,
    sensibilidadeBaseX: 0.0056,
    sensibilidadeBaseY: 0.0042,
  },

  // === ILUMINAÇÃO (TERROR NOTURNO, CALIBRADA PARA 88×76m) ===
  iluminacao: {
    corFundo: 0x050811,
    corNeblina: 0x060b16,
    densidadeNeblina: 0.0155,
    exposicao: 0.68,
    intensidadeAmbientePbr: 0.16,
    intensidadeHemi: 0.22,
    intensidadeLuar: 0.56,
    intensidadeRim: 0.18,
    intensidadeAbajurEscrivaninha: 28,
    intensidadeAbajurCama: 22,
    frequenciaPiscarAbajur: 1.0,
  },

  // === POSIÇÕES INICIAIS ===
  spawn: {
    sobrevivente: { x: 0.0, z: 10.5, yaw: Math.PI },
    monstro: { x: -25.0, z: -20.0, yaw: 0.7 },
    carro: { x: 11.5, z: 26.5, yaw: -0.35 },
    buracoRato: { x: -42.2, z: -4.2 }, // Saída oeste dentro do corredor de túneis!
  },

  // === FASE 3: BOTS, HABILIDADES E OBJETOS ===
  fase3: {
    distanciaInteracaoAliado: 2.4,
    tempoResgateBase: 2.2,
    tempoCuraBase: 3.0,
    distanciaBuracoRato: 2.8,
    duracaoLupa: 5.0,
    alcancePassivaMelissa: 15.0,
    duracaoRemodelar: 8.0,
    impulsoEstica: 17.5,
    duracaoAtordoarBorracha: 3.0,
    duracaoCegarLanterna: 3.0,
    duracaoEscorregarGude: 2.8,
    duracaoCola: 2.5,
    duracaoDistracaoMusica: 6.0,
  },

  // === FASE 4: MONSTRO JOGÁVEL (THE THING — SÓ 1ª PESSOA) ===
  monstroJogador: {
    velocidadeBase: 8.0,
    velocidadeCarregando: 5.8,
    velocidadeInvestida: 16.0,
    tempoCargaInvestida: 0.48,
    duracaoInvestida: 0.42,
    tempoRecuperacaoAtaque: 1.5,
    alcanceGolpe: 2.45,
    distanciaPegarAchatado: 2.65,
    distanciaPendurarAbajur: 2.9,
    recargaRabisco: 9.0,
    maxRabiscos: 3,
    raioRabisco: 1.75,
    duracaoRaizRabisco: 3.0,
    recargaTeleporte: 10.0,
    cargaPesadeloPorSeg: 2.8,
    cargaPesadeloPorGolpe: 28,
    duracaoPesadelo: 5.5,
    desenhosParede: [
      { nome: 'Labirinto do Guarda-roupa', x: -24.5, z: -32.2, yaw: 0 },
      { nome: 'Parede da Escrivaninha', x: 22.0, z: -30.5, yaw: 0 },
      { nome: 'Parede Leste (Túnel)', x: 37.2, z: 2.0, yaw: -Math.PI / 2 },
      { nome: 'Área da Cama', x: -34.0, z: 2.5, yaw: Math.PI / 2 },
      { nome: 'Parede da Porta', x: 11.5, z: 33.8, yaw: Math.PI },
    ],
  },

  // === 6 PEÇAS DO CARRINHO ===
  pecasCatalogo: [
    { id: 'pilha_aa', nome: 'Pilha AA', cor: '#e5a93b' },
    { id: 'roda_tampinha', nome: 'Roda de tampinha', cor: '#c93a3a' },
    { id: 'eixo_lapis', nome: 'Eixo de lápis', cor: '#d6c14a' },
    { id: 'volante_botao', nome: 'Volante de botão', cor: '#3c8cd4' },
    { id: 'engrenagem', nome: 'Engrenagem de relógio', cor: '#c9a36b' },
    { id: 'chave_corda', nome: 'Chave de corda', cor: '#b9c2cf' },
  ],

  // 20 pontos espalhados nas 6 zonas (incluindo túneis de rato, andares da estante e cemitério!)
  pontosSpawnPecas: [
    { x: -34.0, z: 14.2, y: 0.0 },    // Área escura sob a cama
    { x: -29.0, z: 14.0, y: 2.38 },   // Em cima da cama
    { x: -32.2, z: -18.0, y: 0.0 },   // Labirinto do guarda-roupa
    { x: -26.3, z: -14.8, y: 1.85 },  // Maleta no guarda-roupa
    { x: -42.0, z: 2.5, y: 0.0 },     // Túnel de rato oeste (agachar!)
    { x: 0.0, z: -33.2, y: 3.95 },    // Estante 3º andar!
    { x: 7.5, z: -33.2, y: 2.55 },    // Estante 2º andar!
    { x: -8.5, z: -32.4, y: 1.15 },   // Estante 1º andar!
    { x: 22.0, z: -35.8, y: 0.0 },    // Túnel de rato norte (agachar!)
    { x: 30.0, z: -20.0, y: 0.0 },    // Embaixo da escrivaninha
    { x: 31.0, z: -19.0, y: 2.85 },   // Em cima da escrivaninha
    { x: 14.6, z: -14.7, y: 1.85 },   // Em cima da mesinha infantil
    { x: 42.0, z: 2.0, y: 0.0 },      // Túnel de rato leste (agachar!)
    { x: 29.8, z: 15.0, y: 0.0 },     // Cemitério de brinquedos (baú)
    { x: 33.4, z: 15.8, y: 1.85 },    // Lápide do baú (escalar!)
    { x: -8.6, z: 0.2, y: 2.35 },     // Cidade de blocos (Bloco B)
    { x: 8.6, z: -8.2, y: 2.25 },     // Cidade de blocos (Bloco C)
    { x: -14.2, z: -4.9, y: 1.25 },   // Trem de brinquedo
    { x: -9.5, z: 21.6, y: 1.56 },    // Pilha de livros sul
    { x: -1.0, z: 28.6, y: 0.95 },    // Almofadas perto da porta
  ],

  // === 5 ABAJURES DE SECAGEM (bem distribuídos nas zonas principais) ===
  abajuresSecagem: [
    { id: 'abajur_1', nome: 'Abajur da Cama', x: -16.2, z: 27.6 },
    { id: 'abajur_2', nome: 'Abajur do Guarda-roupa', x: -17.5, z: -26.5 },
    { id: 'abajur_3', nome: 'Abajur da Estante', x: 9.2, z: -23.0 },
    { id: 'abajur_4', nome: 'Abajur da Escrivaninha', x: 24.5, z: -3.5 },
    { id: 'abajur_5', nome: 'Abajur do Baú', x: 16.5, z: 32.0 },
  ],

  // === ESCONDERIJOS CONHECIDOS (usados por bots e procurados pelo monstro) ===
  esconderijos: [
    { id: 'esc_cama_a', nome: 'Embaixo da Cama (Norte)', x: -29.0, z: 8.6 },
    { id: 'esc_cama_b', nome: 'Embaixo da Cama (Sul)', x: -34.0, z: 18.8 },
    { id: 'esc_escriv', nome: 'Embaixo da Escrivaninha', x: 29.0, z: -18.0 },
    { id: 'esc_mesinha', nome: 'Embaixo da Mesinha', x: 14.6, z: -14.7 },
    { id: 'esc_guarda', nome: 'Canto do Guarda-roupa', x: -37.2, z: -29.2 },
    { id: 'esc_tunel_o', nome: 'Túnel de Rato Oeste', x: -42.0, z: 2.5 },
    { id: 'esc_tunel_n', nome: 'Túnel de Rato Norte', x: 22.0, z: -35.8 },
    { id: 'esc_tunel_l', nome: 'Túnel de Rato Leste', x: 42.0, z: 2.0 },
  ],

  // === PONTOS DE PATRULHA E ROTAS CIRCULARES ===
  waypointsPatrulha: [
    { x: -31.2, z: -22.2 }, // Labirinto Guarda-roupa
    { x: -18.0, z: -22.0 }, // Corredor Guarda-roupa -> Estante
    { x: -8.0, z: -22.0 },  // Frente Estante Oeste
    { x: 6.0, z: -22.0 },   // Frente Estante Leste
    { x: 18.0, z: -26.0 },  // Entre Estante e Escrivaninha
    { x: 22.0, z: -14.0 },  // Entrada Escrivaninha
    { x: 30.0, z: -3.0 },   // Avenida Leste
    { x: 29.8, z: 19.2 },   // Cemitério do Baú (interior)
    { x: 24.0, z: 32.0 },   // Sul do Baú
    { x: 10.0, z: 22.0 },   // Aproximação Carrinho
    { x: -4.0, z: 20.0 },   // Sul Tapete-pista
    { x: -14.0, z: 16.0 },  // Frente Cama
    { x: -15.0, z: 2.0 },   // Avenida Oeste
    { x: -4.0, z: 8.0 },    // Centro-Sul Cidade de Blocos
    { x: 5.5, z: -4.0 },    // Leste da Torre do Relógio
    { x: -5.5, z: -12.0 },  // Norte da Cidade de Blocos
  ],

  // === PREFERÊNCIAS PADRÃO DO HUD MOBILE ===
  hudPadrao: {
    escalaBotoes: 1.0,
    opacidadeHud: 0.88,
    sensibilidadeCamera: 1.0,
  },
} as const;

export type ObstaculoMapa = {
  id: string;
  nome: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  alturaBase: number;
  alturaTopo: number;
  bloqueiaVisao: boolean;
  permiteEsconder: boolean;
  subivel?: boolean; // Padrão true: permite pular e andar por cima!
};

/**
 * Blocos de colisão e plataformas escaláveis do Quarto do Johnny 2× (88×76m).
 * Cada caixa bate exatamente com a geometria 3D construída em sceneBuilder.ts.
 */
export const OBSTACULOS_QUARTO: ObstaculoMapa[] = [
  // =========================================================================
  // 1) LABIRINTO DO GUARDA-ROUPA (Noroeste: X -41..-22, Z -34..-10)
  //    3 saídas: Nordeste, Leste e Sul + divisórias em círculo!
  // =========================================================================
  { id: 'gr-parede-norte', nome: 'Guarda-roupa Norte', minX: -41.0, maxX: -22.0, minZ: -34.0, maxZ: -32.8, alturaBase: 0, alturaTopo: 7.5, bloqueiaVisao: true, permiteEsconder: false, subivel: false },
  { id: 'gr-parede-oeste', nome: 'Guarda-roupa Oeste', minX: -41.0, maxX: -39.8, minZ: -32.8, maxZ: -10.0, alturaBase: 0, alturaTopo: 7.5, bloqueiaVisao: true, permiteEsconder: false, subivel: false },
  { id: 'gr-parede-sul-a', nome: 'Guarda-roupa Sul', minX: -41.0, maxX: -34.2, minZ: -11.2, maxZ: -10.0, alturaBase: 0, alturaTopo: 7.5, bloqueiaVisao: true, permiteEsconder: false, subivel: false },
  { id: 'gr-parede-sul-b', nome: 'Guarda-roupa Sul', minX: -28.2, maxX: -22.0, minZ: -11.2, maxZ: -10.0, alturaBase: 0, alturaTopo: 7.5, bloqueiaVisao: true, permiteEsconder: false, subivel: false },
  { id: 'gr-parede-leste-a', nome: 'Guarda-roupa Leste', minX: -23.2, maxX: -22.0, minZ: -27.5, maxZ: -24.5, alturaBase: 0, alturaTopo: 7.5, bloqueiaVisao: true, permiteEsconder: false, subivel: false },
  { id: 'gr-parede-leste-b', nome: 'Guarda-roupa Leste', minX: -23.2, maxX: -22.0, minZ: -17.5, maxZ: -11.2, alturaBase: 0, alturaTopo: 7.5, bloqueiaVisao: true, permiteEsconder: false, subivel: false },
  // Divisórias internas do labirinto (looping!)
  { id: 'gr-div-1', nome: 'Divisória Guarda-roupa', minX: -35.8, maxX: -34.6, minZ: -27.8, maxZ: -17.2, alturaBase: 0, alturaTopo: 5.5, bloqueiaVisao: true, permiteEsconder: false, subivel: false },
  { id: 'gr-div-2', nome: 'Divisória Guarda-roupa', minX: -30.4, maxX: -29.2, minZ: -26.8, maxZ: -19.2, alturaBase: 0, alturaTopo: 5.5, bloqueiaVisao: true, permiteEsconder: false, subivel: false },
  { id: 'gr-div-3', nome: 'Divisória Guarda-roupa', minX: -34.6, maxX: -29.2, minZ: -27.8, maxZ: -26.6, alturaBase: 0, alturaTopo: 4.5, bloqueiaVisao: true, permiteEsconder: false, subivel: false },
  { id: 'gr-caixa-degrau', nome: 'Caixa de Jogos', minX: -39.2, maxX: -35.8, minZ: -15.6, maxZ: -12.6, alturaBase: 0, alturaTopo: 1.15, bloqueiaVisao: false, permiteEsconder: false, subivel: true },
  { id: 'gr-maleta', nome: 'Pilha de Maletas', minX: -27.8, maxX: -24.8, minZ: -16.2, maxZ: -13.4, alturaBase: 0, alturaTopo: 1.85, bloqueiaVisao: true, permiteEsconder: false, subivel: true },

  // =========================================================================
  // 2) TÚNEIS DE RATO NAS PAREDES (agachar! atalhos secretos só para bonecos)
  // =========================================================================
  // Túnel Oeste (Cama ↔ Guarda-roupa)
  { id: 'tunel-oeste-teto', nome: 'Túnel de Rato Oeste', minX: -43.8, maxX: -40.2, minZ: -8.5, maxZ: 14.0, alturaBase: 1.04, alturaTopo: 3.4, bloqueiaVisao: false, permiteEsconder: true, subivel: true },
  { id: 'tunel-oeste-muro-1', nome: 'Parede Túnel Oeste', minX: -40.8, maxX: -40.0, minZ: -7.5, maxZ: -0.2, alturaBase: 0, alturaTopo: 3.4, bloqueiaVisao: true, permiteEsconder: false, subivel: false },
  { id: 'tunel-oeste-muro-2', nome: 'Parede Túnel Oeste', minX: -40.8, maxX: -40.0, minZ: 5.2, maxZ: 12.8, alturaBase: 0, alturaTopo: 3.4, bloqueiaVisao: true, permiteEsconder: false, subivel: false },
  // Túnel Norte (Estante ↔ Escrivaninha)
  { id: 'tunel-norte-teto', nome: 'Túnel de Rato Norte', minX: 14.5, maxX: 29.5, minZ: -37.8, maxZ: -34.2, alturaBase: 1.04, alturaTopo: 3.2, bloqueiaVisao: false, permiteEsconder: true, subivel: true },
  { id: 'tunel-norte-muro', nome: 'Parede Túnel Norte', minX: 18.2, maxX: 25.8, minZ: -34.6, maxZ: -33.8, alturaBase: 0, alturaTopo: 3.2, bloqueiaVisao: true, permiteEsconder: false, subivel: false },
  // Túnel Leste (Escrivaninha ↔ Baú)
  { id: 'tunel-leste-teto', nome: 'Túnel de Rato Leste', minX: 40.2, maxX: 43.8, minZ: -8.5, maxZ: 12.0, alturaBase: 1.04, alturaTopo: 3.2, bloqueiaVisao: false, permiteEsconder: true, subivel: true },
  { id: 'tunel-leste-muro-1', nome: 'Parede Túnel Leste', minX: 40.0, maxX: 40.8, minZ: -6.8, maxZ: -0.2, alturaBase: 0, alturaTopo: 3.2, bloqueiaVisao: true, permiteEsconder: false, subivel: false },
  { id: 'tunel-leste-muro-2', nome: 'Parede Túnel Leste', minX: 40.0, maxX: 40.8, minZ: 4.6, maxZ: 10.5, alturaBase: 0, alturaTopo: 3.2, bloqueiaVisao: true, permiteEsconder: false, subivel: false },

  // =========================================================================
  // 3) ESTANTE COM VÁRIOS ANDARES (Norte: 3 níveis escaláveis + escadas nos 2 lados!)
  // =========================================================================
  { id: 'estante-fundo', nome: 'Estante Fundo', minX: -13.0, maxX: 13.0, minZ: -36.8, maxZ: -35.6, alturaBase: 0, alturaTopo: 8.6, bloqueiaVisao: true, permiteEsconder: false, subivel: false },
  { id: 'estante-andar-1', nome: 'Estante 1º Andar', minX: -12.6, maxX: 12.6, minZ: -35.6, maxZ: -29.8, alturaBase: 0, alturaTopo: 1.15, bloqueiaVisao: false, permiteEsconder: false, subivel: true },
  { id: 'estante-andar-2', nome: 'Estante 2º Andar', minX: -10.0, maxX: 10.0, minZ: -35.6, maxZ: -30.8, alturaBase: 0, alturaTopo: 2.55, bloqueiaVisao: true, permiteEsconder: false, subivel: true },
  { id: 'estante-andar-3', nome: 'Estante 3º Andar', minX: -6.2, maxX: 6.2, minZ: -35.6, maxZ: -31.8, alturaBase: 0, alturaTopo: 3.95, bloqueiaVisao: true, permiteEsconder: false, subivel: true },
  // Degraus laterais (Oeste e Leste — rotas em círculo!)
  { id: 'estante-esc-esq-1', nome: 'Livros Estante Oeste', minX: -16.4, maxX: -12.8, minZ: -28.8, maxZ: -25.8, alturaBase: 0, alturaTopo: 0.95, bloqueiaVisao: false, permiteEsconder: false, subivel: true },
  { id: 'estante-esc-esq-2', nome: 'Livros Altos Oeste', minX: -15.6, maxX: -12.6, minZ: -33.2, maxZ: -29.4, alturaBase: 0, alturaTopo: 1.95, bloqueiaVisao: false, permiteEsconder: false, subivel: true },
  { id: 'estante-esc-dir-1', nome: 'Livros Estante Leste', minX: 12.8, maxX: 16.4, minZ: -28.8, maxZ: -25.8, alturaBase: 0, alturaTopo: 0.95, bloqueiaVisao: false, permiteEsconder: false, subivel: true },
  { id: 'estante-esc-dir-2', nome: 'Livros Altos Leste', minX: 12.6, maxX: 15.6, minZ: -33.2, maxZ: -29.4, alturaBase: 0, alturaTopo: 1.95, bloqueiaVisao: false, permiteEsconder: false, subivel: true },
  // Atalho frontal
  { id: 'estante-frente-1', nome: 'Pilha de Livros', minX: -2.6, maxX: 2.6, minZ: -29.2, maxZ: -26.8, alturaBase: 0, alturaTopo: 1.05, bloqueiaVisao: false, permiteEsconder: false, subivel: true },

  // =========================================================================
  // 4) CIDADE DE BLOCOS (Centro: Torre do Relógio + ruas circulares + ponte!)
  // =========================================================================
  { id: 'cb-torre', nome: 'Torre do Relógio', minX: -1.8, maxX: 1.8, minZ: -5.8, maxZ: -2.2, alturaBase: 0, alturaTopo: 5.4, bloqueiaVisao: true, permiteEsconder: false, subivel: false },
  { id: 'cb-bloco-a', nome: 'Bloco A', minX: -10.8, maxX: -7.2, minZ: -10.2, maxZ: -6.6, alturaBase: 0, alturaTopo: 1.35, bloqueiaVisao: true, permiteEsconder: false, subivel: true },
  { id: 'cb-bloco-b', nome: 'Bloco B', minX: -10.4, maxX: -6.8, minZ: -1.6, maxZ: 2.0, alturaBase: 0, alturaTopo: 2.35, bloqueiaVisao: true, permiteEsconder: false, subivel: true },
  { id: 'cb-degrau-nw', nome: 'Degrau Bloco B', minX: -6.6, maxX: -4.4, minZ: -1.2, maxZ: 1.2, alturaBase: 0, alturaTopo: 1.05, bloqueiaVisao: false, permiteEsconder: false, subivel: true },
  { id: 'cb-bloco-c', nome: 'Bloco C', minX: 6.8, maxX: 10.4, minZ: -10.0, maxZ: -6.4, alturaBase: 0, alturaTopo: 2.25, bloqueiaVisao: true, permiteEsconder: false, subivel: true },
  { id: 'cb-degrau-ne', nome: 'Degrau Bloco C', minX: 4.4, maxX: 6.6, minZ: -9.4, maxZ: -7.0, alturaBase: 0, alturaTopo: 1.05, bloqueiaVisao: false, permiteEsconder: false, subivel: true },
  { id: 'cb-bloco-d', nome: 'Bloco D', minX: 7.0, maxX: 10.6, minZ: -1.2, maxZ: 2.4, alturaBase: 0, alturaTopo: 1.4, bloqueiaVisao: true, permiteEsconder: false, subivel: true },
  // Ponte de régua (dá para passar agachado por baixo OU andar por cima!)
  { id: 'cb-ponte-sul', nome: 'Ponte de Blocos', minX: -4.8, maxX: 4.8, minZ: 3.2, maxZ: 5.4, alturaBase: 1.05, alturaTopo: 1.65, bloqueiaVisao: false, permiteEsconder: true, subivel: true },
  { id: 'cb-trem', nome: 'Trem de Brinquedo', minX: -16.8, maxX: -11.6, minZ: -6.2, maxZ: -3.6, alturaBase: 0, alturaTopo: 1.25, bloqueiaVisao: false, permiteEsconder: false, subivel: true },
  // Mesinha infantil (esconderijo no caminho para escrivaninha!)
  { id: 'mesinha-tampo', nome: 'Mesinha Infantil', minX: 12.0, maxX: 17.2, minZ: -16.8, maxZ: -12.6, alturaBase: 1.02, alturaTopo: 1.85, bloqueiaVisao: false, permiteEsconder: true, subivel: true },
  { id: 'mesinha-banquinho', nome: 'Banquinho da Mesa', minX: 9.4, maxX: 11.6, minZ: -15.8, maxZ: -13.6, alturaBase: 0, alturaTopo: 0.92, bloqueiaVisao: false, permiteEsconder: false, subivel: true },

  // =========================================================================
  // 5) ESCRIVANINHA DO JOHNNY (Nordeste)
  // =========================================================================
  { id: 'escrivaninha-tampo', nome: 'Escrivaninha', minX: 25.0, maxX: 38.4, minZ: -30.0, maxZ: -12.4, alturaBase: 1.05, alturaTopo: 2.85, bloqueiaVisao: false, permiteEsconder: true, subivel: true },
  { id: 'escrivaninha-gavetas', nome: 'Gaveteiro', minX: 32.0, maxX: 38.4, minZ: -30.0, maxZ: -24.6, alturaBase: 0, alturaTopo: 2.85, bloqueiaVisao: true, permiteEsconder: false, subivel: true },
  { id: 'cadeira-assento', nome: 'Cadeira', minX: 20.2, maxX: 23.8, minZ: -22.8, maxZ: -19.2, alturaBase: 0, alturaTopo: 1.55, bloqueiaVisao: false, permiteEsconder: false, subivel: true },
  { id: 'caixa-escriv', nome: 'Caixa de Papelão', minX: 17.4, maxX: 19.8, minZ: -19.2, maxZ: -16.8, alturaBase: 0, alturaTopo: 0.92, bloqueiaVisao: false, permiteEsconder: false, subivel: true },
  { id: 'escriv-livros', nome: 'Livros da Escrivaninha', minX: 24.8, maxX: 28.2, minZ: -11.4, maxZ: -8.8, alturaBase: 0, alturaTopo: 1.25, bloqueiaVisao: false, permiteEsconder: false, subivel: true },

  // =========================================================================
  // 6) CEMITÉRIO DE BRINQUEDOS NO BAÚ (Sudeste: 3 saídas + lápides em círculo!)
  // =========================================================================
  { id: 'bau-parede-norte-a', nome: 'Baú Norte', minX: 20.0, maxX: 27.2, minZ: 8.2, maxZ: 9.8, alturaBase: 0, alturaTopo: 2.6, bloqueiaVisao: true, permiteEsconder: false, subivel: true },
  { id: 'bau-parede-norte-b', nome: 'Baú Norte', minX: 32.6, maxX: 39.2, minZ: 8.2, maxZ: 9.8, alturaBase: 0, alturaTopo: 2.6, bloqueiaVisao: true, permiteEsconder: false, subivel: true },
  { id: 'bau-parede-leste', nome: 'Baú Leste', minX: 37.6, maxX: 39.2, minZ: 9.8, maxZ: 26.8, alturaBase: 0, alturaTopo: 2.6, bloqueiaVisao: true, permiteEsconder: false, subivel: true },
  { id: 'bau-parede-sul-a', nome: 'Baú Sul', minX: 20.0, maxX: 29.0, minZ: 28.4, maxZ: 30.0, alturaBase: 0, alturaTopo: 2.6, bloqueiaVisao: true, permiteEsconder: false, subivel: true },
  { id: 'bau-parede-sul-b', nome: 'Baú Sul', minX: 34.4, maxX: 39.2, minZ: 28.4, maxZ: 30.0, alturaBase: 0, alturaTopo: 2.6, bloqueiaVisao: true, permiteEsconder: false, subivel: true },
  { id: 'bau-parede-oeste-a', nome: 'Baú Oeste', minX: 20.0, maxX: 21.6, minZ: 9.8, maxZ: 15.6, alturaBase: 0, alturaTopo: 2.4, bloqueiaVisao: true, permiteEsconder: false, subivel: true },
  { id: 'bau-parede-oeste-b', nome: 'Baú Oeste', minX: 20.0, maxX: 21.6, minZ: 22.2, maxZ: 28.4, alturaBase: 0, alturaTopo: 2.4, bloqueiaVisao: true, permiteEsconder: false, subivel: true },
  // Lápides (jogos antigos / blocos quebrados) dentro do cemitério!
  { id: 'bau-lapide-1', nome: 'Lápide de Dominó', minX: 25.2, maxX: 27.0, minZ: 14.8, maxZ: 16.4, alturaBase: 0, alturaTopo: 1.55, bloqueiaVisao: true, permiteEsconder: false, subivel: true },
  { id: 'bau-lapide-2', nome: 'Lápide de Tabuleiro', minX: 32.6, maxX: 34.2, minZ: 14.4, maxZ: 17.2, alturaBase: 0, alturaTopo: 1.85, bloqueiaVisao: true, permiteEsconder: false, subivel: true },
  { id: 'bau-lapide-3', nome: 'Caixa Quebrada', minX: 25.8, maxX: 27.6, minZ: 22.2, maxZ: 24.6, alturaBase: 0, alturaTopo: 1.4, bloqueiaVisao: false, permiteEsconder: false, subivel: true },
  { id: 'bau-tambor-ext', nome: 'Tambor de Brinquedo', minX: 16.4, maxX: 19.2, minZ: 17.6, maxZ: 20.4, alturaBase: 0, alturaTopo: 1.15, bloqueiaVisao: false, permiteEsconder: false, subivel: true },

  // =========================================================================
  // 7) ÁREA ESCURA SOB A CAMA (Sudoeste: labirinto sombrio embaixo + colchão em cima!)
  // =========================================================================
  { id: 'cama-colchao', nome: 'Cama', minX: -38.6, maxX: -20.2, minZ: 4.6, maxZ: 24.4, alturaBase: 1.05, alturaTopo: 2.38, bloqueiaVisao: false, permiteEsconder: true, subivel: true },
  { id: 'cama-pe-1', nome: 'Pé da Cama', minX: -38.3, maxX: -37.4, minZ: 4.9, maxZ: 5.8, alturaBase: 0, alturaTopo: 3.8, bloqueiaVisao: true, permiteEsconder: false, subivel: false },
  { id: 'cama-pe-2', nome: 'Pé da Cama', minX: -21.4, maxX: -20.5, minZ: 4.9, maxZ: 5.8, alturaBase: 0, alturaTopo: 3.8, bloqueiaVisao: true, permiteEsconder: false, subivel: false },
  { id: 'cama-pe-3', nome: 'Pé da Cama', minX: -38.3, maxX: -37.4, minZ: 23.2, maxZ: 24.1, alturaBase: 0, alturaTopo: 5.5, bloqueiaVisao: true, permiteEsconder: false, subivel: false },
  { id: 'cama-pe-4', nome: 'Pé da Cama', minX: -21.4, maxX: -20.5, minZ: 23.2, maxZ: 24.1, alturaBase: 0, alturaTopo: 5.5, bloqueiaVisao: true, permiteEsconder: false, subivel: false },
  { id: 'cama-pilar-int-1', nome: 'Suporte Sob a Cama', minX: -32.0, maxX: -30.4, minZ: 11.6, maxZ: 13.2, alturaBase: 0, alturaTopo: 1.05, bloqueiaVisao: true, permiteEsconder: false, subivel: false },
  { id: 'cama-pilar-int-2', nome: 'Suporte Sob a Cama', minX: -27.2, maxX: -25.6, minZ: 16.4, maxZ: 18.0, alturaBase: 0, alturaTopo: 1.05, bloqueiaVisao: true, permiteEsconder: false, subivel: false },
  // Degraus para subir na cama e no criado-mudo
  { id: 'pufe-cama', nome: 'Almofada', minX: -19.2, maxX: -16.2, minZ: 13.0, maxZ: 16.0, alturaBase: 0, alturaTopo: 0.98, bloqueiaVisao: false, permiteEsconder: false, subivel: true },
  { id: 'caixa-sapatos-cama', nome: 'Caixa de Sapatos', minX: -19.4, maxX: -16.2, minZ: 8.2, maxZ: 11.4, alturaBase: 0, alturaTopo: 1.62, bloqueiaVisao: false, permiteEsconder: false, subivel: true },
  { id: 'criado-mudo', nome: 'Criado-mudo', minX: -38.2, maxX: -32.4, minZ: 26.4, maxZ: 31.4, alturaBase: 0, alturaTopo: 2.32, bloqueiaVisao: true, permiteEsconder: false, subivel: true },
  { id: 'banquinho-criado', nome: 'Banquinho', minX: -31.2, maxX: -28.4, minZ: 27.0, maxZ: 29.8, alturaBase: 0, alturaTopo: 1.15, bloqueiaVisao: false, permiteEsconder: false, subivel: true },

  // =========================================================================
  // 8) SUL / TAPETE-PISTA E ENTRADA DA PORTA
  // =========================================================================
  { id: 'pilha-livros-1', nome: 'Livros Baixos', minX: -11.4, maxX: -7.6, minZ: 16.8, maxZ: 19.8, alturaBase: 0, alturaTopo: 0.78, bloqueiaVisao: false, permiteEsconder: false, subivel: true },
  { id: 'pilha-livros-2', nome: 'Pilha de Livros', minX: -11.2, maxX: -7.8, minZ: 20.2, maxZ: 23.0, alturaBase: 0, alturaTopo: 1.56, bloqueiaVisao: false, permiteEsconder: false, subivel: true },
  { id: 'almofadas-porta', nome: 'Pilha de Almofadas', minX: -3.2, maxX: 1.2, minZ: 26.8, maxZ: 30.4, alturaBase: 0, alturaTopo: 0.95, bloqueiaVisao: false, permiteEsconder: false, subivel: true },
  { id: 'blocos-sul-leste', nome: 'Bloco Sul', minX: 2.6, maxX: 5.4, minZ: 18.0, maxZ: 20.8, alturaBase: 0, alturaTopo: 1.25, bloqueiaVisao: false, permiteEsconder: false, subivel: true },
];
