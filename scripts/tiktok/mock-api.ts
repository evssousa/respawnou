// API do TikTok simulada (docs/tiktok.md, TT6), para testar o cliente e a fila sem conta real.
// Uso solto: npx tsx scripts/tiktok/mock-api.ts [cenario]  → porta 4790 (TIKTOK_API_BASE=http://127.0.0.1:4790).
// Nos testes: import { iniciarMock } e troque o cenário com mock.cenario = "...".
// Cenários: ok | limite | publica-e-erra | spam | token | rascunhos-cheios | upload-instavel
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { pathToFileURL } from "node:url";

export type Cenario = "ok" | "limite" | "publica-e-erra" | "spam" | "token" | "rascunhos-cheios" | "upload-instavel";

interface Envio {
  id: string;
  modo: "direto" | "rascunho";
  tamanho: number;
  recebidos: number;
  partes: string[];
  consultas: number;
  /** Já publicado de cara (cenário publica-e-erra). */
  pronto: boolean;
  postInfo?: Record<string, unknown>;
}

export interface Mock {
  server: Server;
  base: string;
  cenario: Cenario;
  envios: Map<string, Envio>;
  inits: number;
  /** Token válido agora (no cenário "token" o inicial é recusado até renovar). */
  tokenValido: string;
  falhasUpload: number;
  fechar: () => Promise<void>;
}

const ler = (req: IncomingMessage) =>
  new Promise<Buffer>((ok, erro) => {
    const partes: Buffer[] = [];
    req.on("data", (c: Buffer) => partes.push(c));
    req.on("end", () => ok(Buffer.concat(partes)));
    req.on("error", erro);
  });

const json = (res: ServerResponse, http: number, corpo: unknown) => {
  res.writeHead(http, { "Content-Type": "application/json" });
  res.end(JSON.stringify(corpo));
};
const okApi = (res: ServerResponse, data: unknown) => json(res, 200, { data, error: { code: "ok", message: "", log_id: "mock" } });
const erroApi = (res: ServerResponse, http: number, code: string) => json(res, http, { data: {}, error: { code, message: `mock: ${code}`, log_id: "mock-err" } });

export function iniciarMock(porta = 4790, cenario: Cenario = "ok"): Promise<Mock> {
  const m = { cenario, envios: new Map<string, Envio>(), inits: 0, tokenValido: "tok-1", falhasUpload: 0 } as Mock;
  let seq = 0;

  m.server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://x");
    const corpo = await ler(req);
    const caminho = url.pathname;
    try {
      // Tela de login do TikTok (TIKTOK_AUTH_URL = {base}/auth): aprova na hora e volta ao redirect_uri com code e state.
      // ?negar=1 simula o "Cancelar" (error=access_denied).
      if (caminho === "/auth") {
        const volta = new URL(url.searchParams.get("redirect_uri") ?? "");
        if (url.searchParams.get("negar")) volta.searchParams.set("error", "access_denied");
        else volta.searchParams.set("code", "codigo-bom");
        volta.searchParams.set("state", url.searchParams.get("state") ?? "");
        res.writeHead(302, { Location: volta.toString() });
        return res.end();
      }

      // OAuth
      if (caminho === "/v2/oauth/token/") {
        const f = new URLSearchParams(corpo.toString());
        if (!f.get("client_key") || !f.get("client_secret")) return json(res, 400, { error: "invalid_client", error_description: "sem credenciais" });
        if (f.get("grant_type") === "authorization_code") {
          if (f.get("code") !== "codigo-bom") return json(res, 400, { error: "invalid_grant", error_description: "code inválido", log_id: "mock" });
          m.tokenValido = m.cenario === "token" ? "tok-velho-recusado" : "tok-1";
          return json(res, 200, { access_token: "tok-1", expires_in: 86400, refresh_token: "ref-1", refresh_expires_in: 31536000, open_id: "open-123", scope: "user.info.basic,video.upload,video.publish", token_type: "Bearer" });
        }
        if (f.get("grant_type") === "refresh_token") {
          if (!f.get("refresh_token")?.startsWith("ref-")) return json(res, 400, { error: "invalid_grant", error_description: "refresh inválido" });
          m.tokenValido = "tok-2";
          return json(res, 200, { access_token: "tok-2", expires_in: 86400, refresh_token: "ref-2", refresh_expires_in: 31536000, open_id: "open-123", scope: "user.info.basic,video.upload,video.publish" });
        }
        return json(res, 400, { error: "unsupported_grant_type" });
      }
      if (caminho === "/v2/oauth/revoke/") return json(res, 200, {});

      // Upload (sem token: o upload_url já é a autorização)
      const up = caminho.match(/^\/upload\/(.+)$/);
      if (up && req.method === "PUT") {
        const e = m.envios.get(up[1]);
        if (!e) return json(res, 404, {});
        if (m.cenario === "upload-instavel" && m.falhasUpload < 1) {
          m.falhasUpload++;
          return json(res, 503, {});
        }
        const range = String(req.headers["content-range"] ?? "").match(/^bytes (\d+)-(\d+)\/(\d+)$/);
        if (!range || Number(range[3]) !== e.tamanho || Number(range[2]) - Number(range[1]) + 1 !== corpo.length) return json(res, 400, { erro: "content-range" });
        if (Number(range[1]) !== e.recebidos) return json(res, 416, { erro: "fora de ordem" });
        e.recebidos += corpo.length;
        e.partes.push(`${range[1]}-${range[2]}`);
        res.writeHead(e.recebidos === e.tamanho ? 201 : 206);
        return res.end();
      }

      // Daqui para baixo: Bearer obrigatório
      const token = String(req.headers.authorization ?? "").replace(/^Bearer /, "");
      if (token !== m.tokenValido) return erroApi(res, 401, "access_token_invalid");

      if (caminho === "/v2/user/info/") return okApi(res, { user: { open_id: "open-123", display_name: "Respawnou", avatar_url: "https://exemplo/avatar.jpg", username: "respawnou" } });
      if (caminho === "/v2/post/publish/creator_info/query/")
        return okApi(res, {
          creator_avatar_url: "https://exemplo/avatar.jpg",
          creator_username: "respawnou",
          creator_nickname: "Respawnou",
          privacy_level_options: ["SELF_ONLY"],
          comment_disabled: false,
          duet_disabled: true,
          stitch_disabled: false,
          max_video_post_duration_sec: 600,
        });

      if (caminho === "/v2/post/publish/video/init/" || caminho === "/v2/post/publish/inbox/video/init/") {
        const direto = caminho === "/v2/post/publish/video/init/";
        const p = JSON.parse(corpo.toString() || "{}") as { source_info?: { source?: string; video_size?: number; chunk_size?: number; total_chunk_count?: number }; post_info?: Record<string, unknown> };
        m.inits++;
        if (m.cenario === "limite") return erroApi(res, 429, "rate_limit_exceeded");
        if (m.cenario === "spam" && direto) return erroApi(res, 403, "spam_risk_too_many_posts");
        if (m.cenario === "rascunhos-cheios" && !direto) return erroApi(res, 403, "spam_risk_too_many_pending_share");
        const s = p.source_info ?? {};
        if (s.source !== "FILE_UPLOAD" || !s.video_size || !s.chunk_size || !s.total_chunk_count) return erroApi(res, 400, "invalid_params");
        if (direto && (!p.post_info?.privacy_level || typeof p.post_info.title !== "string")) return erroApi(res, 400, "invalid_params");
        const id = `v_pub_mock_${++seq}`;
        const e: Envio = { id, modo: direto ? "direto" : "rascunho", tamanho: s.video_size, recebidos: 0, partes: [], consultas: 0, pronto: false, postInfo: p.post_info };
        m.envios.set(id, e);
        return okApi(res, { publish_id: id, upload_url: `${m.base}/upload/${id}` });
      }

      if (caminho === "/v2/post/publish/status/fetch/") {
        const { publish_id } = JSON.parse(corpo.toString() || "{}") as { publish_id?: string };
        const e = publish_id ? m.envios.get(publish_id) : undefined;
        if (!e) return erroApi(res, 400, "invalid_params");
        if (e.recebidos < e.tamanho) return okApi(res, { status: "PROCESSING_UPLOAD", uploaded_bytes: e.recebidos });
        // Publica-e-erra (o caso de 26/11 na Meta): o vídeo sai, mas a 1ª consulta depois do upload dá erro 500.
        if (m.cenario === "publica-e-erra" && !e.pronto) {
          e.pronto = true;
          return erroApi(res, 500, "internal_error");
        }
        e.consultas++; // conta só depois do arquivo completo: a 1ª ainda está processando, a 2ª dá o final
        if (!e.pronto && e.consultas === 1) return okApi(res, { status: "PROCESSING_UPLOAD", uploaded_bytes: e.recebidos });
        if (e.modo === "rascunho") return okApi(res, { status: "SEND_TO_USER_INBOX" });
        const publico = (e.postInfo?.privacy_level ?? "SELF_ONLY") !== "SELF_ONLY";
        return okApi(res, { status: "PUBLISH_COMPLETE", publicaly_available_post_id: publico ? [`7${String(seq).padStart(18, "0")}`] : [] });
      }

      return json(res, 404, { erro: `rota não simulada: ${caminho}` });
    } catch (err) {
      return json(res, 500, { erro: String(err) });
    }
  });

  m.fechar = () => new Promise((ok) => m.server.close(() => ok()));
  return new Promise((ok) =>
    m.server.listen(porta, "127.0.0.1", () => {
      const end = m.server.address();
      m.base = `http://127.0.0.1:${typeof end === "object" && end ? end.port : porta}`;
      ok(m);
    }),
  );
}

// Rodando solto: sobe na 4790 com o cenário do argumento (ou MOCK_CENARIO).
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const c = (process.argv[2] ?? process.env.MOCK_CENARIO ?? "ok") as Cenario;
  iniciarMock(4790, c).then((m) => console.log(`[mock-tiktok] ${m.base} cenário=${c}`));
}
