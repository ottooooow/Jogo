/**
 * Modal compacto de preparação — Fase 4 (1 vs 4 completo)
 * Permite alternar entre Sobrevivente (4 bonecos, 8 vantagens, 6 objetos)
 * e Monstro The Thing (só 1ª pessoa + 4 vantagens do monstro).
 */
import { X } from 'lucide-react';
import {
  OBJETOS,
  PERSONAGENS,
  VANTAGENS,
  VANTAGENS_MONSTRO,
  type LoadoutPartida,
  type VantagemId,
  type VantagemMonstroId,
} from '../game/catalog';

interface PainelLoadoutProps {
  loadout: LoadoutPartida;
  onChange: (novo: LoadoutPartida) => void;
  onFechar: () => void;
}

export function PainelLoadout({ loadout, onChange, onFechar }: PainelLoadoutProps) {
  const alternarVantagem = (id: VantagemId) => {
    const existe = loadout.vantagens.includes(id);
    if (existe) {
      onChange({ ...loadout, vantagens: loadout.vantagens.filter((v) => v !== id) });
    } else if (loadout.vantagens.length < 2) {
      onChange({ ...loadout, vantagens: [...loadout.vantagens, id] });
    } else {
      onChange({ ...loadout, vantagens: [loadout.vantagens[1], id] });
    }
  };

  const alternarVantagemMonstro = (id: VantagemMonstroId) => {
    const atual = loadout.vantagensMonstro ?? [];
    const existe = atual.includes(id);
    if (existe) {
      onChange({ ...loadout, vantagensMonstro: atual.filter((v) => v !== id) });
    } else if (atual.length < 2) {
      onChange({ ...loadout, vantagensMonstro: [...atual, id] });
    } else {
      onChange({ ...loadout, vantagensMonstro: [atual[1], id] });
    }
  };

  const ehMonstro = loadout.papel === 'monstro';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/72 p-3 sm:p-5">
      <div
        role="dialog"
        aria-label="Preparação da partida 1 vs 4"
        className={`w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl border p-4 sm:p-5 text-[#f3ebe0] shadow-2xl ${
          ehMonstro ? 'bg-[#170f14] border-[#b82028]/45' : 'bg-[#111726] border-[#f2ece1]/22'
        }`}
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-xl font-bold">Preparação da Partida (1 vs 4)</h2>
          <button
            type="button"
            onClick={onFechar}
            aria-label="Fechar preparação"
            className="hud-btn cursor-pointer w-9 h-9 rounded-lg bg-[#202a40] flex items-center justify-center hover:bg-[#2a3652]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Alternador de papel: Sobrevivente vs Monstro */}
        <div className="grid grid-cols-2 gap-2 mb-4">
          <button
            type="button"
            onClick={() => onChange({ ...loadout, papel: 'sobrevivente' })}
            className={`cursor-pointer rounded-xl py-2.5 text-sm font-bold border transition-colors ${
              !ehMonstro
                ? 'bg-[#22304a] border-[#e38246] text-white'
                : 'bg-[#0b0d14] border-[#f2ece1]/14 text-[#d4cbbc]/75 hover:border-[#f2ece1]/30'
            }`}
          >
            Sobrevivente (3ª pessoa)
          </button>
          <button
            type="button"
            onClick={() => onChange({ ...loadout, papel: 'monstro' })}
            className={`cursor-pointer rounded-xl py-2.5 text-sm font-bold border transition-colors ${
              ehMonstro
                ? 'bg-[#3d161b] border-[#ff4d55] text-white'
                : 'bg-[#0b0d14] border-[#f2ece1]/14 text-[#d4cbbc]/75 hover:border-[#f2ece1]/30'
            }`}
          >
            The Thing · Monstro (1ª pessoa)
          </button>
        </div>

        {ehMonstro ? (
          <>
            {/* Resumo visual de The Thing */}
            <section className="mb-4 rounded-xl bg-[#0e090c] border border-[#b82028]/35 p-3.5">
              <div className="flex items-center gap-3 mb-2.5">
                <svg viewBox="0 0 44 44" className="w-12 h-12 shrink-0" aria-hidden="true">
                  <circle cx="22" cy="22" r="20" fill="#120b10" stroke="#b82028" strokeWidth="2.5" />
                  <path d="M12 14 L32 14 L30 28 L14 28 Z" fill="#18121a" stroke="#f3ebe0" strokeWidth="1.2" />
                  <circle cx="17" cy="20" r="2.8" fill="#f3ebe0" />
                  <circle cx="27" cy="19" r="3.4" fill="#f3ebe0" />
                  <circle cx="17" cy="20" r="1.2" fill="#12080c" />
                  <circle cx="27" cy="19" r="1.3" fill="#b82028" />
                  <path d="M15 26 Q22 29 29 25" fill="none" stroke="#b82028" strokeWidth="1.8" />
                </svg>
                <div>
                  <div className="text-base font-bold text-[#ff6b6b]">The Thing</div>
                  <div className="text-xs text-[#d4cbbc]/80">
                    Só 1ª pessoa · mais rápido que os bonecos · demora a se recuperar após atacar
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-[#e6dcd0]">
                <div className="rounded-lg bg-[#1a1015] border border-[#b82028]/25 p-2">
                  <div className="font-bold text-[#ff8787]">Garra / Investida</div>
                  <div className="text-[10px] text-[#d4cbbc]/75">Toque bate; segure para investir</div>
                </div>
                <div className="rounded-lg bg-[#1a1015] border border-[#b82028]/25 p-2">
                  <div className="font-bold text-[#ff8787]">Rabisco no Chão (Q)</div>
                  <div className="text-[10px] text-[#d4cbbc]/75">Armadilha que prende e revela</div>
                </div>
                <div className="rounded-lg bg-[#1a1015] border border-[#b82028]/25 p-2">
                  <div className="font-bold text-[#ff8787]">Entre Desenhos (E)</div>
                  <div className="text-[10px] text-[#d4cbbc]/75">Teleporta entre os desenhos</div>
                </div>
                <div className="rounded-lg bg-[#1a1015] border border-[#b82028]/25 p-2">
                  <div className="font-bold text-[#ff8787]">Pesadelo (R)</div>
                  <div className="text-[10px] text-[#d4cbbc]/75">Revela e desacelera todos</div>
                </div>
              </div>
            </section>

            {/* Vantagens do Monstro (até 2) */}
            <section className="mb-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#f3ebe0]/75 mb-2">
                Vantagens do Monstro ({(loadout.vantagensMonstro ?? []).length}/2)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {VANTAGENS_MONSTRO.map((v) => {
                  const ativo = (loadout.vantagensMonstro ?? []).includes(v.id);
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => alternarVantagemMonstro(v.id)}
                      className={`cursor-pointer text-left rounded-lg p-2.5 border transition-colors ${
                        ativo
                          ? 'bg-[#3d161b] border-[#ff5a5f]'
                          : 'bg-[#0b080a] border-[#f2ece1]/12 hover:border-[#f2ece1]/30'
                      }`}
                    >
                      <div className="text-xs font-bold">{v.nome}</div>
                      <div className="text-[11px] text-[#d4cbbc]/75 leading-tight mt-0.5">{v.descricao}</div>
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        ) : (
          <>
            {/* 4 Sobreviventes */}
            <section className="mb-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#d4cbbc]/75 mb-2">
                Sobrevivente
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {PERSONAGENS.map((p) => {
                  const ativo = loadout.personagemId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onChange({ ...loadout, personagemId: p.id })}
                      className={`cursor-pointer text-left rounded-xl p-2.5 border transition-colors ${
                        ativo
                          ? 'bg-[#22304a] border-[#e38246]'
                          : 'bg-[#0b101b] border-[#f2ece1]/12 hover:border-[#f2ece1]/30'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1.5">
                        <svg viewBox="0 0 40 40" className="w-8 h-8 shrink-0" aria-hidden="true">
                          <circle cx="20" cy="20" r="18" fill="#1b2333" stroke={p.corMacacao} strokeWidth="2.5" />
                          <circle cx="20" cy="21" r="10.5" fill={p.corPele} />
                          <path d="M10 18 Q20 7 30 18 Z" fill={p.corTouca} />
                          <circle cx="16.5" cy="21" r="2" fill="#f4f0e8" />
                          <circle cx="23.5" cy="21" r="2" fill="#f4f0e8" />
                          <circle cx="16.5" cy="21" r="0.9" fill="#1d1818" />
                          <circle cx="23.5" cy="21" r="0.9" fill="#1d1818" />
                        </svg>
                        <div className="leading-tight min-w-0">
                          <div className="text-sm font-bold truncate">{p.nome}</div>
                          <div className="text-[10px] text-[#e38246]">{p.funcao}</div>
                        </div>
                      </div>
                      <div className="text-[10px] leading-snug text-[#d4cbbc]/90">
                        <div><span className="text-[#4ade80]">+</span> {p.passiva}</div>
                        <div><span className="text-[#60a5fa]">★</span> {p.ativaNome}: {p.ativaDesc}</div>
                        <div><span className="text-[#f87171]">−</span> {p.fraqueza}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Vantagens (até 2) */}
            <section className="mb-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#d4cbbc]/75 mb-2">
                Vantagens ({loadout.vantagens.length}/2)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {VANTAGENS.map((v) => {
                  const ativo = loadout.vantagens.includes(v.id);
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => alternarVantagem(v.id)}
                      className={`cursor-pointer text-left rounded-lg p-2 border transition-colors ${
                        ativo
                          ? 'bg-[#1d3b32] border-[#4ade80]'
                          : 'bg-[#0b101b] border-[#f2ece1]/12 hover:border-[#f2ece1]/30'
                      }`}
                    >
                      <div className="text-xs font-bold">{v.nome}</div>
                      <div className="text-[10px] text-[#d4cbbc]/75 leading-tight mt-0.5">{v.descricao}</div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Objeto (1) */}
            <section className="mb-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#d4cbbc]/75 mb-2">
                Objeto (1 por partida)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {OBJETOS.map((o) => {
                  const ativo = loadout.objetoId === o.id;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => onChange({ ...loadout, objetoId: o.id })}
                      className={`cursor-pointer text-left rounded-lg p-2 border transition-colors ${
                        ativo
                          ? 'bg-[#2b2442] border-[#c4a7ff]'
                          : 'bg-[#0b101b] border-[#f2ece1]/12 hover:border-[#f2ece1]/30'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold">{o.nome}</span>
                        <span className="text-[10px] tabular-nums text-[#e0d8ca]/75">{o.usosMax}x</span>
                      </div>
                      <div className="text-[10px] text-[#d4cbbc]/75 leading-tight mt-0.5">{o.descricao}</div>
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        )}

        <button
          type="button"
          onClick={onFechar}
          className={`hud-btn w-full cursor-pointer rounded-xl py-2.5 text-sm font-bold text-white ${
            ehMonstro ? 'bg-[#b82028] hover:bg-[#d12c34]' : 'bg-[#d96b38] hover:bg-[#e57845]'
          }`}
        >
          Confirmar e voltar
        </button>
      </div>
    </div>
  );
}
