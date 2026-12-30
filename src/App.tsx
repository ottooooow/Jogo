/**
 * Shell principal — Pesadelo de Massinha (Fase 3: 1 vs 4 completo)
 */
import { useEffect, useRef, useState } from 'react';
import { HudMobile } from './components/HudMobile';
import { PainelConfigHud } from './components/PainelConfigHud';
import { PainelLoadout } from './components/PainelLoadout';
import { TelaTitulo } from './components/TelaTitulo';
import { LOADOUT_PADRAO, obterObjeto, obterPersonagem, type LoadoutPartida } from './game/catalog';
import { GAME_CONFIG } from './game/config';
import { EnginePesadelo } from './game/engine';
import type { FaseTela, PreferenciasHud, SnapshotHud } from './game/types';

const STORAGE_HUD_KEY = 'pesadelo_massinha_hud_prefs';
const STORAGE_LOADOUT_KEY = 'pesadelo_massinha_loadout';

const SNAPSHOT_INICIAL: SnapshotHud = {
  papel: 'sobrevivente',
  estadoVida: 'saudavel',
  personagemId: 'claymond',
  personagemNome: 'Claymond',
  ativaNome: 'Remendo',
  ativaRecargaRestante: 0,
  ativaRecargaTotal: 18,
  ativaAtiva: false,
  disfarcado: false,
  objetoId: 'borracha',
  objetoNome: 'Borracha',
  objetoUsos: 2,
  objetoUsosMax: 2,
  agachado: false,
  escondido: false,
  tetoBaixo: false,
  noAr: false,
  modoCamera: 'survivor3p',
  estadoIA: 'patrulha',
  tensao: 0,
  distanciaMonstro: 14,
  olhoBotaoDistancia: null,
  tempoSobrevivido: 0,
  melhorTempo: 0,
  golpesRecebidos: 0,
  capturas: 0,
  barraSecagem: 0,
  abajurAtualNome: '',
  pecasInstaladas: 0,
  totalPecas: GAME_CONFIG.objetivo.totalPecas,
  pecaCarregadaNome: null,
  pecaCarregadaCor: null,
  johnnyAcordando: false,
  buracoRatoAberto: false,
  tempoFugaRestante: GAME_CONFIG.objetivo.tempoFugaSegundos,
  areaAtual: 'Tapete-pista',
  mutado: false,
  acaoContexto: { tipo: 'nenhuma', rotulo: '', progresso: 0 },
  testeHabilidade: { ativo: false, progresso: 0, zonaInicio: 0.45, zonaFim: 0.65 },
  retratos: [],
  marcadoresPecas: [],
  avisoAlerta: null,
  fugasTotal: 0,
  monstroCargaInvestida: 0,
  monstroRecuperando: false,
  monstroCarregandoNome: null,
  rabiscoRecarga: 0,
  rabiscoRecargaTotal: GAME_CONFIG.monstroJogador.recargaRabisco,
  rabiscosAtivos: 0,
  teleporteRecarga: 0,
  teleporteRecargaTotal: GAME_CONFIG.monstroJogador.recargaTeleporte,
  pesadeloCarga: 0,
  pesadeloAtivo: false,
  eliminadosTotal: 0,
  debugIA: false,
  debugBots: [],
  debugMonstro: {
    estadoIA: 'patrulha',
    alvoDesc: 'Patrulha',
    nosRota: 0,
    tempoCampAbajur: 0,
    antiCampAtivo: false,
    memoriaRestante: 0,
    ouvindoBarulho: false,
  },
  resultado: null,
};

function carregarPrefsHud(): PreferenciasHud {
  try {
    const raw = localStorage.getItem(STORAGE_HUD_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PreferenciasHud>;
      return {
        escalaBotoes: Number(parsed.escalaBotoes) || GAME_CONFIG.hudPadrao.escalaBotoes,
        opacidadeHud: Number(parsed.opacidadeHud) || GAME_CONFIG.hudPadrao.opacidadeHud,
        sensibilidadeCamera:
          Number(parsed.sensibilidadeCamera) || GAME_CONFIG.hudPadrao.sensibilidadeCamera,
      };
    }
  } catch {
    // Padrão
  }
  return { ...GAME_CONFIG.hudPadrao };
}

function carregarLoadout(): LoadoutPartida {
  try {
    const raw = localStorage.getItem(STORAGE_LOADOUT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LoadoutPartida>;
      const p = obterPersonagem(parsed.personagemId ?? 'claymond');
      const o = obterObjeto(parsed.objetoId ?? 'borracha');
      const v = Array.isArray(parsed.vantagens) ? parsed.vantagens.slice(0, 2) : LOADOUT_PADRAO.vantagens;
      const vm = Array.isArray(parsed.vantagensMonstro)
        ? parsed.vantagensMonstro.slice(0, 2)
        : LOADOUT_PADRAO.vantagensMonstro;
      return {
        papel: parsed.papel === 'monstro' ? 'monstro' : 'sobrevivente',
        personagemId: p.id,
        vantagens: v,
        objetoId: o.id,
        vantagensMonstro: vm,
      };
    }
  } catch {
    // Padrão
  }
  return {
    ...LOADOUT_PADRAO,
    vantagens: [...LOADOUT_PADRAO.vantagens],
    vantagensMonstro: [...LOADOUT_PADRAO.vantagensMonstro],
  };
}

function formatarSegundos(seg: number): string {
  const m = Math.floor(seg / 60);
  const s = Math.floor(seg % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<EnginePesadelo | null>(null);

  const [fase, setFase] = useState<FaseTela>('title');
  const [snapshot, setSnapshot] = useState<SnapshotHud>(SNAPSHOT_INICIAL);
  const [configAberta, setConfigAberta] = useState(false);
  const [loadoutAberto, setLoadoutAberto] = useState(false);
  const [prefsHud, setPrefsHud] = useState<PreferenciasHud>(carregarPrefsHud);
  const [loadout, setLoadout] = useState<LoadoutPartida>(carregarLoadout);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    document.body.dataset.state = 'title';
    const engine = new EnginePesadelo(container, (snap) => {
      setSnapshot(snap);
      const bodyState = document.body.dataset.state as FaseTela | undefined;
      if (bodyState && ['title', 'playing', 'paused', 'gameover'].includes(bodyState)) {
        setFase(bodyState);
      }
    });
    engine.setSensibilidadeCamera(prefsHud.sensibilidadeCamera);
    engine.setLoadout(loadout);
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.setFase('playing');
      setFase('playing');
    }

    return () => {
      engine.descartar();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (fase === 'title' && !loadoutAberto && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        iniciarJogo();
      } else if (fase === 'playing' && (e.code === 'Escape' || e.code === 'KeyP')) {
        e.preventDefault();
        pausarJogo();
      } else if (fase === 'paused' && (e.code === 'Escape' || e.code === 'KeyP')) {
        e.preventDefault();
        retomarJogo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fase, loadoutAberto]);

  const atualizarPrefs = (novas: PreferenciasHud) => {
    setPrefsHud(novas);
    engineRef.current?.setSensibilidadeCamera(novas.sensibilidadeCamera);
    try {
      localStorage.setItem(STORAGE_HUD_KEY, JSON.stringify(novas));
    } catch {
      // Ignora
    }
  };

  const atualizarLoadout = (novo: LoadoutPartida) => {
    setLoadout(novo);
    engineRef.current?.setLoadout(novo);
    try {
      localStorage.setItem(STORAGE_LOADOUT_KEY, JSON.stringify(novo));
    } catch {
      // Ignora
    }
  };

  const iniciarJogo = () => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    engineRef.current?.setLoadout(loadout);
    engineRef.current?.setFase('playing');
    setFase('playing');
    setConfigAberta(false);
    setLoadoutAberto(false);
  };

  const pausarJogo = () => {
    engineRef.current?.setFase('paused');
    setFase('paused');
  };

  const retomarJogo = () => {
    setConfigAberta(false);
    engineRef.current?.setFase('playing');
    setFase('playing');
  };

  const reiniciar = () => {
    setConfigAberta(false);
    engineRef.current?.reiniciarPartida();
    setFase('playing');
  };

  const voltarInicio = () => {
    setConfigAberta(false);
    engineRef.current?.reiniciarPartida();
    engineRef.current?.setFase('title');
    setFase('title');
  };

  const vitoria =
    snapshot.resultado === 'vitoria' || snapshot.resultado === 'vitoria_monstro';
  const empate = snapshot.resultado === 'empate';
  const tituloFim =
    snapshot.resultado === 'vitoria_monstro'
      ? 'Vitória do Monstro!'
      : snapshot.resultado === 'derrota_sobreviventes'
        ? 'Os Bonecos Fugiram!'
        : vitoria
          ? 'Vitória dos Sobreviventes!'
          : empate
            ? 'Empate!'
            : snapshot.resultado === 'derrota_ressecado'
              ? 'Ressecado!'
              : snapshot.resultado === 'derrota_tempo'
                ? 'Johnny Acordou!'
                : snapshot.resultado === 'derrota_capturas'
                  ? 'Capturado 3 Vezes!'
                  : 'Vitória do Monstro!';
  const descFim =
    snapshot.resultado === 'vitoria_monstro'
      ? `${snapshot.eliminadosTotal}/4 bonecos eliminados no Quarto do Johnny!`
      : snapshot.resultado === 'derrota_sobreviventes'
        ? `${snapshot.fugasTotal}/4 sobreviventes escaparam!`
        : vitoria
          ? `${snapshot.fugasTotal}/4 bonecos conseguiram escapar do Quarto do Johnny!`
          : empate
            ? '2 de 4 sobreviventes conseguiram fugir.'
            : snapshot.resultado === 'derrota_ressecado'
              ? 'A barra de secagem do abajur encheu por completo.'
              : snapshot.resultado === 'derrota_tempo'
                ? 'O tempo acabou antes da fuga.'
                : 'The Thing dominou o Quarto do Johnny.';

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#050811]">
      <div ref={mountRef} data-testid="game-canvas" className="w-full h-full" />

      {fase === 'title' && !loadoutAberto && (
        <TelaTitulo
          personagemNome={obterPersonagem(loadout.personagemId).nome}
          ehMonstro={loadout.papel === 'monstro'}
          onJogar={iniciarJogo}
          onAbrirLoadout={() => setLoadoutAberto(true)}
        />
      )}

      {loadoutAberto && (
        <PainelLoadout
          loadout={loadout}
          onChange={atualizarLoadout}
          onFechar={() => setLoadoutAberto(false)}
        />
      )}

      {fase === 'playing' && (
        <HudMobile
          snapshot={snapshot}
          preferencias={prefsHud}
          onJoystick={(x, y) => engineRef.current?.setJoystick(x, y)}
          onGirarCamera={(dx, dy) => engineRef.current?.girarCamera(dx, dy)}
          onAgachar={() => engineRef.current?.alternarAgachar()}
          onPular={() => engineRef.current?.acionarPulo()}
          onInteragir={(seg) => engineRef.current?.acionarInteracao(seg)}
          onAtiva={() => engineRef.current?.acionarHabilidadeAtiva()}
          onObjeto={() => engineRef.current?.acionarObjeto()}
          onAvisoRapido={(msg) => engineRef.current?.enviarAvisoRapido(msg)}
          onResponderTeste={() => engineRef.current?.responderTesteHabilidade()}
          onAlternarCamera={() => engineRef.current?.alternarCamera()}
          onAlternarMudo={() => engineRef.current?.alternarMudo()}
          onAlternarDebugIA={() => engineRef.current?.alternarDebugIA()}
          onAtaqueMonstro={(seg) => engineRef.current?.acionarAtaqueMonstro(seg)}
          onRabisco={() => engineRef.current?.acionarRabiscoNoChao()}
          onEntreDesenhos={() => engineRef.current?.acionarEntreDesenhos()}
          onPesadelo={() => engineRef.current?.acionarPesadelo()}
          onAbrirConfig={() => {
            setConfigAberta(true);
            pausarJogo();
          }}
          onPausar={pausarJogo}
        />
      )}

      {fase === 'paused' && !configAberta && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4">
          <div
            role="dialog"
            aria-label="Jogo pausado"
            className="w-full max-w-sm rounded-2xl bg-[#111726] border border-[#f2ece1]/20 p-6 text-center text-[#f3ebe0] shadow-2xl"
          >
            <h2 className="font-display text-2xl font-bold mb-1">Pausado</h2>
            <p className="text-sm text-[#d4cbbc]/80 mb-5 tabular-nums">
              {snapshot.personagemNome} · Peças {snapshot.pecasInstaladas}/{snapshot.totalPecas} · {formatarSegundos(snapshot.tempoSobrevivido)}
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={retomarJogo}
                className="hud-btn w-full cursor-pointer rounded-xl bg-[#d96b38] py-3 text-sm font-bold text-white hover:bg-[#e57845]"
              >
                Continuar
              </button>
              <button
                type="button"
                onClick={() => setConfigAberta(true)}
                className="hud-btn w-full cursor-pointer rounded-xl bg-[#202a40] py-2.5 text-sm font-semibold text-[#f3ebe0] hover:bg-[#2a3652]"
              >
                Ajustar controles
              </button>
              <button
                type="button"
                onClick={reiniciar}
                className="hud-btn w-full cursor-pointer rounded-xl bg-[#202a40] py-2.5 text-sm font-semibold text-[#f3ebe0] hover:bg-[#2a3652]"
              >
                Reiniciar
              </button>
              <button
                type="button"
                onClick={voltarInicio}
                className="hud-btn w-full cursor-pointer py-2 text-xs font-medium text-[#d4cbbc]/80 hover:text-white"
              >
                Voltar ao início
              </button>
            </div>
          </div>
        </div>
      )}

      {configAberta && (
        <PainelConfigHud
          preferencias={prefsHud}
          onChange={atualizarPrefs}
          onFechar={() => {
            setConfigAberta(false);
            if (fase === 'paused') retomarJogo();
          }}
        />
      )}

      {fase === 'gameover' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/72 p-4">
          <div
            role="dialog"
            aria-label="Fim da partida"
            className={`w-full max-w-sm rounded-2xl bg-[#14121a] border-2 p-6 text-center text-[#f3ebe0] shadow-2xl ${
              vitoria ? 'border-[#4ade80]/75' : empate ? 'border-[#ffdf6b]/75' : 'border-[#b82028]/75'
            }`}
          >
            <h2
              className={`font-display text-2xl sm:text-3xl font-bold mb-1 ${
                vitoria ? 'text-[#4ade80]' : empate ? 'text-[#ffdf6b]' : 'text-[#ff6b6b]'
              }`}
            >
              {tituloFim}
            </h2>
            <p className="text-sm text-[#e0d8ca]/85 mb-5">{descFim}</p>
            <div className="grid grid-cols-3 gap-2.5 mb-6 text-center">
              <div className="rounded-xl bg-[#0b0a10] p-2.5 border border-[#f2ece1]/10">
                <div className="text-[11px] text-[#d4cbbc]/70">Fugas</div>
                <div className="text-lg font-bold tabular-nums text-[#4ade80]">
                  {snapshot.fugasTotal}/4
                </div>
              </div>
              <div className="rounded-xl bg-[#0b0a10] p-2.5 border border-[#f2ece1]/10">
                <div className="text-[11px] text-[#d4cbbc]/70">Peças</div>
                <div className="text-lg font-bold tabular-nums">
                  {snapshot.pecasInstaladas}/{snapshot.totalPecas}
                </div>
              </div>
              <div className="rounded-xl bg-[#0b0a10] p-2.5 border border-[#f2ece1]/10">
                <div className="text-[11px] text-[#d4cbbc]/70">Tempo</div>
                <div className="text-lg font-bold tabular-nums">
                  {formatarSegundos(snapshot.tempoSobrevivido)}
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                data-start="true"
                onClick={reiniciar}
                className="hud-btn w-full cursor-pointer rounded-xl bg-[#d96b38] py-3 text-base font-bold text-white hover:bg-[#e57845]"
              >
                Jogar novamente
              </button>
              <button
                type="button"
                onClick={() => {
                  voltarInicio();
                  setLoadoutAberto(true);
                }}
                className="hud-btn w-full cursor-pointer rounded-xl bg-[#202a40] py-2 text-xs font-semibold text-[#f3ebe0] hover:bg-[#2a3652]"
              >
                Trocar personagem / itens
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
