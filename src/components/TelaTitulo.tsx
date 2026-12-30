/**
 * Tela inicial sobreposta ao sobrevoo 3D ao vivo do Quarto do Johnny.
 * Emblema SVG autoral estilo giz de cera + massinha.
 */

interface TelaTituloProps {
  personagemNome: string;
  ehMonstro?: boolean;
  onJogar: () => void;
  onAbrirLoadout: () => void;
}

export function TelaTitulo({ personagemNome, ehMonstro = false, onJogar, onAbrirLoadout }: TelaTituloProps) {
  return (
    <div className="fixed inset-0 z-20 flex flex-col items-center justify-between px-6 py-10 pointer-events-none">
      {/* Espaço superior sutil */}
      <div className="w-full max-w-4xl flex justify-between items-center text-xs font-semibold tracking-wide text-[#f2ece1] [text-shadow:0_2px_8px_rgba(0,0,0,0.9)]">
        <span>Fase 4 · 1 vs 4</span>
        <span aria-hidden="true">·</span>
        <span>Quarto do Johnny</span>
      </div>

      {/* Emblema central em SVG */}
      <div className="flex flex-col items-center gap-6 text-center pointer-events-auto">
        <div className="relative flex flex-col items-center">
          <svg
            viewBox="0 0 560 156"
            className="w-[min(88vw,520px)] h-auto drop-shadow-[0_12px_28px_rgba(0,0,0,0.68)]"
            role="img"
            aria-label="Pesadelo de Massinha"
          >
            {/* Marca rabiscada de giz vermelho atrás do título */}
            <path
              d="M36 92 C110 74, 240 120, 390 82 C465 66, 510 88, 532 82"
              fill="none"
              stroke="#b82028"
              strokeWidth="12"
              strokeLinecap="round"
              opacity="0.72"
            />
            <path
              d="M52 106 C140 94, 285 130, 445 98 C482 90, 505 98, 520 96"
              fill="none"
              stroke="#120d14"
              strokeWidth="6"
              strokeLinecap="round"
              opacity="0.85"
            />
            <text
              x="280"
              y="72"
              textAnchor="middle"
              fill="#f3ebe0"
              stroke="#1a141c"
              strokeWidth="10"
              paintOrder="stroke fill"
              className="font-display"
              fontSize="58"
              fontWeight="700"
              letterSpacing="1.5"
            >
              PESADELO
            </text>
            <text
              x="280"
              y="128"
              textAnchor="middle"
              fill="#e38246"
              stroke="#1a141c"
              strokeWidth="9"
              paintOrder="stroke fill"
              className="font-display"
              fontSize="44"
              fontWeight="700"
              letterSpacing="2"
            >
              DE MASSINHA
            </text>
          </svg>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onJogar}
            className="hud-btn cursor-pointer rounded-xl bg-[#d96b38] px-9 py-3.5 text-lg font-bold tracking-wide text-[#fff7ec] shadow-[0_8px_0_#7d3616,0_16px_30px_rgba(0,0,0,0.5)] transition-transform duration-150 hover:bg-[#e57845] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f3ebe0]"
          >
            Jogar
          </button>

          <button
            type="button"
            onClick={onAbrirLoadout}
            className={`hud-btn cursor-pointer rounded-xl border px-5 py-3.5 text-sm font-bold text-[#f3ebe0] shadow-[0_8px_20px_rgba(0,0,0,0.45)] ${
              ehMonstro
                ? 'bg-[#3d161b]/95 border-[#ff5a5f]/55 hover:bg-[#521d24]'
                : 'bg-[#111726]/92 border-[#f2ece1]/30 hover:bg-[#1e2940]'
            }`}
          >
            {ehMonstro ? 'The Thing · Vantagens' : `${personagemNome} · Itens`}
          </button>
        </div>
      </div>

      {/* Dica compacta de controles no rodapé */}
      <p className="text-xs sm:text-sm font-medium text-[#f5efe4] tracking-wide text-center [text-shadow:0_2px_10px_rgba(0,0,0,0.95)]">
        {ehMonstro
          ? 'WASD move · Espaço/F garra (segure: investida) · Q rabisco · E desenho · R pesadelo'
          : 'WASD move · Espaço pula · Shift agacha · F interage · Q habilidade · R objeto · C câmera'}
      </p>
    </div>
  );
}
