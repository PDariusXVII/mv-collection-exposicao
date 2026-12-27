import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Calendar, ChevronLeft, ChevronRight, Download, ExternalLink, FileArchive, ImageOff, Play, Tag, TriangleAlert, X } from 'lucide-react';
import { MAX_IMAGES, MAX_VIDEOS } from '../config/site';
import { formatBytes, formatDate } from '../lib/format';
import { getYouTubeEmbedUrl, videoKind } from '../lib/media';
import type { LoadStatus, Project } from '../types';
import { ProjectCover } from './ProjectCover';
import { DocumentReader } from './DocumentReader';
import { MarkdownRenderer } from './MarkdownRenderer';

interface ProjectViewerProps {
  project?: Project;
  listStatus: LoadStatus;
  /** documentação aberta por cima do projeto */
  docOpen: boolean;
  onOpenDoc: () => void;
  onCloseDoc: () => void;
  onClose: () => void;
}

type Media =
  | { kind: 'image'; url: string }
  | { kind: 'video'; url: string; poster?: string; mode: 'youtube' | 'direct' | 'unknown' };

function MediaStage({ item, projectTitle, index }: { item: Media; projectTitle: string; index: number }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const youtubeUrl = item.kind === 'video' && item.mode === 'youtube' ? getYouTubeEmbedUrl(item.url) : undefined;

  useEffect(() => {
    setLoading(true);
    setError(false);
  }, [item.url]);

  if (error || (item.kind === 'video' && item.mode === 'unknown')) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-6 text-center bg-neutral-950" role="alert">
        {item.kind === 'image' ? <ImageOff className="w-7 h-7 text-neutral-500" /> : <TriangleAlert className="w-7 h-7 text-neutral-500" />}
        <p className="text-xs text-neutral-400">{item.kind === 'image' ? 'Esta imagem não pôde ser carregada.' : 'Este vídeo não pôde ser reproduzido dentro do catálogo.'}</p>
        {item.kind === 'video' && (
          <a href={item.url} target="_blank" rel="noopener noreferrer" className="text-[10px] uppercase tracking-[0.16em] text-white underline underline-offset-4">Abrir vídeo em nova aba</a>
        )}
      </div>
    );
  }

  return (
    <div className="relative w-full h-full">
      {loading && <div className="absolute inset-0 z-[1] bg-neutral-900 animate-pulse" aria-label="Carregando mídia" />}
      {item.kind === 'image' ? (
        <img
          key={item.url}
          src={item.url}
          alt={`${projectTitle} — imagem ${index + 1}`}
          referrerPolicy="no-referrer"
          onLoad={() => setLoading(false)}
          onError={() => { setLoading(false); setError(true); }}
          className="w-full h-full object-contain"
        />
      ) : item.mode === 'youtube' && youtubeUrl ? (
        <iframe
          key={youtubeUrl}
          src={youtubeUrl}
          title={`${projectTitle} — vídeo ${index + 1}`}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          onLoad={() => setLoading(false)}
          className="w-full h-full border-0 bg-black"
        />
      ) : (
        <video
          key={item.url}
          src={item.url}
          poster={item.poster}
          controls
          playsInline
          preload="metadata"
          onLoadedData={() => setLoading(false)}
          onCanPlay={() => setLoading(false)}
          onError={() => { setLoading(false); setError(true); }}
          className="w-full h-full object-contain bg-black"
        />
      )}
    </div>
  );
}

export function ProjectViewer({ project, listStatus, docOpen, onOpenDoc, onCloseDoc, onClose }: ProjectViewerProps) {
  // capturado antes de o fundo virar inert, para devolver o foco ao fechar
  const [previouslyFocused] = useState(() => document.activeElement as HTMLElement | null);
  const [activeImage, setActiveImage] = useState(0);
  const closeRef = useRef<HTMLButtonElement>(null);

  // Trava o scroll do fundo e devolve o foco ao fechar.
  useEffect(() => {
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      // espera o fundo deixar de ser inert
      requestAnimationFrame(() => previouslyFocused?.focus());
    };
  }, [previouslyFocused]);

  // Esc fecha o projeto; com a documentação aberta, quem responde ao Esc é o leitor.
  useEffect(() => {
    if (docOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, docOpen]);

  // Até 5 imagens + 2 vídeos. Sem imagens, a capa vira a única imagem.
  const media = useMemo<Media[]>(() => {
    if (!project) return [];
    const imgs = project.images.length ? project.images : project.coverUrl ? [project.coverUrl] : [];
    return [
      ...imgs.slice(0, MAX_IMAGES).map((url): Media => ({ kind: 'image', url })),
      ...project.videos.slice(0, MAX_VIDEOS).map((v): Media => ({ kind: 'video', url: v.url, poster: v.poster, mode: videoKind(v) })),
    ];
  }, [project]);
  const current = media[Math.min(activeImage, media.length - 1)];

  const go = (step: number) => setActiveImage((i) => (i + step + media.length) % media.length);

  // setas do teclado passam as imagens
  useEffect(() => {
    if (docOpen || media.length < 2) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'VIDEO') return;
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (step) setActiveImage((i) => (i + step + media.length) % media.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [docOpen, media.length]);

  const stillLoading = !project && listStatus === 'loading';
  const notFound = !project && !stillLoading;

  const date = formatDate(project?.updatedAt);
  const size = formatBytes(project?.zipSize);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-0 sm:p-6 bg-black/85 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={project?.title ?? 'Projeto'}
        className="bg-[#0f0f0f] text-white border border-neutral-800 w-full max-w-7xl max-h-dvh overscroll-contain sm:max-h-[94vh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Barra superior */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 px-5 py-3 bg-neutral-950 border-b border-neutral-800">
          <h2 className="font-oswald text-sm sm:text-base font-bold tracking-[0.16em] uppercase truncate">
            {project?.title ?? (notFound ? 'Projeto não encontrado' : 'Carregando…')}
          </h2>
          <button
            ref={closeRef}
            onClick={onClose}
            className="text-neutral-400 hover:text-white p-1 hover:bg-neutral-800 transition-colors cursor-pointer"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {stillLoading && <p className="p-10 text-center text-sm text-neutral-400">Carregando projeto…</p>}

        {notFound && (
          <div className="p-10 text-center space-y-4">
            <p className="text-sm text-neutral-400">Não encontramos esse projeto. Ele pode ter sido removido.</p>
            <button
              onClick={onClose}
              className="bg-white text-black hover:bg-neutral-200 font-bold uppercase text-[11px] tracking-widest px-4 py-2 cursor-pointer"
            >
              Voltar aos projetos
            </button>
          </div>
        )}

        {project && (
          <div className="grid grid-cols-1 lg:grid-cols-10">
            {/* Galeria: até 5 imagens e 2 vídeos */}
            <div className="bg-black lg:col-span-7">
              <div className="relative flex h-[360px] items-center justify-center overflow-hidden bg-neutral-950 sm:h-[520px] lg:h-[min(68vh,760px)]">
                {current ? (
                  <MediaStage key={current.url} item={current} projectTitle={project.title} index={activeImage} />
                ) : (
                  <ProjectCover title={project.title} />
                )}
                {media.length > 1 && (
                  <>
                    <button type="button" onClick={() => go(-1)} aria-label="Mídia anterior" className="absolute left-2 top-1/2 z-[2] -translate-y-1/2 cursor-pointer bg-black/70 p-2 text-white hover:bg-black">
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button type="button" onClick={() => go(1)} aria-label="Próxima mídia" className="absolute right-2 top-1/2 z-[2] -translate-y-1/2 cursor-pointer bg-black/70 p-2 text-white hover:bg-black">
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </>
                )}
              </div>

              {media.length > 1 && (
                <div className="flex gap-2 p-3 overflow-x-auto border-t border-neutral-900">
                  {media.map((item, i) => (
                    <button
                      key={item.url}
                      onClick={() => setActiveImage(i)}
                      aria-label={item.kind === 'video' ? `Ver vídeo ${i + 1 - media.filter((m) => m.kind === 'image').length}` : `Ver imagem ${i + 1}`}
                      aria-current={i === activeImage}
                      className={`relative shrink-0 w-20 aspect-[4/3] border overflow-hidden cursor-pointer transition-opacity bg-neutral-900 ${
                        i === activeImage ? 'border-white' : 'border-neutral-700 opacity-60 hover:opacity-100'
                      }`}
                    >
                      {item.kind === 'image' ? (
                        <img src={item.url} alt="" loading="lazy" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                      ) : (
                        <>
                          {item.poster && (
                            <img
                              src={item.poster}
                              alt=""
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              onError={(e) => { e.currentTarget.style.display = 'none'; }}
                              className="w-full h-full object-cover"
                            />
                          )}
                          <span className="absolute inset-0 flex items-center justify-center bg-black/40">
                            <Play className="w-5 h-5 text-white fill-white" />
                          </span>
                        </>
                      )}
                    </button>
                  ))}
                </div>
              )}

              {project.docUrl && (
                <section className="p-4 sm:p-5 border-t border-neutral-800 bg-neutral-950/80">
                  <p className="text-[9px] font-bold tracking-[0.3em] uppercase text-neutral-500 mb-2">Documentação</p>
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h3 className="font-oswald text-sm font-bold tracking-[0.12em] uppercase text-white">Manual / Documentação técnica</h3>
                      <p className="mt-1 text-[10px] tracking-[0.12em] uppercase text-neutral-500">Leia o PDF diretamente dentro do catálogo</p>
                    </div>
                    <button
                      onClick={onOpenDoc}
                      className="inline-flex items-center gap-2 bg-white text-black hover:bg-neutral-200 text-[11px] font-bold tracking-[0.2em] uppercase px-4 py-2.5 transition-colors cursor-pointer active:scale-95"
                    >
                      <BookOpen className="w-3.5 h-3.5" /> Abrir documentação
                    </button>
                  </div>
                </section>
              )}
            </div>

            {/* Informações */}
            <div className="space-y-6 p-5 sm:p-6 lg:col-span-3">
              {project.description && (
                <p className="text-sm text-neutral-300 leading-relaxed whitespace-pre-line">{project.description}</p>
              )}

              {project.tags.length > 0 && (
                <ul className="flex flex-wrap gap-1.5">
                  {project.tags.map((tag) => (
                    <li
                      key={tag}
                      className="inline-flex items-center gap-1 text-[9px] font-bold tracking-[0.16em] uppercase text-neutral-300 border border-neutral-700 px-2 py-0.5"
                    >
                      <Tag className="w-2.5 h-2.5" /> {tag}
                    </li>
                  ))}
                </ul>
              )}

              {(project.version || date || size) && (
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs border-y border-neutral-800 py-4">
                  {project.version && (
                    <div>
                      <dt className="text-[10px] tracking-[0.2em] uppercase text-neutral-500">Versão</dt>
                      <dd className="mt-0.5 text-neutral-200">{project.version}</dd>
                    </div>
                  )}
                  {date && (
                    <div>
                      <dt className="text-[10px] tracking-[0.2em] uppercase text-neutral-500">Atualizado</dt>
                      <dd className="mt-0.5 text-neutral-200 inline-flex items-center gap-1.5">
                        <Calendar className="w-3 h-3" /> {date}
                      </dd>
                    </div>
                  )}
                  {size && (
                    <div>
                      <dt className="text-[10px] tracking-[0.2em] uppercase text-neutral-500">Pacote .zip</dt>
                      <dd className="mt-0.5 text-neutral-200 inline-flex items-center gap-1.5">
                        <FileArchive className="w-3 h-3" /> {size}
                      </dd>
                    </div>
                  )}
                </dl>
              )}

              {(project.zipUrl || project.links.length > 0) && (
                <div className="flex flex-wrap gap-3">
                  {project.zipUrl && !project.links.some((l) => l.url === project.zipUrl) && (
                    <a
                      href={project.zipUrl}
                      download
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 bg-white text-black hover:bg-neutral-200 text-[11px] font-bold tracking-[0.2em] uppercase px-4 py-2.5 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" /> Baixar arquivo ZIP
                    </a>
                  )}
                  {project.links.map((link) => (
                    <a
                      key={link.url}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 border border-neutral-600 hover:border-white text-neutral-200 text-[11px] font-bold tracking-[0.2em] uppercase px-4 py-2.5 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> {link.label}
                    </a>
                  ))}
                </div>
              )}
            </div>

            {/* Conteúdo do projeto: arquivos e README (vêm do detalhe da API) */}
            {(project.files.length > 0 || project.readme) && (
              <div className="grid grid-cols-1 gap-8 border-t border-neutral-800 p-5 sm:p-6 md:grid-cols-2 lg:col-span-10">
                {project.files.length > 0 && (
                  <section>
                    <h3 className="font-oswald text-xs font-bold tracking-[0.2em] uppercase text-neutral-400 mb-3">
                      Arquivos ({project.files.length})
                    </h3>
                    <ul className="max-h-64 overflow-y-auto border border-neutral-800 divide-y divide-neutral-900 font-mono text-[11px]">
                      {project.files.map((file) => (
                        <li key={file.path} className="flex items-center justify-between gap-4 px-3 py-1.5 text-neutral-300">
                          <span className="truncate">{file.path}</span>
                          {file.size != null && (
                            <span className="shrink-0 text-neutral-500">{formatBytes(file.size)}</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {project.readme && (
                  <section className={project.files.length === 0 ? 'md:col-span-2' : ''}>
                    <h3 className="font-oswald text-xs font-bold tracking-[0.2em] uppercase text-neutral-400 mb-3">
                      README
                    </h3>
                    <div className="max-h-[32rem] overflow-auto rounded-md border border-neutral-800 bg-[#0d1117] px-5 py-4">
                      <MarkdownRenderer source={project.readme} />
                    </div>
                  </section>
                )}
              </div>
            )}

          </div>
        )}
      </div>

      {docOpen && project?.docUrl && (
        <DocumentReader projectTitle={project.title} docUrl={project.docUrl} onClose={onCloseDoc} />
      )}
    </div>
  );
}
