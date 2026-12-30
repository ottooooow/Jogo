/**
 * Painel de personalização dos controles mobile (tamanho, opacidade e sensibilidade).
 * Inspirado na referência de HUD customizável enviada pelo usuário.
 */
import { GAME_CONFIG } from '../game/config';
import type { PreferenciasHud } from '../game/types';

interface PainelConfigHudProps {
  preferencias: PreferenciasHud;
  onChange: (novas: PreferenciasHud) => void;
  onFechar: () => void;
}

export function PainelConfigHud({
  preferencias,
  onChange,
  onFechar,
}: PainelConfigHudProps) {
  const restaurar = () => {
    onChange({
      escalaBotoes: GAME_CONFIG.hudPadrao.escalaBotoes,
      opacidadeHud: GAME_CONFIG.hudPadrao.opacidadeHud,
      sensibilidadeCamera: GAME_CONFIG.hudPadrao.sensibilidadeCamera,
    });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4">
      <div
        role="dialog"
        aria-label="Ajustar Controles e HUD"
        className="w-full max-w-md rounded-2xl bg-[#1a2233] border border-[#f2ece1]/20 p-6 text-[#f3ebe0] shadow-2xl"
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-display text-xl font-semibold">Ajustar Controles</h2>
          <button
            type="button"
            onClick={restaurar}
            className="text-xs font-medium text-[#e38246] hover:underline cursor-pointer"
          >
            Restaurar padrão
          </button>
        </div>

        <div className="space-y-5">
          <label className="block">
            <div className="flex justify-between text-sm mb-1.5">
              <span>Tamanho dos botões</span>
              <span className="tabular-nums text-[#e0d8ca]/80">
                {Math.round(preferencias.escalaBotoes * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.75}
              max={1.35}
              step={0.05}
              value={preferencias.escalaBotoes}
              onChange={(e) =>
                onChange({ ...preferencias, escalaBotoes: Number(e.target.value) })
              }
              className="w-full accent-[#d96b38] cursor-pointer"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-sm mb-1.5">
              <span>Opacidade do HUD</span>
              <span className="tabular-nums text-[#e0d8ca]/80">
                {Math.round(preferencias.opacidadeHud * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.45}
              max={1.0}
              step={0.05}
              value={preferencias.opacidadeHud}
              onChange={(e) =>
                onChange({ ...preferencias, opacidadeHud: Number(e.target.value) })
              }
              className="w-full accent-[#d96b38] cursor-pointer"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-sm mb-1.5">
              <span>Sensibilidade da câmera</span>
              <span className="tabular-nums text-[#e0d8ca]/80">
                {preferencias.sensibilidadeCamera.toFixed(1)}x
              </span>
            </div>
            <input
              type="range"
              min={0.4}
              max={2.2}
              step={0.1}
              value={preferencias.sensibilidadeCamera}
              onChange={(e) =>
                onChange({ ...preferencias, sensibilidadeCamera: Number(e.target.value) })
              }
              className="w-full accent-[#d96b38] cursor-pointer"
            />
          </label>
        </div>

        <button
          type="button"
          onClick={onFechar}
          className="mt-6 w-full rounded-xl bg-[#d96b38] py-2.5 text-sm font-semibold text-white hover:bg-[#e57845] cursor-pointer"
        >
          Concluir
        </button>
      </div>
    </div>
  );
}
