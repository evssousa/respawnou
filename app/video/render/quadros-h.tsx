// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Quadros do vídeo horizontal (satori → PNG 1920×1080, docs/video-horizontal.md "Direção visual"): vinheta, cartão do número,
// contador + marca, prévia, painel do dividido, tela final, cartões novos (status, citação) e miniaturas 1280×720.
// Cantos retos, cores e fontes da marca. Margens seguras: 64 px nas laterais, 40 px no topo.
import { COR, SOCIAL } from "~/social/config";
import { cortar } from "~/social/core/texto";
import { ajustarTitulo } from "./miniatura-linhas";
import { ANTON, MONO, caixa } from "~/social/render/ui";
import { FONTES } from "~/social/config";

const W = 1920;
const H = 1080;
const INTER = FONTES.corpo;

const Marca = ({ tam, cor = COR.texto }: { tam: number; cor?: string }) => (
  <div style={{ display: "flex", fontFamily: ANTON, fontSize: tam, color: cor, lineHeight: 1 }}>
    <span>{caixa(SOCIAL.marca)}</span>
    <span style={{ color: COR.destaque }}>.</span>
  </div>
);

/** Fundo da vinheta e da tela final: quase preto com a grade fina. */
export function FundoGrade({ grade }: { grade: string }) {
  return (
    <div style={{ display: "flex", position: "relative", width: W, height: H, backgroundColor: COR.fundo }}>
      <img src={grade} width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }} />
    </div>
  );
}

/** Texto da vinheta (transparente; entra por cima do fundo com fade e subida). */
export function VinhetaTexto({ titulo, linha }: { titulo: string; linha: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: W, height: H, paddingBottom: 120 }}>
      <Marca tam={180} />
      <div style={{ display: "flex", marginTop: 26, fontFamily: MONO, fontWeight: 700, fontSize: 40, letterSpacing: 6, color: COR.destaque }}>{caixa(titulo)}</div>
      <div style={{ display: "flex", marginTop: 18, fontFamily: INTER, fontWeight: 600, fontSize: 32, color: COR.corpo }}>{caixa(linha)}</div>
    </div>
  );
}

/** Cartão do número: gradiente da esquerda, chip de status, número gigante e o título curto (até 2 linhas). */
export function CartaoNumero({ posicao, titulo, status }: { posicao: number; titulo: string; status?: "confirmado" | "rumor" | null }) {
  const tamTitulo = titulo.length > 22 ? 84 : 96;
  return (
    <div style={{ display: "flex", position: "relative", width: W, height: H }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1240, height: H, backgroundImage: "linear-gradient(to right, rgba(6,8,7,0.92), rgba(6,8,7,0.75) 55%, rgba(6,8,7,0))" }} />
      {status && (
        <div style={{ position: "absolute", left: 104, top: 150, display: "flex", padding: "8px 14px", backgroundColor: status === "rumor" ? COR.alerta : COR.destaque, color: COR.sobreDestaque, fontFamily: MONO, fontWeight: 700, fontSize: 24, letterSpacing: 2 }}>
          {status === "rumor" ? "RUMOR" : "CONFIRMADO"}
        </div>
      )}
      <div style={{ position: "absolute", left: 96, top: 170, display: "flex", fontFamily: ANTON, fontSize: 440, lineHeight: 1, color: COR.destaque, textShadow: `0 8px 0 ${COR.fundo}` }}>{`#${posicao}`}</div>
      <div style={{ position: "absolute", left: 104, top: 660, width: 1100, display: "flex", fontFamily: ANTON, fontSize: tamTitulo, lineHeight: 1.02, color: COR.texto, textShadow: `0 6px 0 ${COR.fundo}` }}>{caixa(cortar(titulo, 40))}</div>
    </div>
  );
}

/** Contador "#3 DE 7" no alto à esquerda e a marca d'água no alto à direita (aparecem juntos depois do número). */
export function Hud({ posicao, total, mostrarContador = true, icone }: { posicao: number; total: number; mostrarContador?: boolean; icone?: string }) {
  return (
    <div style={{ display: "flex", position: "relative", width: W, height: H }}>
      {mostrarContador && (
        <div style={{ position: "absolute", left: 64, top: 40, height: 76, display: "flex", alignItems: "center", padding: "0 24px", backgroundColor: "rgba(12,17,12,0.88)", borderLeft: `8px solid ${COR.destaque}` }}>
          <span style={{ fontFamily: ANTON, fontSize: 52, color: COR.destaque, lineHeight: 1 }}>{`#${posicao}`}</span>
          <span style={{ marginLeft: 14, fontFamily: MONO, fontWeight: 700, fontSize: 24, color: COR.apagado }}>{`DE ${total}`}</span>
        </div>
      )}
      <div style={{ position: "absolute", right: 64, top: 32, height: 64, display: "flex", alignItems: "center", padding: icone ? "0 18px 0 10px" : "0 18px", backgroundColor: "rgba(6,8,7,0.82)", borderLeft: `6px solid ${COR.destaque}` }}>
        {icone && <img src={icone} width={44} height={44} style={{ marginRight: 12 }} />}
        <Marca tam={38} />
      </div>
    </div>
  );
}

/** Texto da prévia ("AINDA VEM / O #1 DA SEMANA"), centralizado. */
export function PreviaTexto({ rotulo, titulo }: { rotulo: string; titulo: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: W, height: H, paddingBottom: 140 }}>
      <div style={{ display: "flex", fontFamily: MONO, fontWeight: 700, fontSize: 30, letterSpacing: 6, color: COR.destaque }}>{caixa(rotulo)}</div>
      <div style={{ display: "flex", marginTop: 8, fontFamily: ANTON, fontSize: 120, color: COR.texto, textShadow: `0 6px 0 ${COR.fundo}` }}>{caixa(titulo)}</div>
    </div>
  );
}

/** Palavra gigante (1–2 por bloco): entra no meio da tela por ~0,7 s quando a fala diz a palavra. */
export function PalavraGigante({ texto }: { texto: string }) {
  const t = caixa(cortar(texto, 14));
  const tam = t.length > 9 ? 200 : t.length > 6 ? 250 : 300;
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: W, height: H, paddingBottom: 80 }}>
      <div style={{ display: "flex", transform: "rotate(-4deg)", padding: "0 36px", backgroundColor: COR.destaque }}>
        <div style={{ display: "flex", fontFamily: ANTON, fontSize: tam, lineHeight: 1.08, color: COR.sobreDestaque }}>{t}</div>
      </div>
    </div>
  );
}

/** Painel direito do dividido (transparente à esquerda), com o cartão centralizado. */
export function PainelDividido({ cartao, largura, altura }: { cartao: string | null; largura: number; altura: number }) {
  return (
    <div style={{ display: "flex", position: "relative", width: W, height: H }}>
      <div style={{ position: "absolute", left: 1200, top: 0, width: 720, height: H, backgroundColor: COR.painel, display: "flex", alignItems: "center", justifyContent: "center" }}>
        {cartao && <img src={cartao} width={largura} height={altura} />}
      </div>
      <div style={{ position: "absolute", left: 1200, top: 0, width: 6, height: H, backgroundColor: COR.destaque }} />
    </div>
  );
}

/** Tela final (12 s): pergunta à esquerda, zonas do vídeo sugerido e do "inscrever-se" à direita. As zonas seguem onde o editor de tela final do YouTube
 *  de fato aceita os elementos (print do dono, 2026-12-10): vídeo 616×346 em (1086, 251) e círculo do "inscrever-se" de 290 px em (906, 627), sem sobreposição. */
export function TelaFinal({ grade, pergunta, dominio, transparente }: { grade: string; pergunta: string; dominio: string; /** Estilo TV: fundo translúcido sobre o trailer, em vez do fundo opaco. */ transparente?: boolean }) {
  const tam = pergunta.length > 60 ? 68 : 84;
  return (
    <div style={{ display: "flex", position: "relative", width: W, height: H, backgroundColor: transparente ? "rgba(6,8,7,0.84)" : COR.fundo }}>
      <img src={grade} width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }} />
      <div style={{ position: "absolute", left: 120, top: 220, width: 820, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontFamily: MONO, fontWeight: 700, fontSize: 32, letterSpacing: 4, color: COR.destaque }}>E VOCÊ?</div>
        <div style={{ display: "flex", marginTop: 18, fontFamily: ANTON, fontSize: tam, lineHeight: 1.04, color: COR.texto }}>{caixa(cortar(pergunta, 90))}</div>
        <div style={{ display: "flex", marginTop: 26, fontFamily: INTER, fontWeight: 600, fontSize: 32, color: COR.corpo }}>Comenta aqui embaixo</div>
      </div>
      <div style={{ position: "absolute", left: 120, top: 960, display: "flex", fontFamily: MONO, fontWeight: 700, fontSize: 28, color: COR.apagado }}>{dominio}</div>
      <div style={{ position: "absolute", left: 1086, top: 251, width: 616, height: 346, border: `2px solid ${COR.linhaSuave}`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: MONO, fontWeight: 700, fontSize: 24, color: COR.apagado }}>PRÓXIMO VÍDEO</div>
      <div style={{ position: "absolute", left: 906, top: 627, width: 290, height: 290, borderRadius: 145, border: `2px solid ${COR.linhaSuave}`, display: "flex" }} />
      <div style={{ position: "absolute", left: 1230, top: 760, display: "flex", fontFamily: MONO, fontWeight: 700, fontSize: 24, color: COR.apagado }}>INSCREVA-SE</div>
    </div>
  );
}


// ─── Estilo TV (docs/video-formato-tv.md): sting, faixa do nome e selos de data e plataforma ───────────────────────────

/** Sting de abertura (1 s): a marca grande no fundo de grade (a faixa verde cresce na passada da parte). */
export function Sting({ grade }: { grade: string }) {
  return (
    <div style={{ display: "flex", position: "relative", width: W, height: H, backgroundColor: COR.fundo, alignItems: "center", justifyContent: "center" }}>
      <img src={grade} width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }} />
      <Marca tam={200} />
    </div>
  );
}

/**
 * Faixa do nome do jogo (nos primeiros 4 s de cada bloco): ícone da marca num quadrado com borda verde, barra verde com o nome
 * em Anton caixa alta e, embaixo, o crédito do trailer. Cantos retos; nada abaixo de y 1000.
 */
export function FaixaNome({ nome, credito, icone }: { nome: string; credito?: string; icone?: string }) {
  const n = caixa(cortar(nome, 40));
  const tam = n.length > 28 ? 46 : 56;
  return (
    <div style={{ display: "flex", position: "relative", width: W, height: H }}>
      <div style={{ position: "absolute", left: 64, top: 872, width: 112, height: 112, display: "flex", alignItems: "center", justifyContent: "center", backgroundColor: COR.fundo, border: `4px solid ${COR.destaque}` }}>
        {icone ? <img src={icone} width={72} height={72} /> : <Marca tam={40} />}
      </div>
      <div style={{ position: "absolute", left: 176, top: 884, height: 88, maxWidth: 1100, display: "flex", alignItems: "center", padding: "0 32px 0 28px", backgroundColor: COR.destaque, color: COR.sobreDestaque }}>
        <div style={{ display: "flex", fontFamily: ANTON, fontSize: tam, lineHeight: 1, color: COR.sobreDestaque }}>{n}</div>
      </div>
      {credito && <div style={{ position: "absolute", left: 176, top: 974, display: "flex", fontFamily: MONO, fontWeight: 700, fontSize: 20, color: COR.texto, textShadow: `0 2px 0 ${COR.fundo}` }}>{caixa(cortar(credito, 60))}</div>}
    </div>
  );
}

/** Selos do lançamento (à direita, no alto abaixo da marca: o canto inferior direito é ocupado pela logo do YouTube): caixa com a data ("12 DEZ") e chips das plataformas, até 5 (o resto vira "+N"). */
export function SelosLancamento({ data, plataformas }: { data?: string | null; plataformas: string[] }) {
  const max = 5;
  const chips = plataformas.length > max ? [...plataformas.slice(0, max - 1), `+${plataformas.length - (max - 1)}`] : plataformas;
  return (
    <div style={{ display: "flex", position: "relative", width: W, height: H }}>
      {data && (
        <div style={{ position: "absolute", right: 64, top: 96, height: 88, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 24px", backgroundColor: "rgba(6,8,7,0.88)", borderLeft: `8px solid ${COR.destaque}` }}>
          <div style={{ display: "flex", fontFamily: MONO, fontWeight: 700, fontSize: 18, letterSpacing: 3, color: COR.destaque }}>LANÇAMENTO</div>
          <div style={{ display: "flex", fontFamily: ANTON, fontSize: 52, lineHeight: 1, color: COR.texto }}>{caixa(data)}</div>
        </div>
      )}
      {chips.length > 0 && (
        <div style={{ position: "absolute", right: 64, top: 196, height: 56, display: "flex", flexDirection: "row" }}>
          {chips.map((c, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", marginLeft: i ? 8 : 0, padding: "0 18px", backgroundColor: COR.destaque, color: COR.sobreDestaque, fontFamily: MONO, fontWeight: 700, fontSize: 26 }}>{caixa(c)}</div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Cartões novos (mesmo visual dos cartões do vertical: painel escuro, barra verde, rótulo mono) ─────────────────────

const LARGURA = 932;
function BaseH({ altura, rotulo, children }: { altura: number; rotulo: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", width: LARGURA, height: altura + 80, padding: 40 }}>
      <div style={{ display: "flex", width: 852, height: altura, backgroundColor: "rgba(6,8,7,0.88)", borderTop: `2px solid ${COR.linhaSuave}`, borderRight: `2px solid ${COR.linhaSuave}`, borderBottom: `2px solid ${COR.linhaSuave}`, boxShadow: "0 20px 48px rgba(0,0,0,0.55)" }}>
        <div style={{ display: "flex", width: 10, height: altura, backgroundColor: COR.destaque }} />
        <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "30px 40px 34px 36px" }}>
          <div style={{ display: "flex", marginBottom: 16, fontFamily: MONO, fontWeight: 700, fontSize: 26, color: COR.destaque, letterSpacing: 2 }}>{rotulo}</div>
          {children}
        </div>
      </div>
    </div>
  );
}
export const ALTURA_STATUS = 260;
export const ALTURA_CITACAO = 360;

export function CartaoStatus({ valor, fonte }: { valor: "confirmado" | "rumor"; fonte: string }) {
  return (
    <BaseH altura={ALTURA_STATUS} rotulo="SITUAÇÃO">
      <div style={{ display: "flex" }}>
        <div style={{ display: "flex", padding: "10px 24px", backgroundColor: valor === "rumor" ? COR.alerta : COR.destaque, color: COR.sobreDestaque, fontFamily: ANTON, fontSize: 84, lineHeight: 1.05 }}>{valor === "rumor" ? "RUMOR" : "CONFIRMADO"}</div>
      </div>
      <div style={{ display: "flex", marginTop: 16, fontFamily: INTER, fontWeight: 600, fontSize: 30, color: COR.corpo }}>{`Fonte: ${cortar(fonte, 40)}`}</div>
    </BaseH>
  );
}

export function CartaoCitacao({ texto, fonte }: { texto: string; fonte: string }) {
  return (
    <BaseH altura={ALTURA_CITACAO} rotulo="O QUE DISSERAM">
      <div style={{ display: "flex" }}>
        <div style={{ display: "flex", fontFamily: ANTON, fontSize: 120, lineHeight: 0.8, color: COR.destaque, marginRight: 16 }}>“</div>
        <div style={{ display: "flex", flex: 1, fontFamily: INTER, fontWeight: 600, fontSize: 34, lineHeight: 1.3, color: COR.texto }}>{cortar(texto, 120)}</div>
      </div>
      <div style={{ display: "flex", marginTop: 14, fontFamily: MONO, fontWeight: 700, fontSize: 24, color: COR.apagado }}>{caixa(cortar(fonte, 44))}</div>
    </BaseH>
  );
}

// ─── Miniaturas 1280×720 ───────────────────────────────────────────────────────────────────────────────────────────

const MW = 1280;
const MH = 720;

/** Tipo do vídeo no alto à direita (RESUMO #3, TOP 7, LISTA). */
const Chip = ({ texto }: { texto: string }) => (
  <div style={{ position: "absolute", right: 56, top: 44, display: "flex", padding: "10px 20px", backgroundColor: COR.destaque, color: COR.sobreDestaque, fontFamily: MONO, fontWeight: 700, fontSize: 34 }}>{texto}</div>
);

/** Logo do site no alto à esquerda: ícone + nome, num selo escuro para ler sobre qualquer arte. */
const LogoSelo = ({ icone }: { icone?: string }) => (
  <div style={{ position: "absolute", left: 56, top: 40, display: "flex", alignItems: "center", padding: icone ? "10px 22px 10px 12px" : "10px 22px", backgroundColor: "rgba(6,8,7,0.82)", borderLeft: `8px solid ${COR.destaque}` }}>
    {icone && <img src={icone} width={60} height={60} style={{ marginRight: 14 }} />}
    <Marca tam={56} />
  </div>
);

/** A, "palavra forte": arte em tela cheia, logo, tipo do vídeo e o título em no máximo 2 linhas (uma palavra em verde). */
export function MiniaturaA({ arte, palavras, destaque, chip, icone, escala }: { arte: string; palavras: string[]; destaque: number; chip: string; icone?: string; escala?: number }) {
  const { linhas, tam } = ajustarTitulo(palavras, escala);
  return (
    <div style={{ display: "flex", position: "relative", width: MW, height: MH, backgroundColor: COR.fundo }}>
      <img src={arte} width={MW} height={MH} style={{ position: "absolute", left: 0, top: 0 }} />
      <div style={{ position: "absolute", left: 0, top: 0, width: MW * 0.92, height: MH, backgroundImage: "linear-gradient(to right, rgba(6,8,7,0.93), rgba(6,8,7,0.62) 58%, rgba(6,8,7,0))" }} />
      <div style={{ position: "absolute", left: 0, top: MH - 280, width: MW, height: 280, backgroundImage: "linear-gradient(to top, rgba(6,8,7,0.7), rgba(6,8,7,0))" }} />
      <LogoSelo icone={icone} />
      <Chip texto={chip} />
      <div style={{ position: "absolute", left: 64, top: 140, width: MW - 128, height: 550, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        {linhas.map((linha, k) => (
          <div key={k} style={{ display: "flex", flexDirection: "row", marginTop: k ? Math.round(tam * -0.04) : 0 }}>
            {linha.map((w, j) => (
              <div key={j} style={{ display: "flex", marginRight: j < linha.length - 1 ? Math.round(tam * 0.2) : 0, fontFamily: ANTON, fontSize: tam, lineHeight: 0.98, color: w.indice === destaque ? COR.destaque : COR.texto, textShadow: `0 7px 0 ${COR.fundo}` }}>{caixa(w.texto)}</div>
            ))}
          </div>
        ))}
      </div>
      <div style={{ position: "absolute", left: 0, top: MH - 16, width: MW, height: 16, backgroundColor: COR.destaque }} />
    </div>
  );
}

/** B, "número": arte escurecida, "#1" gigante à direita e 2 palavras (uma por linha) à esquerda, com a logo do site. */
export function MiniaturaB({ arte, palavras, chip, numero = "#1", icone, escala }: { arte: string; palavras: string[]; chip: string; numero?: string; icone?: string; escala?: number }) {
  const { linhas, tam } = ajustarTitulo(palavras.slice(0, 4), escala, { linhas: 3, larguraMax: 780, max: 200 });
  return (
    <div style={{ display: "flex", position: "relative", width: MW, height: MH, backgroundColor: COR.fundo }}>
      <img src={arte} width={MW} height={MH} style={{ position: "absolute", left: 0, top: 0 }} />
      <div style={{ position: "absolute", left: 0, top: 0, width: MW, height: MH, backgroundColor: "rgba(6,8,7,0.25)" }} />
      <div style={{ position: "absolute", left: 0, top: 0, width: MW * 0.66, height: MH, backgroundImage: "linear-gradient(to right, rgba(6,8,7,0.92), rgba(6,8,7,0.55) 60%, rgba(6,8,7,0))" }} />
      <div style={{ position: "absolute", left: 0, top: MH - 280, width: MW, height: 280, backgroundImage: "linear-gradient(to top, rgba(6,8,7,0.7), rgba(6,8,7,0))" }} />
      <LogoSelo icone={icone} />
      <Chip texto={chip} />
      <div style={{ position: "absolute", left: 64, top: 140, width: 830, height: 550, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        {linhas.map((linha, i) => (
          <div key={i} style={{ display: "flex", fontFamily: ANTON, fontSize: tam, lineHeight: 0.98, color: COR.texto, textShadow: `0 7px 0 ${COR.fundo}` }}>{caixa(linha.map((w) => w.texto).join(" "))}</div>
        ))}
      </div>
      <div style={{ position: "absolute", right: 56, top: 150, display: "flex", fontFamily: ANTON, fontSize: 360, lineHeight: 1, color: COR.destaque, textShadow: `0 8px 0 ${COR.fundo}` }}>{numero}</div>
      <div style={{ position: "absolute", left: 0, top: MH - 16, width: MW, height: 16, backgroundColor: COR.destaque }} />
    </div>
  );
}
