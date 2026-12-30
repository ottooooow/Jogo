import test from 'node:test';
import assert from 'node:assert/strict';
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
  encontrarAbajurMaisProximo,
  monstroPercebeSobrevivente,
  obterAlturaChao,
  obterTetoAcima,
  podeLevantar,
  proximoDesenhoParede,
  resolverColisaoXZ,
  sortearPecasMapa,
  verificarAcertoTesteHabilidade,
  verificarEscondido,
} from './rules';
import { GAME_CONFIG, OBSTACULOS_QUARTO } from './config';
import {
  NavMeshQuarto,
  calcularAtrasoReacao,
  deveSairDoCampAbajur,
  escolherPrioridadeBot,
} from './navmesh';

test('tensão é 0 fora do alcance e 1 na distância crítica', () => {
  assert.equal(calcularTensao(GAME_CONFIG.tensao.distanciaMaxima + 2), 0);
  assert.equal(calcularTensao(GAME_CONFIG.tensao.distanciaCritica - 1), 1);
  const meio = calcularTensao(
    (GAME_CONFIG.tensao.distanciaMaxima + GAME_CONFIG.tensao.distanciaCritica) / 2,
  );
  assert.ok(meio > 0.2 && meio < 0.8);
});

test('boneco em pé colide com a cama, agachado passa por baixo e não consegue levantar debaixo dela', () => {
  const cx = -29.0;
  const cz = 14.0;

  const emPe = resolverColisaoXZ(
    cx,
    cz,
    GAME_CONFIG.sobrevivente.raioColisao,
    GAME_CONFIG.sobrevivente.alturaEmPe,
    OBSTACULOS_QUARTO,
  );
  assert.ok(emPe.x > -20.2 || emPe.x < -38.6 || emPe.z < 4.6 || emPe.z > 24.4);

  const agachado = resolverColisaoXZ(
    cx,
    cz,
    GAME_CONFIG.sobrevivente.raioColisao,
    GAME_CONFIG.sobrevivente.alturaAgachado,
    OBSTACULOS_QUARTO,
  );
  assert.equal(agachado.x, cx);
  assert.equal(agachado.z, cz);

  // Não pode levantar debaixo da cama (evita teleporte!)
  assert.equal(
    podeLevantar(cx, cz, 0, GAME_CONFIG.sobrevivente.raioColisao, GAME_CONFIG.sobrevivente.alturaEmPe, OBSTACULOS_QUARTO),
    false,
  );
  assert.equal(obterTetoAcima(cx, cz, 0, GAME_CONFIG.sobrevivente.raioColisao, OBSTACULOS_QUARTO), 1.05);

  // Escondido embaixo da cama
  const check = verificarEscondido(cx, cz, true, OBSTACULOS_QUARTO, 0);
  assert.equal(check.escondido, true);
  assert.equal(check.nomeArea, 'Embaixo de Cama');

  // Em cima da cama pode levantar normalmente e NÃO conta como escondido
  assert.equal(
    podeLevantar(cx, cz, 2.38, GAME_CONFIG.sobrevivente.raioColisao, GAME_CONFIG.sobrevivente.alturaEmPe, OBSTACULOS_QUARTO),
    true,
  );
  const emCima = verificarEscondido(cx, cz, true, OBSTACULOS_QUARTO, 2.38);
  assert.equal(emCima.escondido, false);
});

test('boneco pode pular e andar por cima dos móveis e brinquedos', () => {
  // Em cima da cama (y = 2.38)
  const chaoCama = obterAlturaChao(-29.0, 14.0, 2.5, GAME_CONFIG.sobrevivente.raioColisao, OBSTACULOS_QUARTO);
  assert.equal(chaoCama, 2.38);

  // Em cima da escrivaninha (y = 2.85)
  const chaoMesa = obterAlturaChao(30.0, -20.0, 2.95, GAME_CONFIG.sobrevivente.raioColisao, OBSTACULOS_QUARTO);
  assert.equal(chaoMesa, 2.85);

  // Em cima do Bloco A (y = 1.35)
  const chaoBlocoA = obterAlturaChao(-9.0, -8.4, 1.45, GAME_CONFIG.sobrevivente.raioColisao, OBSTACULOS_QUARTO);
  assert.equal(chaoBlocoA, 1.35);

  // Pulando acima do Bloco A não sofre colisão lateral
  const livre = resolverColisaoXZ(
    -9.0,
    -8.4,
    GAME_CONFIG.sobrevivente.raioColisao,
    GAME_CONFIG.sobrevivente.alturaEmPe,
    OBSTACULOS_QUARTO,
    1.45,
  );
  assert.equal(livre.x, -9.0);
  assert.equal(livre.z, -8.4);
});

test('farelos de massinha encolhem e somem ao acabar a duração', () => {
  assert.equal(calcularEscalaFarelo(3.0, 1.0), 1);
  assert.equal(calcularEscalaFarelo(0.5, 1.0), 0.5);
  assert.equal(calcularEscalaFarelo(0, 1.0), 0);
  assert.equal(calcularEscalaFarelo(-0.2, 1.0), 0);
});

test('sorteia 6 peças únicas em locais distintos do quarto (incluindo pontos elevados)', () => {
  const pecas = sortearPecasMapa(() => 0.42);
  assert.equal(pecas.length, 6);
  const chaves = new Set(pecas.map((p) => `${p.x},${p.y},${p.z}`));
  assert.equal(chaves.size, 6);
  assert.ok(pecas.every((p) => p.estado === 'chao'));
});

test('teste de habilidade valida acerto e erro com precisão', () => {
  assert.equal(verificarAcertoTesteHabilidade(0.55, 0.45, 0.65), true);
  assert.equal(verificarAcertoTesteHabilidade(0.3, 0.45, 0.65), false);
  assert.equal(verificarAcertoTesteHabilidade(0.8, 0.45, 0.65), false);
});

test('encontra o abajur mais próximo e avança a barra de secagem até 1', () => {
  const ab = encontrarAbajurMaisProximo(-16.2, 27.6);
  assert.equal(ab.id, 'abajur_1');
  const depois = avancarBarraSecagem(0.5, GAME_CONFIG.captura.tempoSecagemTotal / 2);
  assert.equal(depois, 1);
});

test('monstro detecta boneco à frente em campo aberto, mas perde visão atrás de bloco', () => {
  const aberto = monstroPercebeSobrevivente({
    mx: 0,
    mz: 0,
    mYaw: 0,
    sx: 0,
    sz: 6,
    agachado: false,
    escondido: false,
    seMovendo: false,
    obstaculos: [],
  });
  assert.equal(aberto.percebe, true);

  const bloqueado = monstroPercebeSobrevivente({
    mx: 0,
    mz: 0,
    mYaw: 0,
    sx: 0,
    sz: 6,
    agachado: false,
    escondido: false,
    seMovendo: false,
    obstaculos: [
      {
        id: 'muro',
        nome: 'Muro',
        minX: -2,
        maxX: 2,
        minZ: 2.5,
        maxZ: 3.5,
        alturaBase: 0,
        alturaTopo: 3,
        bloqueiaVisao: true,
        permiteEsconder: false,
      },
    ],
  });
  assert.equal(bloqueado.percebe, false);
});

test('dano segue saudavel -> amassado -> achatado', () => {
  assert.equal(aplicarDanoSobrevivente('saudavel'), 'amassado');
  assert.equal(aplicarDanoSobrevivente('amassado'), 'achatado');
  assert.equal(aplicarDanoSobrevivente('achatado'), 'achatado');
});

test('IA do monstro transiciona entre patrulha, perseguição, ataque e recuperação', () => {
  assert.equal(
    atualizarEstadoIA({
      estadoAtual: 'patrulha',
      percebeAlvo: true,
      distanciaAlvo: 6,
      timerEstado: 0,
      timerSemVisao: 0,
      chegouNoAlvo: false,
    }),
    'perseguicao',
  );
  assert.equal(
    atualizarEstadoIA({
      estadoAtual: 'perseguicao',
      percebeAlvo: true,
      distanciaAlvo: 1.2,
      timerEstado: 0,
      timerSemVisao: 0,
      chegouNoAlvo: false,
    }),
    'preparando_ataque',
  );
  assert.equal(
    atualizarEstadoIA({
      estadoAtual: 'atordoado',
      percebeAlvo: true,
      distanciaAlvo: 1.0,
      timerEstado: 0,
      timerSemVisao: 0,
      chegouNoAlvo: false,
    }),
    'atordoado',
  );
});

test('resultado 1v4 segue regra: 3+ vitória, 2 empate, 0-1 vitória do monstro', () => {
  assert.equal(calcularResultado1v4(4), 'vitoria');
  assert.equal(calcularResultado1v4(3), 'vitoria');
  assert.equal(calcularResultado1v4(2), 'empate');
  assert.equal(calcularResultado1v4(1), 'derrota_monstro');
  assert.equal(calcularResultado1v4(0), 'derrota_monstro');
});

test('modificadores combinam personagem + vantagens corretamente e disfarce esconde Eddy parado', () => {
  const modClay = calcularModificadoresSobrevivente(
    {
      papel: 'sobrevivente',
      personagemId: 'claymond',
      vantagens: ['amigo_fiel', 'maos_artesao'],
      objetoId: 'borracha',
      vantagensMonstro: [],
    },
    false,
  );
  assert.ok(modClay.multCura > 1.8);
  assert.ok(modClay.multInstalacao > 1.0); // fraqueza compensada por Mãos de Artesão

  const modEddy = calcularModificadoresSobrevivente(
    {
      papel: 'sobrevivente',
      personagemId: 'eddy',
      vantagens: ['ultima_lasca', 'endurecido'],
      objetoId: 'cola_bastao',
      vantagensMonstro: [],
    },
    true,
  );
  assert.ok(modEddy.multVelocidade > 1.05);
  assert.equal(modEddy.multSecagem, 0.7);

  const disfarcado = monstroPercebeSobrevivente({
    mx: 0,
    mz: 0,
    mYaw: 0,
    sx: 0,
    sz: 4,
    agachado: false,
    escondido: false,
    seMovendo: false,
    disfarcado: true,
    obstaculos: [],
  });
  assert.equal(disfarcado.percebe, false);
});

test('vantagens do monstro, carga de Pesadelo e teleporte entre desenhos', () => {
  const mods = calcularModificadoresMonstro(['faro_giz', 'ponta_afiada']);
  assert.ok(mods.multDuracaoRastro > 1.5);
  assert.ok(mods.multDuracaoInvestida > 1.3);
  assert.equal(mods.temVigia, false);

  const mods2 = calcularModificadoresMonstro(['raiva_infantil', 'vigia']);
  assert.ok(mods2.multRecuperacao < 0.8);
  assert.equal(mods2.temVigia, true);

  assert.equal(avancarCargaPesadelo(99, 5), 100);
  assert.ok(avancarCargaPesadelo(0, 1) > 0);
  assert.equal(proximoDesenhoParede(4, 5), 0);
  assert.equal(proximoDesenhoParede(1, 5), 2);
});

test('navmesh reconhece túneis de rato agacháveis para sobrevivente e bloqueados para monstro', () => {
  const nav = new NavMeshQuarto(OBSTACULOS_QUARTO);
  const celTunel = nav.obterCelulaEm(-41.5, 2.5);
  assert.equal(celTunel.agachavelSobrev, true);
  assert.equal(celTunel.bloqueadaMonstro, true);

  // Ponto válido mais próximo de dentro de uma parede sólida retorna célula caminhável
  const seguro = nav.encontrarPontoValidoMaisProximo(0.0, -4.0, false); // dentro da Torre do Relógio
  const celSegura = nav.obterCelulaEm(seguro.x, seguro.z);
  assert.equal(celSegura.bloqueadaAlta, false);

  // Rota contornando a Torre do Relógio funciona tanto para sobrevivente quanto para monstro
  const rotaSurv = nav.encontrarRota({ x: -4.0, z: -4.0 }, { x: 4.0, z: -4.0 }, { ehMonstro: false });
  assert.ok(rotaSurv.length >= 1);
  const rotaMonstro = nav.encontrarRota({ x: -25.0, z: -20.0 }, { x: 0.0, z: 10.5 }, { ehMonstro: true });
  assert.ok(rotaMonstro.length >= 1);

  // Estante com 3 andares: célula do 1º andar é subível e do 3º andar tem altura > 3.5m
  assert.equal(nav.obterCelulaEm(0.0, -33.2).alturaTopo, 3.95);
});

test('reação dos bots fica entre 0.2s e 0.8s e anti-camp ativa após tempo limite sem perseguição', () => {
  assert.ok(Math.abs(calcularAtrasoReacao(() => 0) - 0.2) < 1e-6);
  assert.ok(Math.abs(calcularAtrasoReacao(() => 1) - 0.8) < 1e-6);
  assert.equal(deveSairDoCampAbajur(GAME_CONFIG.monstro.tempoMaxCampAbajur, false), true);
  assert.equal(deveSairDoCampAbajur(GAME_CONFIG.monstro.tempoMaxCampAbajur + 4, true), false);
  assert.equal(deveSairDoCampAbajur(GAME_CONFIG.monstro.tempoMaxCampAbajur - 1, false), false);
});

test('personalidades dos 4 bots influenciam a escolha de prioridade', () => {
  const prioClaymond = escolherPrioridadeBot({
    id: 'claymond',
    distMonstro: 25,
    johnnyAcordando: false,
    estaCarregandoPeca: false,
    temAliadoPresoSeguro: false,
    temAliadoFeridoSeguro: true,
    temPecaDisponivel: true,
    estadoVida: 'saudavel',
    podeDistrair: false,
  });
  assert.equal(prioClaymond, 'curar');

  const prioMelissa = escolherPrioridadeBot({
    id: 'melissa',
    distMonstro: 25,
    johnnyAcordando: false,
    estaCarregandoPeca: false,
    temAliadoPresoSeguro: false,
    temAliadoFeridoSeguro: true,
    temPecaDisponivel: true,
    estadoVida: 'saudavel',
    podeDistrair: false,
  });
  assert.equal(prioMelissa, 'procurar');

  const prioHarvey = escolherPrioridadeBot({
    id: 'harvey',
    distMonstro: 11,
    johnnyAcordando: false,
    estaCarregandoPeca: false,
    temAliadoPresoSeguro: false,
    temAliadoFeridoSeguro: false,
    temPecaDisponivel: true,
    estadoVida: 'saudavel',
    podeDistrair: true,
  });
  assert.equal(prioHarvey, 'distrair');

  const prioEddy = escolherPrioridadeBot({
    id: 'eddy',
    distMonstro: 10,
    johnnyAcordando: false,
    estaCarregandoPeca: false,
    temAliadoPresoSeguro: false,
    temAliadoFeridoSeguro: false,
    temPecaDisponivel: true,
    estadoVida: 'saudavel',
    podeDistrair: false,
  });
  assert.equal(prioEddy, 'esconder');
});

