// Endereços das imagens privadas do pedido (servem no servidor e no navegador).

/** Imagem enquanto o pedido não é publicado (só o admin vê). */
export const urlAdmin = (id: number, nome: string) => `/admin/patrocinado/arquivo/${id}/${nome}`;
/** Miniatura para o cliente (só com o token certo). */
export const urlCliente = (token: string, nome: string) => `/pedido-patrocinado/${token}/imagem/${nome}`;
