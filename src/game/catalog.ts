/**
 * Catálogo da Fase 3 — 4 Sobreviventes, 8 Vantagens e 6 Objetos.
 * Tudo 100% original para o universo de Pesadelo de Massinha.
 */

export type PersonagemId = 'claymond' | 'melissa' | 'harvey' | 'eddy';

export type VantagemId =
  | 'segunda_forma'
  | 'pes_feltro'
  | 'amigo_fiel'
  | 'maos_artesao'
  | 'endurecido'
  | 'rolinho'
  | 'ultima_lasca'
  | 'olho_botao';

export type ObjetoId =
  | 'borracha'
  | 'lanterna'
  | 'bolinha_gude'
  | 'cola_bastao'
  | 'potinho_massinha'
  | 'caixinha_musica';

export interface DefinicaoPersonagem {
  id: PersonagemId;
  nome: string;
  funcao: string;
  passiva: string;
  ativaNome: string;
  ativaDesc: string;
  ativaRecarga: number; // segundos
  fraqueza: string;
  corMacacao: string;
  corTouca: string;
  corPele: string;
  modVelocidade: number;
  modInstalacao: number;
  modCura: number;
  modPulo: number;
  modRuido: number;
  modZonaTeste: number;   // multiplicador do tamanho da zona verde
  modVelTeste: number;    // multiplicador da velocidade do ponteiro
}

export interface DefinicaoVantagem {
  id: VantagemId;
  nome: string;
  descricao: string;
}

export interface DefinicaoObjeto {
  id: ObjetoId;
  nome: string;
  descricao: string;
  usosMax: number;
  cor: string;
}

export type PapelPartida = 'sobrevivente' | 'monstro';

export type VantagemMonstroId =
  | 'faro_giz'
  | 'raiva_infantil'
  | 'ponta_afiada'
  | 'vigia';

export interface DefinicaoVantagemMonstro {
  id: VantagemMonstroId;
  nome: string;
  descricao: string;
}

export interface LoadoutPartida {
  papel: PapelPartida;
  personagemId: PersonagemId;
  vantagens: VantagemId[]; // até 2
  objetoId: ObjetoId;
  vantagensMonstro: VantagemMonstroId[]; // até 2
}

export const PERSONAGENS: DefinicaoPersonagem[] = [
  {
    id: 'claymond',
    nome: 'Claymond',
    funcao: 'Cura',
    passiva: 'Cura aliados 30% mais rápido',
    ativaNome: 'Remendo',
    ativaDesc: 'Usa a própria massinha para se curar',
    ativaRecarga: 18,
    fraqueza: 'Instala peças 20% mais devagar',
    corMacacao: '#d96b38',
    corTouca: '#3b8a6b',
    corPele: '#e6bd9c',
    modVelocidade: 1.0,
    modInstalacao: 0.8,
    modCura: 1.3,
    modPulo: 1.0,
    modRuido: 1.0,
    modZonaTeste: 1.0,
    modVelTeste: 1.0,
  },
  {
    id: 'melissa',
    nome: 'Melissa',
    funcao: 'Procura',
    passiva: 'Percebe peças próximas através de objetos',
    ativaNome: 'Lupa',
    ativaDesc: 'Revela todas as peças numa área por 5s',
    ativaRecarga: 20,
    fraqueza: 'Cura 25% mais devagar',
    corMacacao: '#7d4ea3',
    corTouca: '#d8aa44',
    corPele: '#e9c7aa',
    modVelocidade: 1.0,
    modInstalacao: 1.05,
    modCura: 0.75,
    modPulo: 1.0,
    modRuido: 1.0,
    modZonaTeste: 1.05,
    modVelTeste: 1.0,
  },
  {
    id: 'harvey',
    nome: 'Harvey',
    funcao: 'Agilidade',
    passiva: 'Pula obstáculos mais rápido e mais alto',
    ativaNome: 'Estica',
    ativaDesc: 'Se estica como elástico e se lança à frente',
    ativaRecarga: 14,
    fraqueza: 'Teste de habilidade mais difícil',
    corMacacao: '#3578b8',
    corTouca: '#c94040',
    corPele: '#dfb291',
    modVelocidade: 1.04,
    modInstalacao: 1.0,
    modCura: 1.0,
    modPulo: 1.16,
    modRuido: 1.05,
    modZonaTeste: 0.68,
    modVelTeste: 1.28,
  },
  {
    id: 'eddy',
    nome: 'Eddy',
    funcao: 'Furtividade',
    passiva: 'Passos bem silenciosos',
    ativaNome: 'Remodelar',
    ativaDesc: 'Vira um brinquedo parado por 8s',
    ativaRecarga: 22,
    fraqueza: 'Corre um pouco mais devagar',
    corMacacao: '#4c8244',
    corTouca: '#8c6d4f',
    corPele: '#e1bca1',
    modVelocidade: 0.93,
    modInstalacao: 1.0,
    modCura: 1.0,
    modPulo: 1.0,
    modRuido: 0.45,
    modZonaTeste: 1.0,
    modVelTeste: 1.0,
  },
];

export const VANTAGENS: DefinicaoVantagem[] = [
  { id: 'segunda_forma', nome: 'Segunda Forma', descricao: 'Levanta sozinho do abajur 1 vez.' },
  { id: 'pes_feltro', nome: 'Pés de Feltro', descricao: 'Faz menos ruído ao andar.' },
  { id: 'amigo_fiel', nome: 'Amigo Fiel', descricao: 'Resgata e cura aliados mais rápido.' },
  { id: 'maos_artesao', nome: 'Mãos de Artesão', descricao: 'Instala peças 30% mais rápido.' },
  { id: 'endurecido', nome: 'Endurecido', descricao: 'Resseca 30% mais devagar no abajur.' },
  { id: 'rolinho', nome: 'Rolinho', descricao: 'Ao ser ferido, ganha impulso extra.' },
  { id: 'ultima_lasca', nome: 'Última Lasca', descricao: 'Mais rápido se for o último vivo.' },
  { id: 'olho_botao', nome: 'Olho de Botão', descricao: 'Mostra o monstro perto de abajur ocupado.' },
];

export const VANTAGENS_MONSTRO: DefinicaoVantagemMonstro[] = [
  { id: 'faro_giz', nome: 'Faro de Giz', descricao: 'Vê rastros de massinha por muito mais tempo.' },
  { id: 'raiva_infantil', nome: 'Raiva Infantil', descricao: 'Recupera e quebra atordoamento mais rápido.' },
  { id: 'ponta_afiada', nome: 'Ponta Afiada', descricao: 'Investida carregada mais longa e veloz.' },
  { id: 'vigia', nome: 'Vigia', descricao: 'Avisa e marca o carrinho quando mexem nele.' },
];

export const OBJETOS: DefinicaoObjeto[] = [
  { id: 'borracha', nome: 'Borracha', descricao: 'Atordoa o monstro bem perto.', usosMax: 2, cor: '#e37e8e' },
  { id: 'lanterna', nome: 'Lanterna', descricao: 'Ofusca o monstro à frente.', usosMax: 2, cor: '#ffd966' },
  { id: 'bolinha_gude', nome: 'Bolinha de gude', descricao: 'Faz o monstro escorregar.', usosMax: 2, cor: '#4cc3f7' },
  { id: 'cola_bastao', nome: 'Cola bastão', descricao: 'Armadilha que prende por 2,5s.', usosMax: 2, cor: '#c7e882' },
  { id: 'potinho_massinha', nome: 'Potinho massinha', descricao: 'Cura você ou um aliado.', usosMax: 1, cor: '#e09a36' },
  { id: 'caixinha_musica', nome: 'Caixinha música', descricao: 'Distrai o monstro com som.', usosMax: 2, cor: '#b993ff' },
];

export const LOADOUT_PADRAO: LoadoutPartida = {
  papel: 'sobrevivente',
  personagemId: 'claymond',
  vantagens: ['segunda_forma', 'maos_artesao'],
  objetoId: 'borracha',
  vantagensMonstro: ['faro_giz', 'ponta_afiada'],
};

export function obterPersonagem(id: PersonagemId): DefinicaoPersonagem {
  return PERSONAGENS.find((p) => p.id === id) ?? PERSONAGENS[0];
}

export function obterObjeto(id: ObjetoId): DefinicaoObjeto {
  return OBJETOS.find((o) => o.id === id) ?? OBJETOS[0];
}
