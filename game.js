// Elementos da tela
const canvas = document.getElementById("tela-jogo");
const ctx = canvas.getContext("2d");
const elRodada = document.getElementById("rodada-atual");
const elPontuacao = document.getElementById("pontuacao");
const elVidas = document.getElementById("vidas-container");
const elExpressao = document.getElementById("expressao-matematica");
const elFeedback = document.getElementById("mensagem-feedback");
const elOverlay = document.getElementById("overlay-tela");
const elOverlayTitulo = document.getElementById("overlay-titulo");
const elOverlayTexto = document.getElementById("overlay-texto");
const btnIniciar = document.getElementById("btn-iniciar");
const btnTema = document.getElementById("btn-tema");
const botoesDirecao = document.querySelectorAll(".btn-dir");

// Configurações do mapa (11 colunas x 9 linhas, cada bloco = 40px)
const TAMANHO_BLOCO = 40;
const COLUNAS = 11;
const LINHAS = 9;

// 1 = parede (régua/estante escolar), 0 = corredor livre
const MAPA_BASE = [
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  [1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1],
  [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1],
  [1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1],
  [1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1],
  [1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1],
  [1, 0, 1, 1, 1, 0, 0, 0, 1, 0, 1],
  [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
];

// Lista das 8 rodadas com dificuldade crescente e explicação didática
const RODADAS = [
  {
    conta: "14 + 19 = ?",
    correta: 33,
    erradas: [23, 31, 43],
    explicacao: "14 + 19 = 33 (some 14 + 20 = 34 e tire 1)."
  },
  {
    conta: "45 - 18 = ?",
    correta: 27,
    erradas: [33, 23, 37],
    explicacao: "45 - 18 = 27 (45 - 10 = 35, e 35 - 8 = 27)."
  },
  {
    conta: "7 × 8 = ?",
    correta: 56,
    erradas: [54, 48, 64],
    explicacao: "7 × 8 = 56 na tabuada do 7 e do 8."
  },
  {
    conta: "72 ÷ 9 = ?",
    correta: 8,
    erradas: [7, 9, 6],
    explicacao: "72 ÷ 9 = 8, pois 8 × 9 = 72."
  },
  {
    conta: "15 × 4 = ?",
    correta: 60,
    erradas: [45, 50, 65],
    explicacao: "15 × 4 = 60 (o dobro de 15 é 30, e o dobro de 30 é 60)."
  },
  {
    conta: "96 ÷ 6 = ?",
    correta: 16,
    erradas: [14, 18, 12],
    explicacao: "96 ÷ 6 = 16 (60 ÷ 6 = 10 e 36 ÷ 6 = 6; 10 + 6 = 16)."
  },
  {
    conta: "12 × 6 - 10 = ?",
    correta: 62,
    erradas: [72, 52, 60],
    explicacao: "Primeiro multiplicamos: 12 × 6 = 72. Depois subtraímos 10 = 62."
  },
  {
    conta: "84 ÷ 4 + 19 = ?",
    correta: 40,
    erradas: [30, 41, 38],
    explicacao: "Primeiro dividimos: 84 ÷ 4 = 21. Depois somamos 19 = 40."
  }
];

// Estado principal do jogo
let estadoJogo = {
  ativo: false,
  rodadaIndice: 0,
  pontos: 0,
  vidas: 3,
  tempoInicio: 0,
  pausadoFeedback: false,
  invulneravelAte: 0
};

// Posição e direção do personagem Pacguel (em coordenadas do grid)
let pacguel = {
  col: 5,
  lin: 4,
  direcao: "RIGHT",
  bocaAberta: true
};

// Itens numéricos espalhados no labirinto
let opcoesNoMapa = [];

// Borrachas patrulheiras (inimigos)
let borrachas = [];

// Controle de tempo dos loops
let ultimoPassoPacguel = 0;
let ultimoPassoBorracha = 0;
let ultimoPiscaBoca = 0;
let idAnimacao = null;

// Preferência do sistema por menos animação
const prefereMenosAnimacao = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// --- INTEGRAÇÃO COM O PORTAL (CONTRATO VRGAME) ---
function notificarAlturaPortal() {
  const altura = document.documentElement.scrollHeight;
  window.parent.postMessage({ type: "vrgame:resize", height: altura }, "*");
}

window.addEventListener("load", () => {
  window.parent.postMessage({ type: "vrgame:ready" }, "*");
  notificarAlturaPortal();
});

window.addEventListener("resize", notificarAlturaPortal);

window.addEventListener("message", (evento) => {
  const dados = evento.data;
  if (!dados || typeof dados !== "object") return;

  if (dados.type === "vrgame:theme") {
    const tema = dados.theme === "dark" ? "dark" : "light";
    aplicarTema(tema);
  }

  if (dados.type === "vrgame:fullscreen") {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  }
});

// Alternância de tema claro e escuro
function aplicarTema(tema) {
  if (tema === "dark") {
    document.documentElement.setAttribute("data-theme", "dark");
  } else {
    document.documentElement.removeAttribute("data-theme");
  }
  desenharJogo();
  notificarAlturaPortal();
}

btnTema.addEventListener("click", () => {
  const atual = document.documentElement.getAttribute("data-theme");
  aplicarTema(atual === "dark" ? "light" : "dark");
});

// --- FUNÇÕES DE LÓGICA DO JOGO ---
function iniciarNovoJogo() {
  estadoJogo = {
    ativo: true,
    rodadaIndice: 0,
    pontos: 0,
    vidas: 3,
    tempoInicio: Date.now(),
    pausadoFeedback: false,
    invulneravelAte: Date.now() + 1500
  };

  elOverlay.classList.add("oculto");
  atualizarPainelSuperior();
  prepararRodada(0);

  if (idAnimacao) cancelAnimationFrame(idAnimacao);
  idAnimacao = requestAnimationFrame(loopPrincipal);
  notificarAlturaPortal();
}

function prepararRodada(indice) {
  const rodada = RODADAS[indice];
  elRodada.textContent = `${indice + 1}/${RODADAS.length}`;
  elExpressao.textContent = rodada.conta;
  elFeedback.textContent = "Guie o Pacguel até a resposta correta!";
  elFeedback.className = "feedback";

  // Posiciona Pacguel no centro seguro
  pacguel.col = 5;
  pacguel.lin = 4;
  pacguel.direcao = "RIGHT";
  estadoJogo.invulneravelAte = Date.now() + 1500;

  // Cantos livres do labirinto para espalhar os 4 números
  const posicoesCantos = [
    { col: 1, lin: 1 },
    { col: 9, lin: 1 },
    { col: 1, lin: 7 },
    { col: 9, lin: 7 }
  ];

  // Embaralha os cantos
  posicoesCantos.sort(() => Math.random() - 0.5);

  const listaValores = [
    { valor: rodada.correta, certa: true },
    { valor: rodada.erradas[0], certa: false },
    { valor: rodada.erradas[1], certa: false },
    { valor: rodada.erradas[2], certa: false }
  ];

  opcoesNoMapa = listaValores.map((item, idx) => ({
    col: posicoesCantos[idx].col,
    lin: posicoesCantos[idx].lin,
    valor: item.valor,
    certa: item.certa,
    comida: false
  }));

  // Configura as borrachas patrulheiras (1 nas primeiras rodadas, 2 a partir da rodada 4)
  borrachas = [
    { col: 3, lin: 1, dCol: 0, dLin: 1 }
  ];
  if (indice >= 3) {
    borrachas.push({ col: 7, lin: 7, dCol: 0, dLin: -1 });
  }
}

function atualizarPainelSuperior() {
  elPontuacao.textContent = estadoJogo.pontos;
  elVidas.textContent = "❤️".repeat(Math.max(0, estadoJogo.vidas));
}

function podeMoverPara(col, lin) {
  if (col < 0 || col >= COLUNAS || lin < 0 || lin >= LINHAS) return false;
  return MAPA_BASE[lin][col] === 0;
}

function moverPacguel(novaDirecao) {
  if (!estadoJogo.ativo || estadoJogo.pausadoFeedback) return;

  pacguel.direcao = novaDirecao;
  let proxCol = pacguel.col;
  let proxLin = pacguel.lin;

  if (novaDirecao === "UP") proxLin--;
  if (novaDirecao === "DOWN") proxLin++;
  if (novaDirecao === "LEFT") proxCol--;
  if (novaDirecao === "RIGHT") proxCol++;

  if (podeMoverPara(proxCol, proxLin)) {
    pacguel.col = proxCol;
    pacguel.lin = proxLin;
    verificarColisoes();
  }
  desenharJogo();
}

function moverBorrachas() {
  const direcoesPossiveis = [
    { dCol: 0, dLin: -1 },
    { dCol: 0, dLin: 1 },
    { dCol: -1, dLin: 0 },
    { dCol: 1, dLin: 0 }
  ];

  borrachas.forEach((borracha) => {
    const proxCol = borracha.col + borracha.dCol;
    const proxLin = borracha.lin + borracha.dLin;

    // Chance de mudar direção em cruzamentos ou ao bater na parede
    const livres = direcoesPossiveis.filter((d) =>
      podeMoverPara(borracha.col + d.dCol, borracha.lin + d.dLin)
    );

    if (!podeMoverPara(proxCol, proxLin) || (livres.length > 2 && Math.random() < 0.35)) {
      // Evita voltar imediatamente se houver outro caminho
      const semVoltar = livres.filter(
        (d) => !(d.dCol === -borracha.dCol && d.dLin === -borracha.dLin)
      );
      const escolha = (semVoltar.length > 0 ? semVoltar : livres)[
        Math.floor(Math.random() * (semVoltar.length > 0 ? semVoltar.length : livres.length))
      ];
      if (escolha) {
        borracha.dCol = escolha.dCol;
        borracha.dLin = escolha.dLin;
      }
    }

    if (podeMoverPara(borracha.col + borracha.dCol, borracha.lin + borracha.dLin)) {
      borracha.col += borracha.dCol;
      borracha.lin += borracha.dLin;
    }
  });
}

function verificarColisoes() {
  if (!estadoJogo.ativo || estadoJogo.pausadoFeedback) return;

  const rodadaAtual = RODADAS[estadoJogo.rodadaIndice];

  // 1. Verifica se comeu algum número
  for (const opcao of opcoesNoMapa) {
    if (!opcao.comida && opcao.col === pacguel.col && opcao.lin === pacguel.lin) {
      opcao.comida = true;

      if (opcao.certa) {
        // Acertou a conta!
        estadoJogo.pontos += 100;
        atualizarPainelSuperior();
        elFeedback.textContent = `Muito bem! ${rodadaAtual.explicacao}`;
        elFeedback.className = "feedback acerto";
        estadoJogo.pausadoFeedback = true;

        setTimeout(() => {
          estadoJogo.pausadoFeedback = false;
          avancarOuVencer();
        }, 1800);
        return;
      } else {
        // Comeu o número errado
        estadoJogo.vidas--;
        atualizarPainelSuperior();
        elFeedback.textContent = `Ops! ${opcao.valor} não é o resultado. ${rodadaAtual.explicacao}`;
        elFeedback.className = "feedback erro";

        if (estadoJogo.vidas <= 0) {
          encerrarJogo(false);
          return;
        }
      }
    }
  }

  // 2. Verifica se encostou em uma borracha patrulheira
  if (Date.now() > estadoJogo.invulneravelAte) {
    for (const borracha of borrachas) {
      if (borracha.col === pacguel.col && borracha.lin === pacguel.lin) {
        estadoJogo.vidas--;
        estadoJogo.invulneravelAte = Date.now() + 2000;
        atualizarPainelSuperior();
        elFeedback.textContent = "A borracha te apagou! Você perdeu 1 vida.";
        elFeedback.className = "feedback erro";

        // Volta o Pacguel para o centro
        pacguel.col = 5;
        pacguel.lin = 4;

        if (estadoJogo.vidas <= 0) {
          encerrarJogo(false);
          return;
        }
      }
    }
  }
}

function avancarOuVencer() {
  if (estadoJogo.rodadaIndice + 1 < RODADAS.length) {
    estadoJogo.rodadaIndice++;
    prepararRodada(estadoJogo.rodadaIndice);
  } else {
    encerrarJogo(true);
  }
}

function encerrarJogo(venceu) {
  estadoJogo.ativo = false;
  const tempoTotalMs = Date.now() - estadoJogo.tempoInicio;
  const maxScore = RODADAS.length * 100;

  // Envia resultado para o portal conforme contrato
  window.parent.postMessage(
    {
      type: "vrgame:finish",
      score: estadoJogo.pontos,
      maxScore: maxScore,
      timeMs: tempoTotalMs,
      detail: { jogo: "pacguel" }
    },
    "*"
  );

  elOverlayTitulo.textContent = venceu ? "Parabéns, você venceu!" : "Fim de Jogo!";
  elOverlayTexto.textContent = venceu
    ? `Você resolveu todas as 8 contas e fez ${estadoJogo.pontos} pontos!`
    : `Suas vidas acabaram na rodada ${estadoJogo.rodadaIndice + 1}. Pontuação: ${estadoJogo.pontos}.`;
  btnIniciar.textContent = "Jogar Novamente";
  elOverlay.classList.remove("oculto");
  notificarAlturaPortal();
}

// --- DESENHO NO CANVAS ---
function desenharJogo() {
  const temaEscuro = document.documentElement.getAttribute("data-theme") === "dark";

  // Fundo do labirinto (folha pautada no claro, lousa escura no escuro)
  ctx.fillStyle = temaEscuro ? "#0f291e" : "#fffdf7";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Linhas sutis de caderno no fundo
  ctx.strokeStyle = temaEscuro ? "rgba(255,255,255,0.06)" : "rgba(37,99,235,0.12)";
  ctx.lineWidth = 1;
  for (let y = 0; y < canvas.height; y += 20) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Paredes do labirinto (réguas de madeira/azul escolar)
  for (let l = 0; l < LINHAS; l++) {
    for (let c = 0; c < COLUNAS; c++) {
      if (MAPA_BASE[l][c] === 1) {
        const x = c * TAMANHO_BLOCO;
        const y = l * TAMANHO_BLOCO;
        ctx.fillStyle = temaEscuro ? "#334155" : "#3b82f6";
        ctx.fillRect(x + 2, y + 2, TAMANHO_BLOCO - 4, TAMANHO_BLOCO - 4);

        ctx.strokeStyle = temaEscuro ? "#475569" : "#1d4ed8";
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 2, y + 2, TAMANHO_BLOCO - 4, TAMANHO_BLOCO - 4);
      }
    }
  }

  // Números (pastilhas de resposta)
  opcoesNoMapa.forEach((opcao) => {
    if (opcao.comida) return;
    const cx = opcao.col * TAMANHO_BLOCO + TAMANHO_BLOCO / 2;
    const cy = opcao.lin * TAMANHO_BLOCO + TAMANHO_BLOCO / 2;

    // Círculo adesivo
    ctx.beginPath();
    ctx.arc(cx, cy, 15, 0, Math.PI * 2);
    ctx.fillStyle = temaEscuro ? "#fef08a" : "#fde047";
    ctx.fill();
    ctx.strokeStyle = "#ca8a04";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Valor numérico
    ctx.fillStyle = "#1e293b";
    ctx.font = "bold 14px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(opcao.valor), cx, cy);
  });

  // Borrachas patrulheiras (inimigos escolares)
  borrachas.forEach((borracha) => {
    const x = borracha.col * TAMANHO_BLOCO + 6;
    const y = borracha.lin * TAMANHO_BLOCO + 8;
    const largura = TAMANHO_BLOCO - 12;
    const altura = TAMANHO_BLOCO - 16;

    // Parte branca da borracha
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(x, y, largura, altura);
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, largura, altura);

    // Cinta azul da borracha
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(x + largura * 0.35, y, largura * 0.65, altura);

    // Olhinhos bravos
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(x + 4, y + 6, 3, 3);
    ctx.fillRect(x + 10, y + 6, 3, 3);
  });

  // Personagem Pacguel
  const px = pacguel.col * TAMANHO_BLOCO + TAMANHO_BLOCO / 2;
  const py = pacguel.lin * TAMANHO_BLOCO + TAMANHO_BLOCO / 2;
  const piscandoInvulneravel =
    Date.now() < estadoJogo.invulneravelAte && Math.floor(Date.now() / 150) % 2 === 0;

  if (!piscandoInvulneravel) {
    let anguloBase = 0;
    if (pacguel.direcao === "DOWN") anguloBase = Math.PI / 2;
    if (pacguel.direcao === "LEFT") anguloBase = Math.PI;
    if (pacguel.direcao === "UP") anguloBase = -Math.PI / 2;

    const abertura = pacguel.bocaAberta && !prefereMenosAnimacao ? 0.25 * Math.PI : 0.04 * Math.PI;

    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.arc(px, py, 15, anguloBase + abertura, anguloBase + Math.PI * 2 - abertura);
    ctx.closePath();
    ctx.fillStyle = "#f59e0b";
    ctx.fill();
    ctx.strokeStyle = "#b45309";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Olho do Pacguel
    ctx.beginPath();
    ctx.arc(px + (pacguel.direcao === "LEFT" ? -4 : 4), py - 7, 2.3, 0, Math.PI * 2);
    ctx.fillStyle = "#1e293b";
    ctx.fill();
  }
}

// --- LOOP PRINCIPAL ---
function loopPrincipal(timestamp) {
  if (!estadoJogo.ativo) return;

  // Velocidade das borrachas aumenta levemente nas últimas rodadas
  const intervaloBorracha = Math.max(480, 750 - estadoJogo.rodadaIndice * 30);

  if (!estadoJogo.pausadoFeedback && timestamp - ultimoPassoBorracha > intervaloBorracha) {
    moverBorrachas();
    verificarColisoes();
    ultimoPassoBorracha = timestamp;
  }

  if (timestamp - ultimoPiscaBoca > 220) {
    pacguel.bocaAberta = !pacguel.bocaAberta;
    ultimoPiscaBoca = timestamp;
  }

  desenharJogo();
  idAnimacao = requestAnimationFrame(loopPrincipal);
}

// --- CONTROLES DE TECLADO E TOQUE ---
window.addEventListener("keydown", (evento) => {
  const mapaTeclas = {
    ArrowUp: "UP",
    KeyW: "UP",
    ArrowDown: "DOWN",
    KeyS: "DOWN",
    ArrowLeft: "LEFT",
    KeyA: "LEFT",
    ArrowRight: "RIGHT",
    KeyD: "RIGHT"
  };

  if (mapaTeclas[evento.code]) {
    evento.preventDefault();
    moverPacguel(mapaTeclas[evento.code]);
  }
});

botoesDirecao.forEach((botao) => {
  botao.addEventListener("click", () => {
    const dir = botao.getAttribute("data-dir");
    moverPacguel(dir);
  });
});

btnIniciar.addEventListener("click", iniciarNovoJogo);

// Desenho inicial antes de clicar em começar
desenharJogo();