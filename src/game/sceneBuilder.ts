/**
 * Construtor da cena 3D — Quarto do Johnny 2× (88×76m) com 6 zonas distintas!
 *
 * Zonas e pontos de referência:
 * 1. Labirinto do Guarda-roupa (NO) — Lanterna de pilha gigante
 * 2. Túneis de rato nas paredes (O, N, L) — Arcos iluminados e queijo de brinquedo
 * 3. Estante com vários andares (N) — Globo terrestre luminoso
 * 4. Cidade de Blocos (Centro) — Torre do Relógio de blocos
 * 5. Cemitério de Brinquedos no Baú (SE) — Urso remendado gigante
 * 6. Área Escura sob a Cama (SO) — Abajur âmbar do criado-mudo
 *
 * Todas as caixas batem 1:1 com OBSTACULOS_QUARTO em src/game/config.ts.
 * Usa InstancedMesh para livros, lápides/enfeites e materiais compartilhados
 * para manter bom desempenho no celular.
 */
import * as THREE from 'three';
import { GAME_CONFIG } from './config';
import {
  criarTexturaBlocoABC,
  criarTexturaColcha,
  criarTexturaConeVisao,
  criarTexturaDesenhoSinistro,
  criarTexturaMassinhaBump,
  criarTexturaMonstroRabisco,
  criarTexturaPapelParede,
  criarTexturaPisoMadeira,
  criarTexturaRostoMonstro,
  criarTexturaSombraContato,
  criarTexturaTapetePista,
} from './textures';
import { PERSONAGENS, type PersonagemId } from './catalog';

export interface RigSobrevivente {
  id: PersonagemId;
  raiz: THREE.Group;
  corpo: THREE.Group;
  cabeca: THREE.Group;
  bracoEsq: THREE.Group;
  bracoDir: THREE.Group;
  pernaEsq: THREE.Group;
  pernaDir: THREE.Group;
  sombra: THREE.Mesh;
  pecaNaMao: THREE.Mesh;
  disfarceBloco: THREE.Mesh;
  materiaisMassinha: THREE.MeshStandardMaterial[];
}

export interface RigBuracoRato {
  grupo: THREE.Group;
  luz: THREE.PointLight;
  interiorMat: THREE.MeshStandardMaterial;
  haloMat: THREE.MeshBasicMaterial;
}

export interface RigArmadilha {
  grupo: THREE.Group;
  meshMat: THREE.MeshStandardMaterial;
}

export interface RigMonstro {
  raiz: THREE.Group;
  corpo: THREE.Group;
  cabeca: THREE.Group;
  bracoEsq: THREE.Group;
  bracoDir: THREE.Group;
  coneVisao: THREE.Mesh;
  sombra: THREE.Mesh;
  garrasPrimeiraPessoa: THREE.Group;
  garraEsq1p: THREE.Group;
  garraDir1p: THREE.Group;
}

export interface RigAbajurSecagem {
  id: string;
  grupo: THREE.Group;
  bulboMat: THREE.MeshStandardMaterial;
  haloMat: THREE.MeshBasicMaterial;
}

export interface RigCarroFuga {
  grupo: THREE.Group;
  farolMat: THREE.MeshStandardMaterial;
  luzFarol: THREE.PointLight;
  rodaFaltando: THREE.Mesh;
  haloMat: THREE.MeshBasicMaterial;
  pecasVisuais: THREE.Mesh[];
}

export interface CenaQuartoConstruida {
  sobreviventes: Map<PersonagemId, RigSobrevivente>;
  monstro: RigMonstro;
  luzAbajurEscrivaninha: THREE.PointLight;
  bulboAbajurEscrivaninha: THREE.MeshStandardMaterial;
  luzAbajurCama: THREE.PointLight;
  bulboAbajurCama: THREE.MeshStandardMaterial;
  pecasMeshes: Map<string, THREE.Group>;
  abajures: RigAbajurSecagem[];
  carro: RigCarroFuga;
  buracoRato: RigBuracoRato;
  armadilha: RigArmadilha;
  rabiscosChao: THREE.Group[];
  farelosInstanced: THREE.InstancedMesh;
  debugGrupo: THREE.Group;
  debugRotasBots: Map<PersonagemId, THREE.Line>;
  debugRotaMonstro: THREE.Line;
  descartar: () => void;
}

function criarTexturaRelogio(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f2e8cf';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#33261d';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 112, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.sin(a) * 84, 128 - Math.cos(a) * 84);
    ctx.lineTo(128 + Math.sin(a) * 100, 128 - Math.cos(a) * 100);
    ctx.lineWidth = i % 3 === 0 ? 7 : 4;
    ctx.stroke();
  }
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128, 62);
  ctx.stroke();
  ctx.strokeStyle = '#b8322a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(176, 148);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function construirCenaQuarto(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): CenaQuartoConstruida {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const texturas: THREE.Texture[] = [];
  const geometrias: THREE.BufferGeometry[] = [];
  const materiais: THREE.Material[] = [];

  const regTex = <T extends THREE.Texture>(t: T): T => {
    texturas.push(t);
    return t;
  };
  const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometrias.push(g);
    return g;
  };
  const regMat = <T extends THREE.Material>(m: T): T => {
    materiais.push(m);
    return m;
  };

  // === TEXTURAS PROCEDURAIS (repetição ajustada para 88×76m!) ===
  const pisoTex = criarTexturaPisoMadeira(maxAniso);
  pisoTex.map.repeat.set(6, 5);
  pisoTex.bumpMap.repeat.set(6, 5);
  regTex(pisoTex.map);
  regTex(pisoTex.bumpMap);
  const paredeTex = regTex(criarTexturaPapelParede(maxAniso));
  paredeTex.repeat.set(5, 2);
  const tapeteTex = regTex(criarTexturaTapetePista(maxAniso));
  const colchaTex = regTex(criarTexturaColcha(maxAniso));
  const massinhaBump = regTex(criarTexturaMassinhaBump(maxAniso));
  const rabiscoTex = regTex(criarTexturaMonstroRabisco(maxAniso));
  const rostoMonstroTex = regTex(criarTexturaRostoMonstro(maxAniso));
  const sombraTex = regTex(criarTexturaSombraContato());
  const coneVisaoTex = regTex(criarTexturaConeVisao());
  const desenho1 = regTex(criarTexturaDesenhoSinistro(maxAniso, 0));
  const desenho2 = regTex(criarTexturaDesenhoSinistro(maxAniso, 1));
  const blocoA = regTex(criarTexturaBlocoABC(maxAniso, 'A', '#b83c32'));
  const blocoB = regTex(criarTexturaBlocoABC(maxAniso, 'B', '#2d6ea3'));
  const blocoC = regTex(criarTexturaBlocoABC(maxAniso, 'C', '#3c8a4c'));
  const relogioTex = regTex(criarTexturaRelogio());

  // === NEBLINA E CÉU NOTURNOS ===
  const ilum = GAME_CONFIG.iluminacao;
  scene.background = new THREE.Color(ilum.corFundo);
  scene.fog = new THREE.FogExp2(ilum.corNeblina, ilum.densidadeNeblina);

  const hemi = new THREE.HemisphereLight(0x3a60a8, 0x18110c, ilum.intensidadeHemi);
  scene.add(hemi);

  const luar = new THREE.DirectionalLight(0x6b97e3, ilum.intensidadeLuar);
  luar.position.set(22, 28, -20);
  if (!isSoftwareGl) {
    luar.castShadow = true;
    luar.shadow.mapSize.set(1024, 1024);
    luar.shadow.camera.near = 2;
    luar.shadow.camera.far = 96;
    luar.shadow.camera.left = -46;
    luar.shadow.camera.right = 46;
    luar.shadow.camera.top = 42;
    luar.shadow.camera.bottom = -42;
    luar.shadow.bias = -0.0005;
    luar.shadow.normalBias = 0.03;
  }
  scene.add(luar);

  const rim = new THREE.DirectionalLight(0x2d4470, ilum.intensidadeRim);
  rim.position.set(-28, 12, 26);
  scene.add(rim);

  // === MATERIAIS COMPARTILHADOS ===
  const matPiso = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: pisoTex.map,
      bumpMap: pisoTex.bumpMap,
      bumpScale: 0.04,
      roughness: 0.76,
      metalness: 0.03,
    }),
  );
  const matParede = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: paredeTex,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );
  const matRodape = regMat(new THREE.MeshStandardMaterial({ color: 0xb2aaa0, roughness: 0.7 }));
  const matMadeiraEscura = regMat(new THREE.MeshStandardMaterial({ color: 0x4b2b17, roughness: 0.68 }));
  const matMadeiraClara = regMat(new THREE.MeshStandardMaterial({ color: 0x99693d, roughness: 0.72 }));
  const matMoveisBrancos = regMat(new THREE.MeshStandardMaterial({ color: 0xb8b0a5, roughness: 0.56 }));
  const matMetal = regMat(new THREE.MeshStandardMaterial({ color: 0x8f96a2, roughness: 0.3, metalness: 0.8 }));
  const matVermelhoLaca = regMat(new THREE.MeshStandardMaterial({ color: 0xa62a26, roughness: 0.36, metalness: 0.1 }));
  const matAzulBrinquedo = regMat(new THREE.MeshStandardMaterial({ color: 0x2f5f94, roughness: 0.72 }));
  const matVerdeBrinquedo = regMat(new THREE.MeshStandardMaterial({ color: 0x3b7d53, roughness: 0.74 }));
  const matAmareloBrinquedo = regMat(new THREE.MeshStandardMaterial({ color: 0xc99636, roughness: 0.72 }));
  const matPapelao = regMat(new THREE.MeshStandardMaterial({ color: 0xa17e52, roughness: 0.9 }));
  const matTecidoRoxo = regMat(new THREE.MeshStandardMaterial({ color: 0x62457a, roughness: 0.92 }));
  const matTecidoTeal = regMat(new THREE.MeshStandardMaterial({ color: 0x2e6f73, roughness: 0.92 }));
  const matMaleta = regMat(new THREE.MeshStandardMaterial({ color: 0x69342a, roughness: 0.75 }));
  const matTunel = regMat(new THREE.MeshStandardMaterial({ color: 0x3b2c25, roughness: 0.92 }));
  const matQueijo = regMat(
    new THREE.MeshStandardMaterial({ color: 0xe6bc45, emissive: 0x7a5912, emissiveIntensity: 0.45, roughness: 0.75 }),
  );
  const matUrso = regMat(new THREE.MeshStandardMaterial({ color: 0x6e4e3d, roughness: 0.95 }));
  const matDomino = regMat(new THREE.MeshStandardMaterial({ color: 0xd8d1c2, roughness: 0.65 }));

  const addBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    shadow = true,
  ) => {
    const m = new THREE.Mesh(regGeo(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    m.castShadow = !isSoftwareGl && shadow;
    m.receiveShadow = !isSoftwareGl;
    parent.add(m);
    return m;
  };

  const addBounds = (
    parent: THREE.Object3D,
    minX: number,
    maxX: number,
    baseY: number,
    topY: number,
    minZ: number,
    maxZ: number,
    mat: THREE.Material,
    shadow = true,
  ) => {
    return addBox(
      parent,
      maxX - minX,
      topY - baseY,
      maxZ - minZ,
      (minX + maxX) / 2,
      (baseY + topY) / 2,
      (minZ + maxZ) / 2,
      mat,
      shadow,
    );
  };

  // === ESTRUTURA DO QUARTO (88×76m) ===
  const { larguraX, comprimentoZ, alturaTeto } = GAME_CONFIG.mapa;
  const piso = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(larguraX, comprimentoZ)), matPiso);
  piso.rotation.x = -Math.PI / 2;
  piso.receiveShadow = !isSoftwareGl;
  scene.add(piso);

  const paredeNorte = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(larguraX, alturaTeto)), matParede);
  paredeNorte.position.set(0, alturaTeto / 2, -comprimentoZ / 2);
  scene.add(paredeNorte);

  const paredeSul = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(larguraX, alturaTeto)), matParede);
  paredeSul.position.set(0, alturaTeto / 2, comprimentoZ / 2);
  paredeSul.rotation.y = Math.PI;
  scene.add(paredeSul);

  const paredeOeste = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(comprimentoZ, alturaTeto)), matParede);
  paredeOeste.position.set(-larguraX / 2, alturaTeto / 2, 0);
  paredeOeste.rotation.y = Math.PI / 2;
  scene.add(paredeOeste);

  const paredeLeste = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(comprimentoZ, alturaTeto)), matParede);
  paredeLeste.position.set(larguraX / 2, alturaTeto / 2, 0);
  paredeLeste.rotation.y = -Math.PI / 2;
  scene.add(paredeLeste);

  const matTeto = regMat(new THREE.MeshStandardMaterial({ color: 0x0b101b, roughness: 0.96 }));
  const teto = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(larguraX, comprimentoZ)), matTeto);
  teto.position.y = alturaTeto;
  teto.rotation.x = Math.PI / 2;
  scene.add(teto);

  // Rodapés externos
  addBox(scene, larguraX, 1.2, 0.28, 0, 0.6, -comprimentoZ / 2 + 0.14, matRodape, false);
  addBox(scene, larguraX, 1.2, 0.28, 0, 0.6, comprimentoZ / 2 - 0.14, matRodape, false);
  addBox(scene, 0.28, 1.2, comprimentoZ, -larguraX / 2 + 0.14, 0.6, 0, matRodape, false);
  addBox(scene, 0.28, 1.2, comprimentoZ, larguraX / 2 - 0.14, 0.6, 0, matRodape, false);

  // === JANELAS COM LUAR ===
  const criarJanela = (x: number, y: number, z: number, rotY: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const matVidro = regMat(
      new THREE.MeshStandardMaterial({
        color: 0x4570bd,
        emissive: 0x203c75,
        emissiveIntensity: 1.5,
        roughness: 0.2,
      }),
    );
    addBox(g, 7.2, 6.8, 0.16, 0, 0, 0, matVidro, false);
    addBox(g, 8.0, 0.44, 0.45, 0, 3.55, 0.14, matRodape, false);
    addBox(g, 8.0, 0.48, 0.52, 0, -3.55, 0.14, matRodape, false);
    addBox(g, 0.44, 7.2, 0.45, -3.7, 0, 0.14, matRodape, false);
    addBox(g, 0.44, 7.2, 0.45, 3.7, 0, 0.14, matRodape, false);
    scene.add(g);
  };
  criarJanela(-19.5, 9.2, -comprimentoZ / 2 + 0.16, 0);
  criarJanela(18.5, 9.2, -comprimentoZ / 2 + 0.16, 0);
  criarJanela(larguraX / 2 - 0.16, 9.2, -6.0, -Math.PI / 2);

  // Feixes sutis de luar no piso
  const matLuarChao = regMat(
    new THREE.MeshBasicMaterial({
      color: 0x6290e0,
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  for (const [fx, fz, fw, fd] of [
    [0.0, -6.0, 14.0, 22.0],
    [-16.0, 8.0, 10.0, 14.0],
    [18.0, 14.0, 10.0, 14.0],
  ]) {
    const feixe = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(fw, fd)), matLuarChao);
    feixe.rotation.x = -Math.PI / 2;
    feixe.position.set(fx, 0.024, fz);
    scene.add(feixe);
  }

  // === PORTA DO QUARTO (Sul) ===
  const porta = new THREE.Group();
  porta.position.set(-4.5, 0, comprimentoZ / 2 - 0.18);
  porta.rotation.y = Math.PI;
  addBox(porta, 7.8, 12.6, 0.35, 0, 6.3, 0, matMoveisBrancos, false);
  addBox(porta, 8.6, 0.5, 0.52, 0, 12.65, 0.1, matRodape, false);
  addBox(porta, 0.5, 12.8, 0.52, -4.1, 6.4, 0.1, matRodape, false);
  addBox(porta, 0.5, 12.8, 0.52, 4.1, 6.4, 0.1, matRodape, false);
  const macaneta = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.42, 12, 10)), matMetal);
  macaneta.position.set(2.7, 5.8, 0.38);
  porta.add(macaneta);
  scene.add(porta);

  // === TAPETE-PISTA GIGANTE (Centro-Sul) ===
  const tapete = new THREE.Mesh(
    regGeo(new THREE.CylinderGeometry(11.0, 11.0, 0.05, 42)),
    regMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: tapeteTex, roughness: 0.95 })),
  );
  tapete.scale.set(1.18, 1, 1.38);
  tapete.position.set(0.0, 0.03, 12.5);
  tapete.receiveShadow = !isSoftwareGl;
  scene.add(tapete);

  // =========================================================================
  // ZONA 1: LABIRINTO DO GUARDA-ROUPA (Noroeste) + Lanterna Gigante
  // =========================================================================
  const guardaRoupa = new THREE.Group();
  addBounds(guardaRoupa, -41.0, -22.0, 0, 7.5, -34.0, -32.8, matMoveisBrancos);
  addBounds(guardaRoupa, -41.0, -39.8, 0, 7.5, -32.8, -10.0, matMoveisBrancos);
  addBounds(guardaRoupa, -41.0, -34.2, 0, 7.5, -11.2, -10.0, matMoveisBrancos);
  addBounds(guardaRoupa, -28.2, -22.0, 0, 7.5, -11.2, -10.0, matMoveisBrancos);
  addBounds(guardaRoupa, -23.2, -22.0, 0, 7.5, -27.5, -24.5, matMoveisBrancos);
  addBounds(guardaRoupa, -23.2, -22.0, 0, 7.5, -17.5, -11.2, matMoveisBrancos);
  // Divisórias internas (cabideiros em círculo)
  addBounds(guardaRoupa, -35.8, -34.6, 0, 5.5, -27.8, -17.2, matMadeiraEscura);
  addBounds(guardaRoupa, -30.4, -29.2, 0, 5.5, -26.8, -19.2, matMadeiraEscura);
  addBounds(guardaRoupa, -34.6, -29.2, 0, 4.5, -27.8, -26.6, matMadeiraClara);
  // Degraus internos
  addBounds(guardaRoupa, -39.2, -35.8, 0, 1.15, -15.6, -12.6, matVerdeBrinquedo);
  addBounds(guardaRoupa, -27.8, -24.8, 0, 1.02, -16.2, -13.4, matMaleta);
  addBounds(guardaRoupa, -27.6, -25.0, 1.02, 1.85, -16.0, -13.6, matAzulBrinquedo);
  // Moldura superior das portas do guarda-roupa (sem bloquear andar!)
  addBox(guardaRoupa, 19.8, 0.48, 24.8, -31.5, 7.7, -22.0, matRodape, false);
  // Casacos pendurados (InstancedMesh leve!)
  const casacoGeo = regGeo(new THREE.BoxGeometry(0.6, 2.8, 1.25));
  const casacos = new THREE.InstancedMesh(casacoGeo, matTecidoTeal, 12);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 12; i++) {
    dummy.position.set(i < 6 ? -35.2 : -29.8, 4.2, -26.2 + (i % 6) * 1.4);
    dummy.rotation.y = (i % 2 === 0 ? 0.08 : -0.08);
    dummy.updateMatrix();
    casacos.setMatrixAt(i, dummy.matrix);
  }
  casacos.instanceMatrix.needsUpdate = true;
  guardaRoupa.add(casacos);
  // Landmark: Lanterna de Pilha Gigante pendurada!
  const lanternaL = new THREE.Mesh(
    regGeo(new THREE.CylinderGeometry(0.55, 0.55, 1.6, 12)),
    regMat(new THREE.MeshStandardMaterial({ color: 0xffd275, emissive: 0xffa62b, emissiveIntensity: 2.2, roughness: 0.3 })),
  );
  lanternaL.position.set(-32.2, 5.4, -22.2);
  guardaRoupa.add(lanternaL);
  const luzGuarda = new THREE.PointLight(0xffb14a, 24, 24, 1.45);
  luzGuarda.position.set(-32.2, 4.6, -22.2);
  guardaRoupa.add(luzGuarda);
  scene.add(guardaRoupa);

  // =========================================================================
  // ZONA 2: TÚNEIS DE RATO NAS PAREDES (Oeste, Norte, Leste)
  // =========================================================================
  const tuneis = new THREE.Group();
  // Oeste
  addBounds(tuneis, -43.8, -40.2, 1.04, 3.4, -8.5, 14.0, matTunel, false);
  addBounds(tuneis, -40.8, -40.0, 0, 3.4, -7.5, -0.2, matRodape, false);
  addBounds(tuneis, -40.8, -40.0, 0, 3.4, 5.2, 12.8, matRodape, false);
  // Norte
  addBounds(tuneis, 14.5, 29.5, 1.04, 3.2, -37.8, -34.2, matTunel, false);
  addBounds(tuneis, 18.2, 25.8, 0, 3.2, -34.6, -33.8, matRodape, false);
  // Leste
  addBounds(tuneis, 40.2, 43.8, 1.04, 3.2, -8.5, 12.0, matTunel, false);
  addBounds(tuneis, 40.0, 40.8, 0, 3.2, -6.8, -0.2, matRodape, false);
  addBounds(tuneis, 40.0, 40.8, 0, 3.2, 4.6, 10.5, matRodape, false);

  // Marcadores visuais (queijos de brinquedo luminosos nas entradas dos túneis!)
  const queijoEntradas: Array<[number, number]> = [
    [-40.2, -8.8], [-40.2, 2.5], [-40.2, 14.3],
    [14.2, -34.0], [29.8, -34.0],
    [40.2, -8.8], [40.2, 2.2], [40.2, 12.3],
  ];
  const queijoGeo = regGeo(new THREE.ConeGeometry(0.45, 0.55, 3));
  const queijos = new THREE.InstancedMesh(queijoGeo, matQueijo, queijoEntradas.length);
  queijoEntradas.forEach(([qx, qz], idx) => {
    dummy.position.set(qx, 0.28, qz);
    dummy.rotation.set(0, idx * 0.9, Math.PI / 2);
    dummy.updateMatrix();
    queijos.setMatrixAt(idx, dummy.matrix);
  });
  queijos.instanceMatrix.needsUpdate = true;
  tuneis.add(queijos);
  scene.add(tuneis);

  // =========================================================================
  // ZONA 3: ESTANTE COM VÁRIOS ANDARES (Norte) + Globo Luminoso
  // =========================================================================
  const estante = new THREE.Group();
  addBounds(estante, -13.0, 13.0, 0, 8.6, -36.8, -35.6, matMadeiraEscura);
  addBounds(estante, -12.6, 12.6, 0, 1.15, -35.6, -29.8, matMadeiraClara);
  addBounds(estante, -10.0, 10.0, 1.15, 2.55, -35.6, -30.8, matMadeiraClara);
  addBounds(estante, -6.2, 6.2, 2.55, 3.95, -35.6, -31.8, matMadeiraClara);
  // Escadas laterais (Oeste & Leste — rota circular!)
  addBounds(estante, -16.4, -12.8, 0, 0.95, -28.8, -25.8, matAzulBrinquedo);
  addBounds(estante, -15.6, -12.6, 0, 1.95, -33.2, -29.4, matVermelhoLaca);
  addBounds(estante, 12.8, 16.4, 0, 0.95, -28.8, -25.8, matVerdeBrinquedo);
  addBounds(estante, 12.6, 15.6, 0, 1.95, -33.2, -29.4, matAmareloBrinquedo);
  // Atalho frontal
  addBounds(estante, -2.6, 2.6, 0, 1.05, -29.2, -26.8, matVermelhoLaca);

  // Fileira de livros decorativos encostados no fundo (InstancedMesh leve!)
  const livroGeo = regGeo(new THREE.BoxGeometry(0.65, 1.35, 0.9));
  const livrosMat = regMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 }));
  const livros = new THREE.InstancedMesh(livroGeo, livrosMat, 30);
  const paletaLivros = [0xa83232, 0x2f5f94, 0x457d47, 0xc78f34, 0x6f4b8a];
  const _cor = new THREE.Color();
  for (let i = 0; i < 30; i++) {
    const lx = -11.4 + (i % 15) * 1.62;
    const ly = i < 15 ? 4.9 : 6.5;
    dummy.position.set(lx, ly, -35.0);
    dummy.rotation.set(0, 0, (i % 5 === 0 ? 0.14 : 0));
    dummy.scale.set(1, 0.85 + ((i * 7) % 5) * 0.08, 1);
    dummy.updateMatrix();
    livros.setMatrixAt(i, dummy.matrix);
    _cor.setHex(paletaLivros[i % paletaLivros.length]);
    livros.setColorAt(i, _cor);
  }
  livros.instanceMatrix.needsUpdate = true;
  if (livros.instanceColor) livros.instanceColor.needsUpdate = true;
  estante.add(livros);

  // Landmark: Globo Terrestre Luminoso no topo da Estante!
  const globo = new THREE.Mesh(
    regGeo(new THREE.SphereGeometry(1.15, 14, 12)),
    regMat(new THREE.MeshStandardMaterial({ color: 0x5ab2ff, emissive: 0x2768c4, emissiveIntensity: 1.5, roughness: 0.35 })),
  );
  globo.position.set(0, 5.45, -34.2);
  estante.add(globo);
  const suporteGlobo = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.18, 0.55, 0.5, 10)), matMetal);
  suporteGlobo.position.set(0, 4.2, -34.2);
  estante.add(suporteGlobo);
  const luzEstante = new THREE.PointLight(0x6db6ff, 22, 26, 1.45);
  luzEstante.position.set(0, 6.2, -31.8);
  estante.add(luzEstante);
  scene.add(estante);

  // =========================================================================
  // ZONA 4: CIDADE DE BLOCOS (Centro) + Torre do Relógio
  // =========================================================================
  const criarBlocoBounds = (
    minX: number,
    maxX: number,
    baseY: number,
    topY: number,
    minZ: number,
    maxZ: number,
    tex: THREE.Texture,
  ) => {
    const m = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(maxX - minX, topY - baseY, maxZ - minZ)),
      regMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex, roughness: 0.8 })),
    );
    m.position.set((minX + maxX) / 2, (baseY + topY) / 2, (minZ + maxZ) / 2);
    m.castShadow = !isSoftwareGl;
    m.receiveShadow = !isSoftwareGl;
    scene.add(m);
    return m;
  };
  // Landmark central: Torre do Relógio de Blocos!
  const torre = new THREE.Group();
  addBounds(torre, -1.8, 1.8, 0, 5.4, -5.8, -2.2, matMadeiraClara);
  const telhadoTorre = new THREE.Mesh(regGeo(new THREE.ConeGeometry(2.8, 2.2, 4)), matVermelhoLaca);
  telhadoTorre.position.set(0, 6.5, -4.0);
  telhadoTorre.rotation.y = Math.PI / 4;
  torre.add(telhadoTorre);
  const matRelogio = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: relogioTex,
      emissive: 0xffd280,
      emissiveIntensity: 0.8,
      roughness: 0.4,
    }),
  );
  for (const [rx, rz, rot] of [
    [0, -2.18, 0],
    [0, -5.82, Math.PI],
    [1.82, -4.0, Math.PI / 2],
    [-1.82, -4.0, -Math.PI / 2],
  ] as Array<[number, number, number]>) {
    const face = new THREE.Mesh(regGeo(new THREE.CircleGeometry(1.05, 16)), matRelogio);
    face.position.set(rx, 4.15, rz);
    face.rotation.y = rot;
    torre.add(face);
  }
  const luzTorre = new THREE.PointLight(0xffd480, 20, 24, 1.45);
  luzTorre.position.set(0, 5.5, -4.0);
  torre.add(luzTorre);
  scene.add(torre);

  criarBlocoBounds(-10.8, -7.2, 0, 1.35, -10.2, -6.6, blocoA);
  criarBlocoBounds(-10.4, -6.8, 0, 1.18, -1.6, 2.0, blocoC);
  criarBlocoBounds(-10.4, -6.8, 1.18, 2.35, -1.6, 2.0, blocoB);
  addBounds(scene, -6.6, -4.4, 0, 1.05, -1.2, 1.2, matAmareloBrinquedo);
  criarBlocoBounds(6.8, 10.4, 0, 1.12, -10.0, -6.4, blocoA);
  criarBlocoBounds(6.8, 10.4, 1.12, 2.25, -10.0, -6.4, blocoC);
  addBounds(scene, 4.4, 6.6, 0, 1.05, -9.4, -7.0, matVerdeBrinquedo);
  criarBlocoBounds(7.0, 10.6, 0, 1.4, -1.2, 2.4, blocoB);
  // Ponte de Blocos (passa por baixo agachado OU por cima!)
  addBounds(scene, -4.8, 4.8, 1.05, 1.65, 3.2, 5.4, matMadeiraClara);
  addBox(scene, 0.55, 1.05, 2.1, -4.52, 0.525, 4.3, matVermelhoLaca, false);
  addBox(scene, 0.55, 1.05, 2.1, 4.52, 0.525, 4.3, matVermelhoLaca, false);

  // Trem de brinquedo conectando a Cidade de Blocos ao lado oeste
  const trem = new THREE.Group();
  addBounds(trem, -16.8, -11.6, 0.28, 1.25, -6.2, -3.6, matAzulBrinquedo);
  addBox(trem, 1.8, 0.85, 2.0, -15.8, 1.5, -4.9, matVermelhoLaca, false);
  const chamine = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.28, 0.36, 0.65, 10)), matMetal);
  chamine.position.set(-12.6, 1.52, -4.9);
  trem.add(chamine);
  scene.add(trem);

  // Mesinha infantil (esconderijo entre blocos e escrivaninha)
  addBounds(scene, 12.0, 17.2, 1.02, 1.85, -16.8, -12.6, matAmareloBrinquedo);
  for (const [lx, lz] of [[12.3, -16.5], [16.9, -16.5], [12.3, -12.9], [16.9, -12.9]]) {
    addBox(scene, 0.34, 1.02, 0.34, lx, 0.51, lz, matMadeiraClara, false);
  }
  addBounds(scene, 9.4, 11.6, 0, 0.92, -15.8, -13.6, matVerdeBrinquedo);

  // =========================================================================
  // ESCRIVANINHA DO JOHNNY (Nordeste)
  // =========================================================================
  const escrivaninha = new THREE.Group();
  addBounds(escrivaninha, 25.0, 38.4, 2.42, 2.85, -30.0, -12.4, matMadeiraClara);
  addBounds(escrivaninha, 25.1, 38.3, 1.05, 2.42, -29.9, -12.5, matMadeiraEscura);
  addBounds(escrivaninha, 32.0, 38.4, 0, 1.05, -30.0, -24.6, matMadeiraEscura);
  addBox(escrivaninha, 0.45, 1.05, 0.45, 25.4, 0.525, -12.8, matMadeiraEscura);
  addBox(escrivaninha, 0.45, 1.05, 0.45, 38.0, 0.525, -12.8, matMadeiraEscura);

  const baseLamp = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.65, 0.78, 0.28, 12)), matVermelhoLaca);
  baseLamp.position.set(35.8, 3.0, -14.8);
  escrivaninha.add(baseLamp);
  addBox(escrivaninha, 0.2, 2.1, 0.2, 35.8, 4.1, -14.8, matVermelhoLaca);
  const bulboAbajurEscrivaninha = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xffc299,
      emissive: 0xff3b2f,
      emissiveIntensity: 2.3,
      roughness: 0.3,
    }),
  );
  const cupulaEscriv = new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.92, 1.1, 14)), matVermelhoLaca);
  cupulaEscriv.position.set(35.0, 4.9, -14.8);
  cupulaEscriv.rotation.z = 0.75;
  escrivaninha.add(cupulaEscriv);
  const bulbo = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.32, 10, 8)), bulboAbajurEscrivaninha);
  bulbo.position.set(34.6, 4.58, -14.8);
  escrivaninha.add(bulbo);
  const luzAbajurEscrivaninha = new THREE.PointLight(0xff4233, ilum.intensidadeAbajurEscrivaninha, 34, 1.45);
  luzAbajurEscrivaninha.position.set(33.2, 5.2, -14.8);
  escrivaninha.add(luzAbajurEscrivaninha);
  scene.add(escrivaninha);

  // Caixa -> Cadeira -> Escrivaninha
  addBounds(scene, 17.4, 19.8, 0, 0.92, -19.2, -16.8, matPapelao);
  addBounds(scene, 20.2, 23.8, 1.32, 1.55, -22.8, -19.2, matMadeiraClara);
  for (const [lx, lz] of [[20.4, -22.6], [23.6, -22.6], [20.4, -19.4], [23.6, -19.4]]) {
    addBox(scene, 0.2, 1.32, 0.2, lx, 0.66, lz, matMetal, false);
  }
  addBounds(scene, 24.8, 28.2, 0, 1.25, -11.4, -8.8, matAzulBrinquedo);

  // =========================================================================
  // ZONA 5: CEMITÉRIO DE BRINQUEDOS NO BAÚ (Sudeste) + Urso Remendado Gigante
  // =========================================================================
  const bau = new THREE.Group();
  addBounds(bau, 20.0, 27.2, 0, 2.6, 8.2, 9.8, matMadeiraClara);
  addBounds(bau, 32.6, 39.2, 0, 2.6, 8.2, 9.8, matMadeiraClara);
  addBounds(bau, 37.6, 39.2, 0, 2.6, 9.8, 26.8, matMadeiraClara);
  addBounds(bau, 20.0, 29.0, 0, 2.6, 28.4, 30.0, matMadeiraClara);
  addBounds(bau, 34.4, 39.2, 0, 2.6, 28.4, 30.0, matMadeiraClara);
  addBounds(bau, 20.0, 21.6, 0, 2.4, 9.8, 15.6, matMadeiraClara);
  addBounds(bau, 20.0, 21.6, 0, 2.4, 22.2, 28.4, matMadeiraClara);
  // Lápides de dominó/tabuleiro
  addBounds(bau, 25.2, 27.0, 0, 1.55, 14.8, 16.4, matDomino);
  addBounds(bau, 32.6, 34.2, 0, 1.85, 14.4, 17.2, matDomino);
  addBounds(bau, 25.8, 27.6, 0, 1.4, 22.2, 24.6, matPapelao);
  // Tambor externo (degrau!)
  const tambor = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(1.4, 1.4, 1.15, 18)), matVermelhoLaca);
  tambor.position.set(17.8, 0.575, 19.0);
  bau.add(tambor);
  // Landmark: Urso Remendado Gigante!
  const urso = new THREE.Group();
  urso.position.set(29.8, 0, 19.2);
  const corpoUrso = new THREE.Mesh(regGeo(new THREE.SphereGeometry(1.45, 12, 10)), matUrso);
  corpoUrso.position.y = 1.4;
  urso.add(corpoUrso);
  const cabUrso = new THREE.Mesh(regGeo(new THREE.SphereGeometry(1.05, 12, 10)), matUrso);
  cabUrso.position.set(0, 3.1, 0.15);
  urso.add(cabUrso);
  for (const ox of [-0.75, 0.75]) {
    const orelha = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.36, 8, 6)), matUrso);
    orelha.position.set(ox, 3.95, 0.05);
    urso.add(orelha);
    const olhoU = new THREE.Mesh(
      regGeo(new THREE.SphereGeometry(0.16, 8, 6)),
      regMat(new THREE.MeshStandardMaterial({ color: 0x1a1718, emissive: 0x55ff88, emissiveIntensity: 0.7 })),
    );
    olhoU.position.set(ox * 0.45, 3.22, 1.05);
    urso.add(olhoU);
  }
  const luzBau = new THREE.PointLight(0x6bd890, 18, 24, 1.45);
  luzBau.position.set(0, 5.2, 1.2);
  urso.add(luzBau);
  bau.add(urso);
  scene.add(bau);

  // =========================================================================
  // ZONA 6: ÁREA ESCURA SOB A CAMA (Sudoeste) + Abajur de Cabeceira Âmbar
  // =========================================================================
  const cama = new THREE.Group();
  const colchaoMat = regMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: colchaTex, roughness: 0.9 }));
  addBounds(cama, -38.6, -20.2, 1.05, 1.52, 4.6, 24.4, matMadeiraEscura);
  addBounds(cama, -38.4, -20.4, 1.52, 2.38, 4.8, 24.2, colchaoMat);
  // Travesseiros na cabeceira
  addBounds(cama, -36.5, -22.5, 2.38, 2.8, 20.5, 23.4, regMat(new THREE.MeshStandardMaterial({ color: 0xc2baaa, roughness: 0.92 })), false);
  // 4 pés externos + 2 pilares escuros internos sob a cama
  for (const [px, pz, alt] of [
    [-37.85, 5.35, 3.8],
    [-20.95, 5.35, 3.8],
    [-37.85, 23.65, 5.5],
    [-20.95, 23.65, 5.5],
  ]) {
    addBox(cama, 0.9, alt, 0.9, px, alt / 2, pz, matMadeiraEscura);
    const bola = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.55, 10, 8)), matMadeiraEscura);
    bola.position.set(px, alt + 0.3, pz);
    cama.add(bola);
  }
  addBounds(cama, -32.0, -30.4, 0, 1.05, 11.6, 13.2, matMadeiraEscura, false);
  addBounds(cama, -27.2, -25.6, 0, 1.05, 16.4, 18.0, matMadeiraEscura, false);
  addBox(cama, 16.8, 2.6, 0.42, -29.4, 3.9, 23.8, matMadeiraEscura);
  scene.add(cama);

  // Degraus para subir na cama!
  addBounds(scene, -19.2, -16.2, 0, 0.98, 13.0, 16.0, matTecidoRoxo);
  addBounds(scene, -19.4, -16.2, 0, 1.46, 8.2, 11.4, matPapelao);
  addBounds(scene, -19.5, -16.1, 1.46, 1.62, 8.1, 11.5, matAzulBrinquedo);

  // Criado-mudo + Landmark Abajur Âmbar
  const criado = new THREE.Group();
  addBounds(criado, -38.2, -32.4, 0, 2.32, 26.4, 31.4, matMoveisBrancos);
  const baseAbCama = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.52, 0.72, 1.05, 12)), matMadeiraClara);
  baseAbCama.position.set(-35.8, 2.85, 29.4);
  criado.add(baseAbCama);
  const bulboAbajurCama = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xffc66e,
      emissive: 0xff9a2e,
      emissiveIntensity: 1.9,
      roughness: 0.45,
      side: THREE.DoubleSide,
    }),
  );
  const cupulaCama = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.75, 1.25, 1.35, 14, 1, true)), bulboAbajurCama);
  cupulaCama.position.set(-35.8, 3.95, 29.4);
  criado.add(cupulaCama);
  const luzAbajurCama = new THREE.PointLight(0xffa43b, ilum.intensidadeAbajurCama, 32, 1.45);
  luzAbajurCama.position.set(-34.2, 4.8, 27.6);
  criado.add(luzAbajurCama);
  scene.add(criado);

  addBounds(scene, -31.2, -28.4, 0.96, 1.15, 27.0, 29.8, matMadeiraClara);

  // === SUL / TAPETE-PISTA ===
  addBounds(scene, -11.4, -7.6, 0, 0.78, 16.8, 19.8, matAzulBrinquedo);
  addBounds(scene, -11.2, -7.8, 0, 1.56, 20.2, 23.0, matVermelhoLaca);
  addBounds(scene, -3.2, 1.2, 0, 0.95, 26.8, 30.4, matTecidoTeal);
  addBounds(scene, 2.6, 5.4, 0, 1.25, 18.0, 20.8, matAmareloBrinquedo);

  // === DESENHOS SINISTROS (portais do Monstro "Entre Desenhos") ===
  const colocarDesenho = (x: number, y: number, z: number, rotY: number, tex: THREE.Texture) => {
    const m = new THREE.Mesh(
      regGeo(new THREE.PlaneGeometry(4.2, 5.2)),
      regMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1 })),
    );
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    scene.add(m);
  };
  colocarDesenho(-24.5, 5.2, -comprimentoZ / 2 + 0.14, 0, desenho1);
  colocarDesenho(22.0, 5.2, -comprimentoZ / 2 + 0.14, 0, desenho2);
  colocarDesenho(larguraX / 2 - 0.14, 5.2, 2.0, -Math.PI / 2, desenho1);
  colocarDesenho(-larguraX / 2 + 0.14, 5.4, 2.5, Math.PI / 2, desenho2);
  colocarDesenho(11.5, 5.2, comprimentoZ / 2 - 0.14, Math.PI, desenho2);

  // === 5 ABAJURES DE SECAGEM ===
  const abajures: RigAbajurSecagem[] = GAME_CONFIG.abajuresSecagem.map((ab) => {
    const g = new THREE.Group();
    g.position.set(ab.x, 0, ab.z);

    const base = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.55, 0.7, 0.2, 12)), matMetal);
    base.position.y = 0.1;
    g.add(base);
    const haste = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.08, 0.08, 3.3, 8)), matMetal);
    haste.position.y = 1.7;
    g.add(haste);

    const cupula = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.35, 0.68, 0.54, 12, 1, true)),
      regMat(new THREE.MeshStandardMaterial({ color: 0x3a2a24, roughness: 0.5, metalness: 0.6, side: THREE.DoubleSide })),
    );
    cupula.position.set(0, 3.35, 0);
    g.add(cupula);

    const bulboMat = regMat(
      new THREE.MeshStandardMaterial({
        color: 0xffb36b,
        emissive: 0xff3c28,
        emissiveIntensity: 1.7,
        roughness: 0.25,
      }),
    );
    const bulboSec = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.24, 10, 8)), bulboMat);
    bulboSec.position.y = 3.16;
    g.add(bulboSec);

    const haloMat = regMat(
      new THREE.MeshBasicMaterial({
        color: 0xff4526,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
      }),
    );
    const halo = new THREE.Mesh(regGeo(new THREE.CircleGeometry(1.5, 18)), haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.032;
    g.add(halo);

    scene.add(g);
    return { id: ab.id, grupo: g, bulboMat, haloMat };
  });

  // === CARRINHO DE FUGA ===
  const carroGrupo = new THREE.Group();
  carroGrupo.position.set(GAME_CONFIG.spawn.carro.x, 0, GAME_CONFIG.spawn.carro.z);
  carroGrupo.rotation.y = GAME_CONFIG.spawn.carro.yaw;
  addBox(carroGrupo, 3.2, 0.56, 1.8, 0, 0.42, 0, matVermelhoLaca);
  addBox(carroGrupo, 1.6, 0.66, 1.56, -0.24, 0.96, 0, regMat(new THREE.MeshStandardMaterial({ color: 0xc8483c, roughness: 0.42 })));
  const calotaMat = regMat(new THREE.MeshStandardMaterial({ color: 0x1c1f26, roughness: 0.85 }));
  for (const [wx, wz] of [[-1.02, -0.92], [1.02, -0.92], [-1.02, 0.92]]) {
    const roda = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.38, 0.38, 0.26, 14)), calotaMat);
    roda.rotation.x = Math.PI / 2;
    roda.position.set(wx, 0.38, wz);
    carroGrupo.add(roda);
  }
  const rodaFaltando = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.38, 0.38, 0.26, 14)), calotaMat);
  rodaFaltando.rotation.x = Math.PI / 2;
  rodaFaltando.position.set(1.02, 0.38, 0.92);
  rodaFaltando.visible = false;
  carroGrupo.add(rodaFaltando);

  const farolMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff0c2,
      emissive: 0xffd25a,
      emissiveIntensity: 0.2,
      roughness: 0.2,
    }),
  );
  for (const fz of [-0.52, 0.52]) {
    const farol = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.16, 10, 8)), farolMat);
    farol.position.set(1.6, 0.52, fz);
    carroGrupo.add(farol);
  }
  const luzFarol = new THREE.PointLight(0xffdd78, 0, 22, 1.4);
  luzFarol.position.set(2.8, 1.0, 0);
  carroGrupo.add(luzFarol);

  const pecasVisuais: THREE.Mesh[] = GAME_CONFIG.pecasCatalogo.map((p, idx) => {
    const m = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.28, 0.24, 0.28)),
      regMat(new THREE.MeshStandardMaterial({ color: p.cor, emissive: p.cor, emissiveIntensity: 0.6, roughness: 0.4 })),
    );
    m.position.set(-0.75 + (idx % 3) * 0.6, 0.82, idx < 3 ? -0.4 : 0.4);
    m.visible = false;
    carroGrupo.add(m);
    return m;
  });

  const haloCarroMat = regMat(
    new THREE.MeshBasicMaterial({
      color: 0xe5a93b,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    }),
  );
  const haloCarro = new THREE.Mesh(regGeo(new THREE.RingGeometry(2.1, 2.5, 28)), haloCarroMat);
  haloCarro.rotation.x = -Math.PI / 2;
  haloCarro.position.y = 0.035;
  carroGrupo.add(haloCarro);
  scene.add(carroGrupo);

  // === 6 PEÇAS ===
  const pecasMeshes = new Map<string, THREE.Group>();
  for (const peca of GAME_CONFIG.pecasCatalogo) {
    const g = new THREE.Group();
    const corMat = regMat(
      new THREE.MeshStandardMaterial({
        color: peca.cor,
        emissive: peca.cor,
        emissiveIntensity: 1.05,
        roughness: 0.35,
      }),
    );

    if (peca.id === 'pilha_aa') {
      const cil = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.46, 10)), corMat);
      cil.position.y = 0.38;
      g.add(cil);
      const polo = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 8)), matMetal);
      polo.position.y = 0.63;
      g.add(polo);
    } else if (peca.id === 'roda_tampinha') {
      const roda = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.3, 0.3, 0.18, 14)), corMat);
      roda.rotation.x = Math.PI / 2;
      roda.position.y = 0.38;
      g.add(roda);
    } else if (peca.id === 'eixo_lapis') {
      const lapis = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.72, 6)), corMat);
      lapis.rotation.z = Math.PI / 2.2;
      lapis.position.y = 0.38;
      g.add(lapis);
    } else if (peca.id === 'volante_botao') {
      const anel = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.25, 0.065, 8, 16)), corMat);
      anel.position.y = 0.42;
      g.add(anel);
    } else if (peca.id === 'engrenagem') {
      const eng = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.22, 0.075, 6, 10)), corMat);
      eng.position.y = 0.4;
      g.add(eng);
    } else {
      const hasteCh = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.12, 0.46, 0.12)), corMat);
      hasteCh.position.y = 0.36;
      g.add(hasteCh);
      const asa = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.15, 0.05, 6, 10)), corMat);
      asa.position.y = 0.6;
      g.add(asa);
    }

    const aura = new THREE.Mesh(
      regGeo(new THREE.CircleGeometry(0.7, 16)),
      regMat(new THREE.MeshBasicMaterial({ color: peca.cor, transparent: true, opacity: 0.4, depthWrite: false })),
    );
    aura.rotation.x = -Math.PI / 2;
    aura.position.y = 0.04;
    g.add(aura);

    scene.add(g);
    pecasMeshes.set(peca.id, g);
  }

  // === FARELOS DE MASSINHA ===
  const farelosGeo = regGeo(new THREE.DodecahedronGeometry(0.09, 0));
  const farelosMat = regMat(new THREE.MeshStandardMaterial({ color: 0xd96b38, roughness: 0.9 }));
  const farelosInstanced = new THREE.InstancedMesh(farelosGeo, farelosMat, 48);
  farelosInstanced.frustumCulled = false;
  const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < 48; i++) {
    farelosInstanced.setMatrixAt(i, zeroMat);
  }
  farelosInstanced.instanceMatrix.needsUpdate = true;
  scene.add(farelosInstanced);

  // === BURACO DE RATO (Parede Oeste dentro do corredor de túneis!) ===
  const buracoGrupo = new THREE.Group();
  buracoGrupo.position.set(GAME_CONFIG.spawn.buracoRato.x - 1.5, 0, GAME_CONFIG.spawn.buracoRato.z);
  buracoGrupo.rotation.y = Math.PI / 2;
  const interiorMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x0c0a0d,
      emissive: 0xffb347,
      emissiveIntensity: 0.0,
      roughness: 0.9,
    }),
  );
  const arcoBuraco = new THREE.Mesh(
    regGeo(new THREE.CylinderGeometry(0.95, 0.95, 0.25, 16, 1, false, 0, Math.PI)),
    interiorMat,
  );
  arcoBuraco.rotation.z = Math.PI / 2;
  arcoBuraco.rotation.y = Math.PI / 2;
  arcoBuraco.position.set(0, 0.85, 0);
  buracoGrupo.add(arcoBuraco);
  const molduraBuraco = new THREE.Mesh(
    regGeo(new THREE.TorusGeometry(0.96, 0.14, 8, 18, Math.PI)),
    matMadeiraEscura,
  );
  molduraBuraco.position.set(0, 0.85, 0.1);
  buracoGrupo.add(molduraBuraco);
  const haloBuracoMat = regMat(
    new THREE.MeshBasicMaterial({ color: 0xffc857, transparent: true, opacity: 0, depthWrite: false }),
  );
  const haloBuraco = new THREE.Mesh(regGeo(new THREE.CircleGeometry(1.5, 18)), haloBuracoMat);
  haloBuraco.rotation.x = -Math.PI / 2;
  haloBuraco.position.set(0, 0.04, 1.15);
  buracoGrupo.add(haloBuraco);
  const luzBuraco = new THREE.PointLight(0xffbe55, 0, 14, 1.6);
  luzBuraco.position.set(0, 1.1, 1.2);
  buracoGrupo.add(luzBuraco);
  scene.add(buracoGrupo);

  // === ARMADILHA / OBJETO NO CHÃO ===
  const armadilhaGrupo = new THREE.Group();
  armadilhaGrupo.visible = false;
  const armadilhaMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xc7e882,
      emissive: 0xc7e882,
      emissiveIntensity: 0.7,
      roughness: 0.35,
      transparent: true,
      opacity: 0.88,
    }),
  );
  const armadilhaDisc = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(1.15, 1.15, 0.08, 18)), armadilhaMat);
  armadilhaDisc.position.y = 0.05;
  armadilhaGrupo.add(armadilhaDisc);
  scene.add(armadilhaGrupo);

  // === RABISCOS NO CHÃO (Monstro) ===
  const rabiscosChao: THREE.Group[] = [];
  const matRabiscoDisco = regMat(
    new THREE.MeshBasicMaterial({ color: 0xb81e28, transparent: true, opacity: 0.72, depthWrite: false }),
  );
  const matRabiscoAnel = regMat(
    new THREE.MeshBasicMaterial({ color: 0x0d090f, transparent: true, opacity: 0.9, depthWrite: false }),
  );
  for (let i = 0; i < GAME_CONFIG.monstroJogador.maxRabiscos; i++) {
    const g = new THREE.Group();
    const disco = new THREE.Mesh(
      regGeo(new THREE.RingGeometry(0.42, GAME_CONFIG.monstroJogador.raioRabisco, 24)),
      matRabiscoDisco,
    );
    disco.rotation.x = -Math.PI / 2;
    disco.position.y = 0.035;
    const anel = new THREE.Mesh(regGeo(new THREE.RingGeometry(0.95, 1.18, 12)), matRabiscoAnel);
    anel.rotation.x = -Math.PI / 2;
    anel.position.y = 0.042;
    g.add(disco, anel);
    g.visible = false;
    scene.add(g);
    rabiscosChao.push(g);
  }

  // === OS 4 BONECOS DE MASSINHA ===
  const sobreviventes = new Map<PersonagemId, RigSobrevivente>();
  PERSONAGENS.forEach((p) => {
    const rig = criarBonecoMassinha(
      p.id,
      p.corPele,
      p.corMacacao,
      p.corTouca,
      massinhaBump,
      sombraTex,
      blocoA,
      isSoftwareGl,
      regGeo,
      regMat,
    );
    scene.add(rig.raiz);
    sobreviventes.set(p.id, rig);
  });

  // === MONSTRO (THE THING) ===
  const monstro = criarMonstroTheThing(rabiscoTex, rostoMonstroTex, sombraTex, coneVisaoTex, isSoftwareGl, regGeo, regMat);
  monstro.raiz.position.set(GAME_CONFIG.spawn.monstro.x, 0, GAME_CONFIG.spawn.monstro.z);
  monstro.raiz.rotation.y = GAME_CONFIG.spawn.monstro.yaw;
  scene.add(monstro.raiz);

  // === ETAPA 1: LINHAS 3D DE DEPURAÇÃO DA IA ===
  const debugGrupo = new THREE.Group();
  debugGrupo.visible = false;
  const debugRotasBots = new Map<PersonagemId, THREE.Line>();
  PERSONAGENS.forEach((p) => {
    const geo = regGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(2), 3));
    const mat = regMat(new THREE.LineBasicMaterial({ color: p.corMacacao }));
    const line = new THREE.Line(geo, mat);
    line.frustumCulled = false;
    debugGrupo.add(line);
    debugRotasBots.set(p.id, line);
  });
  const mGeo = regGeo(new THREE.BufferGeometry());
  mGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(2), 3));
  const mMat = regMat(new THREE.LineBasicMaterial({ color: 0xff2e44 }));
  const debugRotaMonstro = new THREE.Line(mGeo, mMat);
  debugRotaMonstro.frustumCulled = false;
  debugGrupo.add(debugRotaMonstro);
  scene.add(debugGrupo);

  const descartar = () => {
    texturas.forEach((t) => t.dispose());
    geometrias.forEach((g) => g.dispose());
    materiais.forEach((m) => m.dispose());
  };

  return {
    sobreviventes,
    monstro,
    luzAbajurEscrivaninha,
    bulboAbajurEscrivaninha,
    luzAbajurCama,
    bulboAbajurCama,
    pecasMeshes,
    abajures,
    carro: {
      grupo: carroGrupo,
      farolMat,
      luzFarol,
      rodaFaltando,
      haloMat: haloCarroMat,
      pecasVisuais,
    },
    buracoRato: {
      grupo: buracoGrupo,
      luz: luzBuraco,
      interiorMat,
      haloMat: haloBuracoMat,
    },
    armadilha: {
      grupo: armadilhaGrupo,
      meshMat: armadilhaMat,
    },
    rabiscosChao,
    farelosInstanced,
    debugGrupo,
    debugRotasBots,
    debugRotaMonstro,
    descartar,
  };
}

function criarBonecoMassinha(
  id: PersonagemId,
  corPele: string,
  corMacacao: string,
  corTouca: string,
  bumpMassinha: THREE.Texture,
  sombraTex: THREE.Texture,
  blocoTex: THREE.Texture,
  isSoftwareGl: boolean,
  regGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  regMat: <T extends THREE.Material>(m: T) => T,
): RigSobrevivente {
  const raiz = new THREE.Group();
  const corpo = new THREE.Group();
  raiz.add(corpo);

  const matPele = regMat(
    new THREE.MeshStandardMaterial({ color: corPele, bumpMap: bumpMassinha, bumpScale: 0.035, roughness: 0.86, flatShading: true }),
  );
  const matMacacao = regMat(
    new THREE.MeshStandardMaterial({ color: corMacacao, bumpMap: bumpMassinha, bumpScale: 0.04, roughness: 0.84, flatShading: true }),
  );
  const matTouca = regMat(
    new THREE.MeshStandardMaterial({ color: corTouca, bumpMap: bumpMassinha, bumpScale: 0.04, roughness: 0.9, flatShading: true }),
  );
  const matBota = regMat(new THREE.MeshStandardMaterial({ color: 0x4b352a, roughness: 0.88, flatShading: true }));
  const matOlhoBranco = regMat(new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.3 }));
  const matBotao = regMat(new THREE.MeshStandardMaterial({ color: 0x1e1918, roughness: 0.35 }));

  const tronco = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.27, 0.33, 0.48, 8)), matMacacao);
  tronco.position.y = 0.48;
  tronco.castShadow = !isSoftwareGl;
  corpo.add(tronco);

  for (const bx of [-0.09, 0.09]) {
    const bt = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.03, 8)), matBotao);
    bt.rotation.x = Math.PI / 2;
    bt.position.set(bx, 0.56, 0.28);
    corpo.add(bt);
  }

  const mochila = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.32, 0.28, 0.16)), matTouca);
  mochila.position.set(0, 0.52, -0.28);
  corpo.add(mochila);

  const cabeca = new THREE.Group();
  cabeca.position.set(0, 0.86, 0);
  const cranio = new THREE.Mesh(regGeo(new THREE.IcosahedronGeometry(0.29, 1)), matPele);
  cranio.castShadow = !isSoftwareGl;
  cabeca.add(cranio);

  const touca = new THREE.Mesh(
    regGeo(new THREE.SphereGeometry(0.308, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.48)),
    matTouca,
  );
  touca.position.y = 0.09;
  touca.rotation.x = -0.35;
  cabeca.add(touca);
  const pompom = new THREE.Mesh(regGeo(new THREE.DodecahedronGeometry(0.088, 0)), matMacacao);
  pompom.position.set(0, 0.34, -0.18);
  cabeca.add(pompom);

  for (const ex of [-0.095, 0.095]) {
    const globo = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.072, 10, 8)), matOlhoBranco);
    globo.position.set(ex, 0.01, 0.24);
    globo.scale.set(0.95, 1.15, 0.55);
    cabeca.add(globo);
    const pupila = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.028, 8, 6)), matBotao);
    pupila.position.set(ex, 0.01, 0.282);
    cabeca.add(pupila);
  }
  corpo.add(cabeca);

  const criarBraco = (lado: number) => {
    const g = new THREE.Group();
    g.position.set(lado * 0.32, 0.64, 0);
    const manga = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.08, 0.075, 0.34, 7)), matMacacao);
    manga.position.y = -0.13;
    manga.rotation.z = lado * 0.22;
    g.add(manga);
    const mao = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.08, 8, 6)), matPele);
    mao.position.set(lado * 0.04, -0.32, 0);
    g.add(mao);
    return g;
  };
  const bracoEsq = criarBraco(-1);
  const bracoDir = criarBraco(1);
  corpo.add(bracoEsq, bracoDir);

  const pecaNaMao = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(0.22, 0.22, 0.22)),
    regMat(new THREE.MeshStandardMaterial({ color: 0xe5a93b, emissive: 0xe5a93b, emissiveIntensity: 0.65, roughness: 0.3 })),
  );
  pecaNaMao.position.set(0, -0.36, 0.16);
  pecaNaMao.visible = false;
  bracoDir.add(pecaNaMao);

  const criarPerna = (lado: number) => {
    const g = new THREE.Group();
    g.position.set(lado * 0.14, 0.26, 0);
    const perna = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.095, 0.09, 0.22, 7)), matMacacao);
    perna.position.y = -0.11;
    g.add(perna);
    const pe = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.16, 0.1, 0.24)), matBota);
    pe.position.set(0, -0.21, 0.05);
    g.add(pe);
    return g;
  };
  const pernaEsq = criarPerna(-1);
  const pernaDir = criarPerna(1);
  corpo.add(pernaEsq, pernaDir);

  const disfarceBloco = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(0.95, 0.95, 0.95)),
    regMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: blocoTex, roughness: 0.82 })),
  );
  disfarceBloco.position.y = 0.475;
  disfarceBloco.visible = false;
  raiz.add(disfarceBloco);

  const sombra = new THREE.Mesh(
    regGeo(new THREE.CircleGeometry(0.55, 18)),
    regMat(new THREE.MeshBasicMaterial({ map: sombraTex, transparent: true, depthWrite: false })),
  );
  sombra.rotation.x = -Math.PI / 2;
  sombra.position.y = 0.025;
  raiz.add(sombra);

  return {
    id,
    raiz,
    corpo,
    cabeca,
    bracoEsq,
    bracoDir,
    pernaEsq,
    pernaDir,
    sombra,
    pecaNaMao,
    disfarceBloco,
    materiaisMassinha: [matPele, matMacacao, matTouca],
  };
}

function criarMonstroTheThing(
  rabiscoTex: THREE.Texture,
  rostoTex: THREE.Texture,
  sombraTex: THREE.Texture,
  coneVisaoTex: THREE.Texture,
  isSoftwareGl: boolean,
  regGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  regMat: <T extends THREE.Material>(m: T) => T,
): RigMonstro {
  const raiz = new THREE.Group();
  const corpo = new THREE.Group();
  raiz.add(corpo);

  const matCorpo = regMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: rabiscoTex, roughness: 0.95, metalness: 0.05 }),
  );
  const matRabiscoVermelho = regMat(
    new THREE.MeshStandardMaterial({ color: 0xc81e28, emissive: 0x6b0e14, emissiveIntensity: 0.95, roughness: 0.85 }),
  );

  const manto = new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.68, 2.55, 9)), matCorpo);
  manto.position.y = 1.28;
  manto.scale.set(1.0, 1.0, 0.72);
  manto.castShadow = !isSoftwareGl;
  corpo.add(manto);

  for (let i = 0; i < 4; i++) {
    const risco = new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.08, 0.68, 5)), matRabiscoVermelho);
    risco.position.set((i % 2 === 0 ? -1 : 1) * 0.25, 1.2 + i * 0.35, -0.28);
    risco.rotation.x = -0.65;
    risco.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.35;
    corpo.add(risco);
  }

  const cabeca = new THREE.Group();
  cabeca.position.set(0, 2.28, 0.06);
  const rostoPlano = new THREE.Mesh(
    regGeo(new THREE.PlaneGeometry(0.95, 1.12)),
    regMat(new THREE.MeshBasicMaterial({ map: rostoTex, transparent: true, side: THREE.DoubleSide })),
  );
  rostoPlano.position.set(0, 0.05, 0.26);
  cabeca.add(rostoPlano);

  const baseCabeca = new THREE.Mesh(regGeo(new THREE.DodecahedronGeometry(0.42, 0)), matCorpo);
  baseCabeca.scale.set(0.95, 1.1, 0.65);
  cabeca.add(baseCabeca);

  const aba = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.62, 0.68, 0.08, 9)), matCorpo);
  aba.position.set(0.02, 0.48, 0);
  aba.rotation.z = -0.09;
  cabeca.add(aba);
  const copa = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.44, 0.34, 0.78, 8)), matCorpo);
  copa.position.set(0.06, 0.88, 0);
  copa.rotation.z = -0.14;
  cabeca.add(copa);
  corpo.add(cabeca);

  const criarBracoMonstro = (lado: number) => {
    const g = new THREE.Group();
    g.position.set(lado * 0.48, 1.98, 0.05);
    const superior = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.085, 0.065, 1.05, 6)), matCorpo);
    superior.position.y = -0.45;
    superior.rotation.z = lado * 0.28;
    g.add(superior);
    const antebraco = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.06, 0.038, 1.05, 6)), matCorpo);
    antebraco.position.set(lado * 0.16, -1.25, 0.18);
    antebraco.rotation.x = -0.42;
    g.add(antebraco);
    for (let c = -1; c <= 1; c++) {
      const garra = new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.04, 0.42, 4)), matRabiscoVermelho);
      garra.position.set(lado * 0.16 + c * 0.07, -1.82, 0.48);
      garra.rotation.x = Math.PI * 0.75;
      garra.rotation.z = c * 0.25;
      g.add(garra);
    }
    return g;
  };
  const bracoEsq = criarBracoMonstro(-1);
  const bracoDir = criarBracoMonstro(1);
  corpo.add(bracoEsq, bracoDir);

  const alcanceCone = GAME_CONFIG.monstro.distanciaVisao * 0.75;
  const aberturaRad = (GAME_CONFIG.monstro.anguloVisaoGraus * Math.PI) / 180;
  const geoCone = new THREE.CircleGeometry(alcanceCone, 20, Math.PI / 2 - aberturaRad / 2, aberturaRad);
  const coneVisao = new THREE.Mesh(
    regGeo(geoCone),
    regMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        map: coneVisaoTex,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    ),
  );
  coneVisao.rotation.x = Math.PI / 2;
  coneVisao.position.y = 0.045;
  raiz.add(coneVisao);

  const sombra = new THREE.Mesh(
    regGeo(new THREE.CircleGeometry(0.82, 18)),
    regMat(new THREE.MeshBasicMaterial({ map: sombraTex, transparent: true, depthWrite: false })),
  );
  sombra.rotation.x = -Math.PI / 2;
  sombra.position.y = 0.022;
  raiz.add(sombra);

  const garrasPrimeiraPessoa = new THREE.Group();
  const criarGarra1p = (lado: number) => {
    const g = new THREE.Group();
    g.position.set(lado * 0.42, -0.36, -0.62);
    g.rotation.y = -lado * 0.22;
    const pulso = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.065, 0.095, 0.42, 7)), matCorpo);
    pulso.position.set(0, -0.12, 0.08);
    pulso.rotation.x = 0.55;
    pulso.rotation.z = lado * 0.14;
    g.add(pulso);
    for (let c = -1; c <= 1; c++) {
      const dedo = new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.032, 0.30, 5)), matRabiscoVermelho);
      dedo.position.set(c * 0.048, 0.055, -0.02);
      dedo.rotation.x = -0.45;
      dedo.rotation.z = -lado * 0.12 + c * 0.2;
      g.add(dedo);
    }
    return g;
  };
  const garraEsq1p = criarGarra1p(-1);
  const garraDir1p = criarGarra1p(1);
  garrasPrimeiraPessoa.add(garraEsq1p, garraDir1p);
  garrasPrimeiraPessoa.visible = false;

  return {
    raiz,
    corpo,
    cabeca,
    bracoEsq,
    bracoDir,
    coneVisao,
    sombra,
    garrasPrimeiraPessoa,
    garraEsq1p,
    garraDir1p,
  };
}
