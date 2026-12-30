/**
 * HUD mobile/desktop em paisagem — Fase 3 (1 vs 4 completo)
 * Inclui os 4 retratos dos sobreviventes, habilidade ativa com anel de recarga,
 * objeto com usos restantes, avisos rápidos, revelação de peças da Melissa,
 * Olho de Botão, botão contextual e Teste de Habilidade central.
 */
import { useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUp,
  Backpack,
  Bug,
  Car,
  Eye,
  Flame,
  Hand,
  HeartPulse,
  Pause,
  SlidersHorizontal,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import type { EstadoVida, PreferenciasHud, SnapshotHud } from '../game/types';

interface HudMobileProps {
  snapshot: SnapshotHud;
  preferencias: PreferenciasHud;
  onJoystick: (x: number, y: number) => void;
  onGirarCamera: (dx: number, dy: number) => void;
  onAgachar: () => void;
  onPular: () => void;
  onInteragir: (segurando: boolean) => void;
  onAtiva: () => void;
  onObjeto: () => void;
  onAvisoRapido: (msg: string) => void;
  onResponderTeste: () => void;
  onAlternarCamera: () => void;
  onAlternarMudo: () => void;
  onAlternarDebugIA?: () => void;
  onAtaqueMonstro?: (segurando: boolean) => void;
  onRabisco?: () => void;
  onEntreDesenhos?: () => void;
  onPesadelo?: () => void;
  onAbrirConfig: () => void;
  onPausar: () => void;
}

function corEstadoVida(estado: EstadoVida): string {
  if (estado === 'saudavel') return '#4aa37a';
  if (estado === 'amassado') return '#e09a36';
  if (estado === 'escapou') return '#4ade80';
  if (estado === 'eliminado') return '#6b7280';
  return '#d93838';
}

function rotuloEstadoVida(estado: EstadoVida): string {
  if (estado === 'saudavel') return 'Saudável';
  if (estado === 'amassado') return 'Amassado';
  if (estado === 'preso') return 'Abajur!';
  if (estado === 'achatado') return 'Achatado';
  if (estado === 'escapou') return 'Fugiu!';
  return 'Eliminado';
}

export function HudMobile({
  snapshot,
  preferencias,
  onJoystick,
  onGirarCamera,
  onAgachar,
  onPular,
  onInteragir,
  onAtiva,
  onObjeto,
  onAvisoRapido,
  onResponderTeste,
  onAlternarCamera,
  onAlternarMudo,
  onAlternarDebugIA,
  onAtaqueMonstro,
  onRabisco,
  onEntreDesenhos,
  onPesadelo,
  onAbrirConfig,
  onPausar,
}: HudMobileProps) {
  const ehMonstro = snapshot.papel === 'monstro';
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });
  const joyPointerId = useRef<number | null>(null);
  const joyCenter = useRef({ x: 0, y: 0 });
  const camPointerId = useRef<number | null>(null);
  const camLast = useRef({ x: 0, y: 0 });

  const raioMax = 44 * preferencias.escalaBotoes;
  const opacidade = preferencias.opacidadeHud;

  const iniciarJoystick = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    joyCenter.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    atualizarJoystick(e.clientX, e.clientY);
  };

  const moverJoystick = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    atualizarJoystick(e.clientX, e.clientY);
  };

  const atualizarJoystick = (px: number, py: number) => {
    const dx = px - joyCenter.current.x;
    const dy = py - joyCenter.current.y;
    const dist = Math.hypot(dx, dy);
    const limitado = Math.min(dist, raioMax);
    const ang = Math.atan2(dy, dx);
    const kx = Math.cos(ang) * limitado;
    const ky = Math.sin(ang) * limitado;
    setKnobPos({ x: kx, y: ky });
    onJoystick(kx / raioMax, -ky / raioMax);
  };

  const soltarJoystick = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    joyPointerId.current = null;
    setKnobPos({ x: 0, y: 0 });
    onJoystick(0, 0);
  };

  const iniciarCam = (e: React.PointerEvent<HTMLDivElement>) => {
    if (camPointerId.current !== null) return;
    camPointerId.current = e.pointerId;
    camLast.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const moverCam = (e: React.PointerEvent<HTMLDivElement>) => {
    if (camPointerId.current !== e.pointerId) return;
    const dx = e.clientX - camLast.current.x;
    const dy = e.clientY - camLast.current.y;
    camLast.current = { x: e.clientX, y: e.clientY };
    onGirarCamera(dx, dy);
  };

  const soltarCam = (e: React.PointerEvent<HTMLDivElement>) => {
    if (camPointerId.current !== e.pointerId) return;
    camPointerId.current = null;
  };

  const opacidadeTensao = Math.min(0.88, snapshot.tensao * 0.85);
  const tamanhoJoy = Math.round(114 * preferencias.escalaBotoes);
  const tamanhoBtn = Math.round(56 * preferencias.escalaBotoes);
  const acao = snapshot.acaoContexto;

  const pctRecarga =
    snapshot.ativaRecargaTotal > 0
      ? snapshot.ativaRecargaRestante / snapshot.ativaRecargaTotal
      : 0;
  const ativaPronta = snapshot.ativaRecargaRestante <= 0;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Área invisível de arrasto de câmera */}
      <div
        className="absolute inset-0 pointer-events-auto touch-none"
        onPointerDown={iniciarCam}
        onPointerMove={moverCam}
        onPointerUp={soltarCam}
        onPointerCancel={soltarCam}
        aria-hidden="true"
      />

      {/* Borda rabiscada de tensão */}
      {snapshot.tensao > 0.08 && (
        <div
          className={`fixed inset-0 pointer-events-none ${snapshot.tensao > 0.55 ? 'tension-jitter' : ''}`}
          style={{
            opacity: opacidadeTensao,
            boxShadow: `inset 0 0 ${Math.round(55 + snapshot.tensao * 95)}px ${Math.round(14 + snapshot.tensao * 34)}px rgba(168, 18, 28, 0.72)`,
          }}
        >
          <svg className="w-full h-full" preserveAspectRatio="none" viewBox="0 0 100 100">
            <path
              d="M0 0 L18 4 L34 1 L62 4 L86 1 L100 0 L98 24 L99 58 L97 82 L100 100 L78 96 L48 99 L19 96 L0 100 L2 70 L1 32 Z"
              fill="none"
              stroke="#12080c"
              strokeWidth="1.8"
              opacity={0.45 + snapshot.tensao * 0.4}
            />
          </svg>
        </div>
      )}

      {/* Marcadores de peças da Melissa (Passiva / Lupa) */}
      {snapshot.marcadoresPecas.map((m) => (
        <div
          key={m.id}
          className="fixed pointer-events-none -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
          style={{ left: `${m.telaX * 100}%`, top: `${m.telaY * 100}%` }}
        >
          <span
            className="w-3.5 h-3.5 rounded-full border-2 border-white shadow-lg"
            style={{ backgroundColor: m.cor }}
          />
          <span className="text-[10px] font-bold text-white [text-shadow:0_1px_4px_rgba(0,0,0,0.95)] tabular-nums">
            {m.distancia}m
          </span>
        </div>
      ))}

      {/* === TOPO ESQUERDO: Retratos dos 4 sobreviventes === */}
      <div
        className="absolute top-2.5 left-2.5 sm:top-3.5 sm:left-3.5 flex flex-col gap-1 pointer-events-none"
        style={{ opacity: opacidade }}
      >
        {snapshot.retratos.map((r) => {
          const cor = corEstadoVida(r.estadoVida);
          return (
            <div
              key={r.id}
              className={`flex items-center gap-2 rounded-lg border px-2 py-1 ${
                r.ehJogador
                  ? 'bg-[#0e1524]/92 border-[#e38246]/55'
                  : 'bg-[#0a0f18]/85 border-[#f2ece1]/14'
              }`}
            >
              <svg viewBox="0 0 40 40" className="w-7 h-7 shrink-0" aria-hidden="true">
                <circle cx="20" cy="20" r="18" fill="#182030" stroke={cor} strokeWidth="2.4" />
                <circle cx="20" cy="22" r="11" fill={r.corPele} />
                <path d="M8.5 19 Q20 4.5 31.5 19 Z" fill={r.corTouca} />
                <circle cx="16" cy="22" r="2.2" fill="#f4f0e8" />
                <circle cx="24" cy="22" r="2.2" fill="#f4f0e8" />
                <circle cx="16" cy="22" r="1" fill="#1d1818" />
                <circle cx="24" cy="22" r="1" fill="#1d1818" />
              </svg>
              <div className="leading-none min-w-[78px]">
                <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-[#f3ebe0]">
                  <span className="truncate">{r.ehJogador ? `${r.nome}` : r.nome}</span>
                  <span className="text-[10px] font-normal text-[#e0d8ca]/65 tabular-nums">
                    {r.capturas}/3
                  </span>
                </div>
                <div className="flex items-center justify-between mt-0.5 text-[10px]" style={{ color: cor }}>
                  <span>{rotuloEstadoVida(r.estadoVida)}</span>
                  {r.levandoPeca && (
                    <span className="w-2 h-2 rounded-full bg-[#e5a93b]" title="Levando peça" />
                  )}
                </div>
                {r.barraSecagem > 0 && r.estadoVida !== 'escapou' && r.estadoVida !== 'eliminado' && (
                  <div className="w-full h-1 mt-0.5 rounded-full bg-[#241c1f] overflow-hidden">
                    <div
                      className="h-full bg-[#f05438]"
                      style={{ width: `${Math.round(r.barraSecagem * 100)}%` }}
                    />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* === TOPO CENTRAL: Peças 0/6 ou Contagem de 90s === */}
      <div
        className="absolute top-3 left-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-none max-w-[46vw]"
        style={{ opacity: opacidade }}
      >
        <div className="rounded-lg bg-[#0c111c]/90 border border-[#f2ece1]/18 px-3 py-1.5 flex items-center gap-2.5 text-xs sm:text-sm text-[#f3ebe0]">
          {snapshot.johnnyAcordando ? (
            <span className="font-bold text-[#ffdf6b] tabular-nums whitespace-nowrap">
              Johnny em {Math.ceil(snapshot.tempoFugaRestante)}s
            </span>
          ) : (
            <span className="font-bold tabular-nums whitespace-nowrap">
              Peças {snapshot.pecasInstaladas}/{snapshot.totalPecas}
            </span>
          )}
          <span className="text-[#f2ece1]/30 hidden sm:inline" aria-hidden="true">|</span>
          <span className="whitespace-nowrap hidden sm:inline">{snapshot.areaAtual}</span>
        </div>

        {snapshot.buracoRatoAberto && (
          <div className="mt-1 text-[11px] font-bold text-[#ffc857] [text-shadow:0_2px_6px_rgba(0,0,0,0.95)]">
            Buraco de rato aberto!
          </div>
        )}

        {snapshot.olhoBotaoDistancia !== null && (
          <div className="mt-0.5 text-[11px] font-semibold text-[#ff6b6b] [text-shadow:0_2px_6px_rgba(0,0,0,0.95)]">
            The Thing a {snapshot.olhoBotaoDistancia}m do abajur!
          </div>
        )}

        {snapshot.pecaCarregadaNome && (
          <div className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold text-[#ffe8b8]">
            <span
              className="w-2.5 h-2.5 rounded-full inline-block"
              style={{ backgroundColor: snapshot.pecaCarregadaCor ?? '#e5a93b' }}
            />
            <span>{snapshot.pecaCarregadaNome}</span>
          </div>
        )}

        {snapshot.avisoAlerta && (
          <div className="mt-1 text-center text-xs font-semibold text-[#ffd18a] [text-shadow:0_2px_6px_rgba(0,0,0,0.95)]">
            {snapshot.avisoAlerta}
          </div>
        )}
      </div>

      {/* === TOPO DIREITO: Utilitários + Avisos rápidos === */}
      <div
        className="absolute top-2.5 right-2.5 sm:top-3.5 sm:right-3.5 flex flex-col items-end gap-1.5 pointer-events-auto"
        style={{ opacity: opacidade }}
      >
        <div className="flex items-center gap-1.5">
          {!ehMonstro && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onAlternarCamera();
              }}
              aria-label={snapshot.modoCamera === 'monster1p' ? 'Voltar para terceira pessoa' : 'Ver primeira pessoa do monstro'}
              className="hud-btn cursor-pointer flex items-center gap-1.5 h-9 px-2.5 rounded-lg bg-[#0c111c]/90 border border-[#f2ece1]/20 text-xs font-semibold text-[#f3ebe0] hover:bg-[#1d273b]"
            >
              <Eye className="w-4 h-4 text-[#e38246]" />
              <span className="hidden sm:inline">{snapshot.modoCamera === 'monster1p' ? '1ª P' : '3ª P'}</span>
            </button>
          )}

          {onAlternarDebugIA && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onAlternarDebugIA();
              }}
              aria-label={snapshot.debugIA ? 'Ocultar depuração da IA' : 'Mostrar depuração da IA'}
              title="Depuração IA (F3)"
              className={`hud-btn cursor-pointer flex items-center gap-1 h-9 px-2 rounded-lg border text-xs font-semibold ${
                snapshot.debugIA
                  ? 'bg-[#17352c] border-[#4ade80] text-[#b9f7ce]'
                  : 'bg-[#0c111c]/90 border-[#f2ece1]/20 text-[#f3ebe0] hover:bg-[#1d273b]'
              }`}
            >
              <Bug className="w-4 h-4" />
              <span className="hidden md:inline">IA</span>
            </button>
          )}

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onAlternarMudo();
            }}
            aria-label={snapshot.mutado ? 'Ativar áudio' : 'Silenciar áudio'}
            className="hud-btn cursor-pointer flex items-center justify-center w-9 h-9 rounded-lg bg-[#0c111c]/90 border border-[#f2ece1]/20 text-[#f3ebe0] hover:bg-[#1d273b]"
          >
            {snapshot.mutado ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onAbrirConfig();
            }}
            aria-label="Personalizar controles"
            className="hud-btn cursor-pointer flex items-center justify-center w-9 h-9 rounded-lg bg-[#0c111c]/90 border border-[#f2ece1]/20 text-[#f3ebe0] hover:bg-[#1d273b]"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPausar();
            }}
            aria-label="Pausar jogo"
            className="hud-btn cursor-pointer flex items-center justify-center w-9 h-9 rounded-lg bg-[#0c111c]/90 border border-[#f2ece1]/20 text-[#f3ebe0] hover:bg-[#1d273b]"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>

        {/* Avisos rápidos (apenas para sobreviventes) */}
        {!ehMonstro && (
          <div className="flex items-center gap-1">
            {(['Achei peça!', 'Socorro!', 'Ele está aqui!'] as const).map((msg) => (
              <button
                key={msg}
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onAvisoRapido(msg);
                }}
                className="hud-btn cursor-pointer rounded-md bg-[#0c111c]/82 border border-[#f2ece1]/18 px-2 py-1 text-[10px] font-semibold text-[#e6dfd2] hover:bg-[#1f2a40]"
              >
                {msg === 'Achei peça!' ? 'Peça!' : msg === 'Socorro!' ? 'Socorro!' : 'Aqui!'}
              </button>
            ))}
          </div>
        )}

        {/* Painel compacto de depuração da IA (F3 ou botão IA) */}
        {snapshot.debugIA && (
          <div
            data-testid="debug-ia-panel"
            className="mt-1 w-64 max-w-[44vw] rounded-lg bg-[#0a0f18]/92 border border-[#4ade80]/45 px-2.5 py-2 text-[10px] leading-snug text-[#e6dfd2] pointer-events-none shadow-lg"
          >
            <div className="flex items-center justify-between font-bold text-[#4ade80] mb-1">
              <span>Depuração IA (88×76m)</span>
              <span className="text-[9px] text-[#d4cbbc]/70">F3</span>
            </div>

            <div className="mb-1.5 pb-1.5 border-b border-[#f2ece1]/12">
              <div className="flex items-center justify-between text-[#ff8b8b] font-semibold">
                <span>The Thing · {snapshot.debugMonstro.estadoIA}</span>
                <span className="tabular-nums">{snapshot.debugMonstro.nosRota} nós</span>
              </div>
              <div className="truncate text-[#e6dfd2]/85">Alvo: {snapshot.debugMonstro.alvoDesc}</div>
              <div className="flex flex-wrap gap-x-2 text-[9px] text-[#d4cbbc]/75 tabular-nums mt-0.5">
                <span>Mem: {snapshot.debugMonstro.memoriaRestante.toFixed(1)}s</span>
                <span>Camp: {snapshot.debugMonstro.tempoCampAbajur.toFixed(1)}s</span>
                {snapshot.debugMonstro.antiCampAtivo && (
                  <span className="text-[#ffdf6b] font-bold">Anti-camp!</span>
                )}
                {snapshot.debugMonstro.ouvindoBarulho && (
                  <span className="text-[#ff9f43] font-bold">Ouviu!</span>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-1">
              {snapshot.debugBots.length === 0 ? (
                <div className="text-[#d4cbbc]/65 italic">Sem bots ativos</div>
              ) : (
                snapshot.debugBots.map((b) => (
                  <div key={b.id} className="rounded bg-[#111927]/85 px-1.5 py-1 border border-[#f2ece1]/10">
                    <div className="flex items-center justify-between gap-1 font-semibold">
                      <span className="text-[#7dd3fc] truncate">
                        {b.nome} <span className="font-normal text-[#d4cbbc]/65">({b.personalidade})</span>
                      </span>
                      <span className="text-[#fde047] uppercase text-[9px] shrink-0">{b.prioridade}</span>
                    </div>
                    <div className="flex items-center justify-between text-[9px] text-[#d4cbbc]/80 gap-1">
                      <span className="truncate">{b.alvoDesc}</span>
                      <span className="tabular-nums shrink-0">{b.nosRota}n</span>
                    </div>
                    <div className="flex flex-wrap gap-x-2 text-[9px] text-[#d4cbbc]/65 tabular-nums">
                      <span>{b.estadoVida}</span>
                      {b.agachado && <span className="text-[#67e8f9]">Agachado</span>}
                      {b.reagindo && <span className="text-[#c4b5fd]">Reagindo</span>}
                      {b.tempoTravado > 0.25 && (
                        <span className="text-[#fb923c]">Travado {b.tempoTravado.toFixed(1)}s</span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* === CENTRO: TESTE DE HABILIDADE === */}
      {snapshot.testeHabilidade.ativo && (
        <div className="fixed inset-0 flex items-center justify-center pointer-events-none">
          <button
            type="button"
            tabIndex={-1}
            onPointerDown={(e) => {
              e.stopPropagation();
              onResponderTeste();
            }}
            aria-label="Acertar teste de habilidade"
            className="pointer-events-auto cursor-pointer relative w-36 h-36 rounded-full bg-[#0a0f1a]/88 border-2 border-[#f2ece1]/30 flex flex-col items-center justify-center shadow-2xl"
          >
            <svg viewBox="0 0 120 120" className="absolute inset-0 w-full h-full">
              <circle cx="60" cy="60" r="46" fill="none" stroke="#334155" strokeWidth="10" />
              <circle
                cx="60"
                cy="60"
                r="46"
                fill="none"
                stroke="#4ade80"
                strokeWidth="12"
                strokeDasharray={`${(snapshot.testeHabilidade.zonaFim - snapshot.testeHabilidade.zonaInicio) * 289} 289`}
                strokeDashoffset={-snapshot.testeHabilidade.zonaInicio * 289}
                transform="rotate(-90 60 60)"
              />
              <line
                x1="60"
                y1="60"
                x2="60"
                y2="14"
                stroke="#fff7ec"
                strokeWidth="4"
                strokeLinecap="round"
                transform={`rotate(${snapshot.testeHabilidade.progresso * 360} 60 60)`}
              />
            </svg>
            <span className="text-xs font-bold text-[#f3ebe0] z-10">ESPAÇO</span>
            <span className="text-[10px] text-[#4ade80] z-10">TOQUE!</span>
          </button>
        </div>
      )}

      {/* === BARRA DE PROGRESSO CONTEXTUAL === */}
      {acao.progresso > 0 && !snapshot.testeHabilidade.ativo && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 w-56 pointer-events-none">
          <div className="text-center text-xs font-semibold text-[#f3ebe0] mb-1 [text-shadow:0_2px_6px_rgba(0,0,0,0.9)]">
            {acao.rotulo}
          </div>
          <div className="w-full h-2.5 rounded-full bg-[#0a0f1a]/88 border border-[#f2ece1]/25 overflow-hidden">
            <div
              className="h-full bg-[#e5a93b]"
              style={{ width: `${Math.min(100, Math.round(acao.progresso * 100))}%` }}
            />
          </div>
        </div>
      )}

      {/* === INFERIOR ESQUERDO: Joystick Virtual === */}
      <div
        onPointerDown={iniciarJoystick}
        onPointerMove={moverJoystick}
        onPointerUp={soltarJoystick}
        onPointerCancel={soltarJoystick}
        aria-label="Joystick de movimento"
        role="group"
        className="absolute bottom-4 left-4 sm:bottom-5 sm:left-6 rounded-full bg-[#0c111c]/65 border-2 border-[#f2ece1]/32 flex items-center justify-center pointer-events-auto touch-none"
        style={{ width: `${tamanhoJoy}px`, height: `${tamanhoJoy}px`, opacity: opacidade }}
      >
        <div
          className="rounded-full bg-[#d96b38] border-2 border-[#f7e7d4]/85 shadow-md pointer-events-none"
          style={{
            width: `${Math.round(tamanhoJoy * 0.42)}px`,
            height: `${Math.round(tamanhoJoy * 0.42)}px`,
            transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
          }}
        />
      </div>

      {/* === INFERIOR DIREITO: Controles do Monstro (The Thing) ou Sobrevivente === */}
      {ehMonstro ? (
        <div
          className="absolute bottom-4 right-4 sm:bottom-5 sm:right-6 flex flex-col items-end gap-2 pointer-events-auto"
          style={{ opacity: opacidade }}
        >
          {/* Linha superior: Rabisco (Q), Entre Desenhos (E), Pesadelo (R) */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              tabIndex={-1}
              disabled={snapshot.rabiscoRecarga > 0}
              onPointerDown={(e) => {
                e.stopPropagation();
                onRabisco?.();
              }}
              aria-label="Rabisco no chão"
              className={`hud-btn relative rounded-full border-2 flex flex-col items-center justify-center font-semibold text-[10px] ${
                snapshot.rabiscoRecarga <= 0
                  ? 'cursor-pointer bg-[#3b151a] border-[#ff6b6b] text-white'
                  : 'cursor-not-allowed bg-[#0c111c]/82 border-[#f2ece1]/20 text-[#d4cbbc]/60'
              }`}
              style={{ width: `${tamanhoBtn}px`, height: `${tamanhoBtn}px` }}
            >
              <span className="text-[11px] font-bold leading-none">
                {snapshot.rabiscoRecarga <= 0 ? 'Q' : `${Math.ceil(snapshot.rabiscoRecarga)}s`}
              </span>
              <span className="text-[9px] leading-tight mt-0.5 tabular-nums">
                {snapshot.rabiscosAtivos}/3
              </span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              disabled={snapshot.teleporteRecarga > 0}
              onPointerDown={(e) => {
                e.stopPropagation();
                onEntreDesenhos?.();
              }}
              aria-label="Entre Desenhos (teleportar)"
              className={`hud-btn relative rounded-full border-2 flex flex-col items-center justify-center font-semibold text-[10px] ${
                snapshot.teleporteRecarga <= 0
                  ? 'cursor-pointer bg-[#2a1a2e] border-[#e082ff] text-white'
                  : 'cursor-not-allowed bg-[#0c111c]/82 border-[#f2ece1]/20 text-[#d4cbbc]/60'
              }`}
              style={{ width: `${tamanhoBtn}px`, height: `${tamanhoBtn}px` }}
            >
              <Zap className="w-4 h-4" />
              <span className="text-[9px] leading-none mt-0.5 tabular-nums">
                {snapshot.teleporteRecarga <= 0 ? 'E' : `${Math.ceil(snapshot.teleporteRecarga)}s`}
              </span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              disabled={snapshot.pesadeloCarga < 100}
              onPointerDown={(e) => {
                e.stopPropagation();
                onPesadelo?.();
              }}
              aria-label="Especial Pesadelo"
              className={`hud-btn relative rounded-full border-2 flex flex-col items-center justify-center font-semibold text-[10px] ${
                snapshot.pesadeloCarga >= 100
                  ? 'cursor-pointer bg-[#6e1118] border-[#ffdf6b] text-white shadow-[0_0_16px_rgba(255,60,60,0.65)]'
                  : 'cursor-not-allowed bg-[#180d12]/88 border-[#b82028]/45 text-[#ffb4b4]/85'
              }`}
              style={{ width: `${tamanhoBtn}px`, height: `${tamanhoBtn}px` }}
            >
              <svg viewBox="0 0 60 60" className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none">
                <circle
                  cx="30"
                  cy="30"
                  r="27"
                  fill="none"
                  stroke={snapshot.pesadeloCarga >= 100 ? '#ffdf6b' : '#b82028'}
                  strokeWidth="3.5"
                  strokeDasharray={`${(snapshot.pesadeloCarga / 100) * 170} 170`}
                />
              </svg>
              <Flame className="w-4 h-4" />
              <span className="text-[9px] leading-none mt-0.5 tabular-nums">
                {snapshot.pesadeloCarga >= 100 ? 'R' : `${Math.floor(snapshot.pesadeloCarga)}%`}
              </span>
            </button>
          </div>

          {/* Linha principal: Botão gigante Garra / Investida (ou Carregar / Pendurar) */}
          <div className="flex items-end gap-2.5">
            {acao.tipo !== 'nenhuma' && (
              <button
                type="button"
                tabIndex={-1}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onAtaqueMonstro?.(true);
                }}
                aria-label={acao.rotulo}
                className="hud-btn cursor-pointer rounded-full bg-[#b82028] border-2 border-[#ffe4e4] text-white flex flex-col items-center justify-center font-bold shadow-lg px-2 text-center"
                style={{ width: `${Math.round(tamanhoBtn * 1.18)}px`, height: `${Math.round(tamanhoBtn * 1.18)}px` }}
              >
                <Hand className="w-4 h-4" />
                <span className="text-[10px] leading-tight mt-0.5">{acao.rotulo.split(' ')[0]}</span>
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              disabled={snapshot.monstroRecuperando || Boolean(snapshot.monstroCarregandoNome)}
              onPointerDown={(e) => {
                e.stopPropagation();
                onAtaqueMonstro?.(true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                onAtaqueMonstro?.(false);
              }}
              onPointerCancel={() => onAtaqueMonstro?.(false)}
              aria-label="Golpe de garra (segure para investida)"
              className={`hud-btn relative rounded-full border-2 flex flex-col items-center justify-center font-bold shadow-lg ${
                snapshot.monstroRecuperando || snapshot.monstroCarregandoNome
                  ? 'cursor-not-allowed bg-[#2b181d]/85 border-[#f2ece1]/20 text-[#d4cbbc]/55'
                  : 'cursor-pointer bg-[#b82028] border-[#ffd6d6] text-white'
              }`}
              style={{ width: `${Math.round(tamanhoBtn * 1.32)}px`, height: `${Math.round(tamanhoBtn * 1.32)}px` }}
            >
              {snapshot.monstroCargaInvestida > 0 && (
                <svg viewBox="0 0 60 60" className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none">
                  <circle
                    cx="30"
                    cy="30"
                    r="27"
                    fill="none"
                    stroke="#ffdf6b"
                    strokeWidth="4"
                    strokeDasharray={`${snapshot.monstroCargaInvestida * 170} 170`}
                  />
                </svg>
              )}
              <Swords className="w-5 h-5" />
              <span className="text-[10px] leading-tight mt-0.5">
                {snapshot.monstroCargaInvestida >= 0.9 ? 'SOLTE!' : snapshot.monstroRecuperando ? '...' : 'Garra'}
              </span>
            </button>
          </div>
        </div>
      ) : (
        <div
          className="absolute bottom-4 right-4 sm:bottom-5 sm:right-6 flex flex-col items-end gap-2 pointer-events-auto"
          style={{ opacity: opacidade }}
        >
          {/* Linha superior: Habilidade Ativa + Objeto */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              tabIndex={-1}
              disabled={!ativaPronta}
              onPointerDown={(e) => {
                e.stopPropagation();
                onAtiva();
              }}
              aria-label={`Usar habilidade ${snapshot.ativaNome}`}
              className={`hud-btn relative rounded-full border-2 flex flex-col items-center justify-center font-semibold text-[10px] ${
                ativaPronta
                  ? 'cursor-pointer bg-[#203864] border-[#8bb8ff] text-white'
                  : 'cursor-not-allowed bg-[#0c111c]/82 border-[#f2ece1]/20 text-[#d4cbbc]/65'
              }`}
              style={{ width: `${tamanhoBtn}px`, height: `${tamanhoBtn}px` }}
            >
              {/* Anel de recarga SVG */}
              {pctRecarga > 0 && (
                <svg viewBox="0 0 60 60" className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none">
                  <circle
                    cx="30"
                    cy="30"
                    r="27"
                    fill="none"
                    stroke="#60a5fa"
                    strokeWidth="3.5"
                    strokeDasharray={`${(1 - pctRecarga) * 170} 170`}
                  />
                </svg>
              )}
              <Sparkles className="w-4 h-4" />
              <span className="leading-none mt-0.5 tabular-nums">
                {ativaPronta ? 'Q' : `${Math.ceil(snapshot.ativaRecargaRestante)}s`}
              </span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              disabled={snapshot.objetoUsos <= 0}
              onPointerDown={(e) => {
                e.stopPropagation();
                onObjeto();
              }}
              aria-label={`Usar objeto ${snapshot.objetoNome}`}
              className={`hud-btn relative rounded-full border-2 flex flex-col items-center justify-center font-semibold text-[10px] ${
                snapshot.objetoUsos > 0
                  ? 'cursor-pointer bg-[#392754] border-[#c7a8ff] text-white'
                  : 'cursor-not-allowed bg-[#0c111c]/82 border-[#f2ece1]/18 text-[#d4cbbc]/45'
              }`}
              style={{ width: `${tamanhoBtn}px`, height: `${tamanhoBtn}px` }}
            >
              <Backpack className="w-4 h-4" />
              <span className="leading-none mt-0.5 tabular-nums">
                {snapshot.objetoUsos}/{snapshot.objetoUsosMax}
              </span>
            </button>
          </div>

          {/* Linha principal: Contextual + Agachar + Pular */}
          <div className="flex items-end gap-2.5">
            {acao.tipo !== 'nenhuma' && (
              <button
                type="button"
                tabIndex={-1}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onInteragir(true);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  onInteragir(false);
                }}
                onPointerCancel={() => onInteragir(false)}
                aria-label={acao.rotulo}
                className="hud-btn cursor-pointer rounded-full bg-[#3b8a6b] border-2 border-[#e8fff3] text-white flex flex-col items-center justify-center font-bold shadow-lg px-2 text-center"
                style={{ width: `${Math.round(tamanhoBtn * 1.18)}px`, height: `${Math.round(tamanhoBtn * 1.18)}px` }}
              >
                {acao.tipo === 'instalar' ? (
                  <Wrench className="w-4 h-4" />
                ) : acao.tipo === 'escapar' || acao.tipo === 'buraco_rato' ? (
                  <Car className="w-4 h-4" />
                ) : acao.tipo === 'curar' || acao.tipo === 'resgatar' ? (
                  <HeartPulse className="w-4 h-4" />
                ) : (
                  <Hand className="w-4 h-4" />
                )}
                <span className="text-[10px] leading-tight mt-0.5">{acao.rotulo.split(' ')[0]}</span>
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              disabled={snapshot.agachado && snapshot.tetoBaixo}
              onPointerDown={(e) => {
                e.stopPropagation();
                if (snapshot.agachado && snapshot.tetoBaixo) return;
                onAgachar();
              }}
              aria-label={snapshot.agachado ? (snapshot.tetoBaixo ? 'Teto baixo, não é possível levantar' : 'Levantar') : 'Agachar'}
              className={`hud-btn rounded-full border-2 flex flex-col items-center justify-center font-semibold text-xs transition-colors ${
                snapshot.agachado && snapshot.tetoBaixo
                  ? 'cursor-not-allowed bg-[#2b313f]/80 border-[#f2ece1]/25 text-[#d4cbbc]/60'
                  : snapshot.agachado
                    ? 'cursor-pointer bg-[#3b8a6b] border-[#f2ece1] text-white'
                    : 'cursor-pointer bg-[#0c111c]/82 border-[#f2ece1]/35 text-[#f3ebe0]'
              }`}
              style={{ width: `${tamanhoBtn}px`, height: `${tamanhoBtn}px` }}
            >
              <ArrowDownToLine className="w-4 h-4" />
              <span className="mt-0.5 text-[10px]">
                {snapshot.agachado ? (snapshot.tetoBaixo ? 'Baixo' : 'Em pé') : 'Agachar'}
              </span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onPointerDown={(e) => {
                e.stopPropagation();
                onPular();
              }}
              aria-label="Pular"
              className="hud-btn cursor-pointer rounded-full bg-[#d96b38]/92 border-2 border-[#ffe9cf] text-[#fff9f0] flex flex-col items-center justify-center font-semibold shadow-lg"
              style={{ width: `${Math.round(tamanhoBtn * 1.15)}px`, height: `${Math.round(tamanhoBtn * 1.15)}px` }}
            >
              <ArrowUp className="w-5 h-5" />
              <span className="text-[10px]">Pular</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
