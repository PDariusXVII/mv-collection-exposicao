import { useEffect, useMemo, useState } from 'react';
import { Archive, Calendar, FileArchive, RefreshCw, Search, TriangleAlert, X } from 'lucide-react';
import { CATEGORIES, SITE } from '../config/site';
import { fold, formatBytes, formatDate } from '../lib/format';
import type { LoadStatus, Project } from '../types';
import { ProjectCover } from './ProjectCover';

interface ProjectsSectionProps {
  projects: Project[];
  status: LoadStatus;
  error?: string;
  onRetry: () => void;
  onOpen: (id: string) => void;
}

const OTHERS = 'outros';

const categoryKey = (p: Project) => p.category?.key ?? OTHERS;

interface Group {
  key: string;
  label: string;
  projects: Project[];
}

export function ProjectsSection({ projects, status, error, onRetry, onOpen }: ProjectsSectionProps) {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  // Link direto para #projetos: rola de novo depois que os cards carregam.
  useEffect(() => {
    if (status === 'ready' && window.location.hash === '#projetos') {
      document.getElementById('projetos')?.scrollIntoView();
    }
  }, [status]);

  // Projetos que passam pela busca (a categoria é aplicada depois, para os contadores dos filtros).
  const matching = useMemo(() => {
    const q = fold(query.trim());
    if (!q) return projects;
    return projects.filter((p) =>
      fold([p.title, p.description, p.category?.label ?? '', ...p.tags].join(' ')).includes(q)
    );
  }, [projects, query]);

  // Filtros: as categorias conhecidas (sempre), mais as novas que a API enviar, mais "Outros" se houver.
  const filters = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of matching) counts.set(categoryKey(p), (counts.get(categoryKey(p)) ?? 0) + 1);

    const known = new Set<string>(CATEGORIES.map((c) => c.key));
    const extras = new Map<string, string>();
    for (const p of projects) {
      if (p.category && !known.has(p.category.key)) extras.set(p.category.key, p.category.label);
    }
    const list = [
      ...CATEGORIES.map((c) => ({ key: c.key as string, label: c.plural })),
      ...[...extras].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR')).map(([key, label]) => ({ key, label })),
    ];
    if (projects.some((p) => !p.category)) list.push({ key: OTHERS, label: 'Outros' });
    return list.map((f) => ({ ...f, count: counts.get(f.key) ?? 0 }));
  }, [projects, matching]);

  const groups = useMemo<Group[]>(() => {
    return filters
      .filter((filter) => activeCategory === null || filter.key === activeCategory)
      .map((filter) => ({
        key: filter.key,
        label: filter.label,
        projects: matching.filter((project) => categoryKey(project) === filter.key),
      }))
      .filter((group) => group.projects.length > 0);
  }, [filters, matching, activeCategory]);

  const hasResults = groups.length > 0;

  return (
    <section id="projetos" className="bg-[#f3f0ea] py-16 sm:py-24 border-b border-black/10 scroll-mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12">
        {/* Cabeçalho + busca */}
        <div className="reveal-up mb-8 flex flex-col gap-4 border-b border-black/15 pb-4 sm:flex-row sm:items-end sm:justify-between">
          <h2 className="font-oswald text-2xl sm:text-3xl font-bold tracking-[0.08em] text-black uppercase">
            {SITE.projects.title}
          </h2>

          {status === 'ready' && projects.length > 0 && (
            <label className="relative block w-full sm:w-80">
              <span className="sr-only">Buscar projetos</span>
              <Search className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={SITE.projects.searchPlaceholder}
                className="w-full bg-white/70 border border-black/20 pl-9 pr-3 py-2.5 text-xs text-black placeholder-neutral-500 focus:outline-none focus:border-black"
              />
            </label>
          )}
        </div>

        {/* Filtro por categoria */}
        {status === 'ready' && projects.length > 0 && (
          <div className="mb-10 -mx-1 overflow-x-auto px-1 pb-2" role="group" aria-label="Filtrar por categoria">
            <div className="flex min-w-max flex-nowrap gap-2 sm:flex-wrap">
            {[{ key: null as string | null, label: 'Todos', count: matching.length }, ...filters].map((f) => {
              const active = f.key === activeCategory;
              return (
                <button
                  key={f.key ?? '__all'}
                  onClick={() => setActiveCategory(f.key)}
                  aria-pressed={active}
                  className={`text-[10px] sm:text-[11px] font-bold tracking-[0.18em] uppercase px-3.5 py-2 border transition-colors cursor-pointer ${
                    active
                      ? 'bg-black text-white border-black'
                      : 'bg-transparent text-neutral-700 border-black/25 hover:border-black'
                  } ${!active && f.count === 0 ? 'opacity-50' : ''}`}
                >
                  {f.label} <span className={active ? 'text-neutral-400' : 'text-neutral-500'}>({f.count})</span>
                </button>
              );
            })}
            </div>
          </div>
        )}

        {/* Estados */}
        {status === 'loading' && (
          <div className="py-16 text-center text-sm text-neutral-600" aria-busy="true" aria-label="Carregando projetos">
            Carregando projetos...
          </div>
        )}

        {status === 'error' && (
          <div className="border border-black/20 bg-white/50 p-8 text-center space-y-4" role="alert">
            <TriangleAlert className="w-6 h-6 mx-auto text-neutral-700" />
            <p className="text-sm text-neutral-800">{error ?? 'Não foi possível carregar os projetos.'}</p>
            <button
              onClick={onRetry}
              className="inline-flex items-center gap-2 bg-black text-white hover:bg-neutral-800 text-[11px] font-bold tracking-[0.2em] uppercase px-5 py-2.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Tentar novamente
            </button>
          </div>
        )}

        {status === 'ready' && projects.length === 0 && (
          <div className="reveal-up border border-black/15 bg-white/35 px-6 py-16 text-center">
            <Archive className="mx-auto h-8 w-8 text-neutral-500" strokeWidth={1.5} />
            <p className="mt-4 font-oswald text-lg font-bold uppercase tracking-[0.14em] text-black">Acervo em atualização</p>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-neutral-600">
              Nenhum projeto está disponível para visualização neste momento. Volte em breve para acompanhar a próxima seleção.
            </p>
          </div>
        )}

        {status === 'ready' && projects.length > 0 && !hasResults && (
          <div className="border border-black/15 bg-white/35 px-6 py-14 text-center">
            <X className="mx-auto h-7 w-7 text-neutral-500" strokeWidth={1.5} />
            <p className="mt-3 text-sm text-neutral-600">Nenhum projeto encontrado{activeCategory || query ? ' com esses filtros' : ''}.</p>
            {(activeCategory || query) && (
              <button
                type="button"
                onClick={() => { setActiveCategory(null); setQuery(''); }}
                className="mt-5 border border-black bg-black px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.18em] text-white transition hover:bg-neutral-800"
              >
                Limpar filtros
              </button>
            )}
          </div>
        )}

        {status === 'ready' && hasResults && (
          <div className="space-y-14 sm:space-y-16">
            {groups.map((group) => (
              <div key={group.key} id={`categoria-${group.key}`} className="reveal-up scroll-mt-24">
                <div className="mb-5 flex items-center gap-3 border-b border-black/15 pb-3">
                  <h3 className="font-oswald text-lg font-bold uppercase tracking-[0.14em] text-black sm:text-xl">
                    {group.label}
                  </h3>
                  <span className="text-xs tracking-wider text-neutral-500">{group.projects.length}</span>
                  <div className="h-px flex-1 bg-black/15" />
                </div>

                <div className="grid min-w-0 grid-cols-1 gap-6 sm:gap-8 md:grid-cols-2 xl:grid-cols-3">
                  {group.projects.map((project) => {
                    const date = formatDate(project.updatedAt);
                    const size = formatBytes(project.zipSize);
                    const cover = project.coverUrl ?? project.images[0];

                    return (
                      <article
                        key={project.id}
                        id={`project-card-${project.id}`}
                        className="group flex min-w-0 flex-col overflow-hidden border border-neutral-800 bg-[#0f0f0f] text-white shadow-md transition duration-300 hover:-translate-y-1 hover:border-neutral-600 hover:shadow-xl"
                      >
                        <button
                          onClick={() => onOpen(project.id)}
                          className="relative block aspect-[4/3] w-full cursor-pointer overflow-hidden border-b border-neutral-800 bg-[#181818] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-inset sm:aspect-[5/4]"
                          aria-label={`Abrir ${project.title}`}
                        >
                          <ProjectCover
                            title={project.title}
                            src={cover}
                            className="object-contain p-3 transition duration-500 group-hover:scale-[1.03] sm:p-5"
                          />
                          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0f0f0f]/80 via-transparent to-black/10" />
                          <span className="absolute bottom-3 left-3 bg-black/70 px-2 py-1 text-[9px] font-bold uppercase tracking-[0.18em] text-white/80 backdrop-blur-sm">
                            Ver projeto
                          </span>
                        </button>

                        <div className="flex flex-1 flex-col justify-between gap-6 p-4 sm:p-5">
                          <div className="space-y-3">
                            {project.category && (
                              <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-neutral-400">
                                {project.category.label}
                              </p>
                            )}
                            <h3 className="font-oswald text-lg font-bold uppercase tracking-[0.12em] text-white sm:text-xl">
                              {project.title}
                            </h3>
                            {project.description && (
                              <p className="line-clamp-3 text-sm leading-relaxed text-neutral-400">
                                {project.description}
                              </p>
                            )}
                            {project.tags.length > 0 && (
                              <ul className="flex flex-wrap gap-1.5" aria-label="Tags">
                                {project.tags.slice(0, 4).map((tag) => (
                                  <li
                                    key={tag}
                                    className="border border-neutral-700 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.16em] text-neutral-300"
                                  >
                                    {tag}
                                  </li>
                                ))}
                                {project.tags.length > 4 && (
                                  <li className="px-1 py-0.5 text-[9px] font-bold tracking-[0.16em] text-neutral-400">
                                    +{project.tags.length - 4}
                                  </li>
                                )}
                              </ul>
                            )}
                          </div>

                          <div className="flex flex-col gap-4 border-t border-neutral-800/80 pt-4 sm:flex-row sm:items-end sm:justify-between">
                            <div className="flex flex-col gap-1 text-[11px] tracking-wider text-neutral-400">
                              {project.version && <span>Versão {project.version}</span>}
                              {date && (
                                <span className="inline-flex items-center gap-1.5">
                                  <Calendar className="h-3 w-3" /> {date}
                                </span>
                              )}
                              {size && (
                                <span className="inline-flex items-center gap-1.5">
                                  <FileArchive className="h-3 w-3" /> .zip · {size}
                                </span>
                              )}
                            </div>

                            <button
                              onClick={() => onOpen(project.id)}
                              className="w-full shrink-0 cursor-pointer border border-neutral-700 bg-transparent px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-200 transition hover:border-white hover:bg-white hover:text-black active:scale-95 sm:w-auto"
                            >
                              {SITE.projects.viewButton}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

      </div>
    </section>
  );
}
