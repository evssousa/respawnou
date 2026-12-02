// Card "Publicidade em destaque" na lateral das matérias (extra pago "Lateral"). ESPECÍFICO DO SITE (visual).
import { Link } from "react-router";
import { Art, Hud } from "~/components/ui";
import type { PostView } from "~/lib/types";

export function PublicidadeLateral({ post }: { post: PostView }) {
  return (
    <aside aria-label="Publicidade" className="ch bg-ink-2">
      <Link to={post.url} className="group flex flex-col hover:bg-ink-3">
        <Art variant={post.art} image={post.image} className="relative aspect-video w-full">
          <Hud left="> PUBLICIDADE EM DESTAQUE" />
        </Art>
        <span className="flex flex-col gap-2 p-4">
          <span className="font-mono text-[11px] font-bold text-muted">PUBLICIDADE · {(post.sponsor?.name ?? "").toUpperCase()}</span>
          <span className="line-clamp-3 font-display text-2xl uppercase leading-none group-hover:text-acc">{post.title}</span>
          <span className="line-clamp-2 text-sm text-body">{post.excerpt}</span>
          <span className="font-mono text-xs font-semibold text-acc">LER MATÉRIA →</span>
        </span>
      </Link>
    </aside>
  );
}
