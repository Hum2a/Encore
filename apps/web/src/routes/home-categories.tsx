import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import {
  LuCode,
  LuGlobe,
  LuGrid3X3,
  LuLeaf,
  LuLanguages,
  LuPawPrint,
  LuSpellCheck,
  LuSwords,
  LuTreeDeciduous,
} from 'react-icons/lu';
import type { CatalogFamily } from '../games/registry.js';

/** One home category tab and its panel of games. */
export interface HomeCategory {
  id: CatalogFamily;
  tab: string;
  title: string;
  analog: string;
  content: ReactNode;
}

const ICONS: Record<CatalogFamily, ReactNode> = {
  trees: <LuTreeDeciduous aria-hidden="true" />,
  'grid-logic': <LuGrid3X3 aria-hidden="true" />,
  'letter-guess': <LuSpellCheck aria-hidden="true" />,
  'language-guess': <LuLanguages aria-hidden="true" />,
  'technology-guess': <LuCode aria-hidden="true" />,
  'animal-guess': <LuPawPrint aria-hidden="true" />,
  'plant-guess': <LuLeaf aria-hidden="true" />,
  geography: <LuGlobe aria-hidden="true" />,
  'pokemon-battle': <LuSwords aria-hidden="true" />,
};

const TAB_KEY = 'encore:home-tab';

function readTab(ids: readonly string[]): string {
  try {
    const previous = localStorage.getItem(TAB_KEY);
    const saved =
      previous &&
      ['animal-guess', 'plant-guess', 'technology-guess', 'language-guess'].includes(previous)
        ? 'trees'
        : previous;
    if (saved && ids.includes(saved)) return saved;
  } catch {
    // private mode: start on the first tab
  }
  return ids[0] ?? '';
}

/**
 * Home categories as horizontal tabs with a sliding indicator (WAI-ARIA tabs:
 * arrow keys, Home and End). The panel slides in from the side of the tab
 * you moved towards; reduced motion turns that off in CSS. Each category
 * has its own card identity (`home-cat--<family>`). Letter-guess content is
 * the Glyph density ladder (see `LetterGuessLadder` / M03).
 */
export function HomeCategories({
  categories,
  startCue = null,
}: {
  categories: readonly HomeCategory[];
  /** First visit with no streak yet: one sentence in place of the analog line. */
  startCue?: string | null;
}) {
  const ids: readonly string[] = categories.map((c) => c.id);
  const [active, setActive] = useState(() => readTab(ids));
  const [direction, setDirection] = useState<'left' | 'right'>('right');
  const bar = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState<{ left: number; width: number } | null>(null);
  const [indicatorInstant, setIndicatorInstant] = useState(true);

  const select = (id: string, focus = false) => {
    if (id === active) return;
    setDirection(ids.indexOf(id) > ids.indexOf(active) ? 'right' : 'left');
    setActive(id);
    try {
      localStorage.setItem(TAB_KEY, id);
    } catch {
      // ignore
    }
    if (focus) bar.current?.querySelector<HTMLButtonElement>(`#home-tab-${id}`)?.focus();
  };

  // Slide the indicator under the active tab, and keep the tab in view.
  useLayoutEffect(() => {
    const tab = bar.current?.querySelector<HTMLButtonElement>(`#home-tab-${active}`);
    if (!tab) return;
    setIndicator({ left: tab.offsetLeft, width: tab.offsetWidth });
    tab.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [active]);
  useEffect(() => {
    if (!indicator || !indicatorInstant) return;
    const id = window.requestAnimationFrame(() => setIndicatorInstant(false));
    return () => window.cancelAnimationFrame(id);
  }, [indicator, indicatorInstant]);
  useEffect(() => {
    const key = `encore:home-scroll:${active}`;
    let saved = 0;
    try {
      saved = Number(sessionStorage.getItem(key) || '0');
    } catch {
      saved = 0;
    }
    if (saved > 0) window.scrollTo(0, saved);
    return () => {
      try {
        sessionStorage.setItem(key, String(window.scrollY));
      } catch {
        /* ignore */
      }
    };
  }, [active]);
  useEffect(() => {
    const onResize = () => {
      const tab = bar.current?.querySelector<HTMLButtonElement>(`#home-tab-${active}`);
      if (tab) setIndicator({ left: tab.offsetLeft, width: tab.offsetWidth });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [active]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const i = ids.indexOf(active);
    const next =
      event.key === 'ArrowRight'
        ? ids[(i + 1) % ids.length]
        : event.key === 'ArrowLeft'
          ? ids[(i - 1 + ids.length) % ids.length]
          : event.key === 'Home'
            ? ids[0]
            : event.key === 'End'
              ? ids[ids.length - 1]
              : undefined;
    if (!next) return;
    event.preventDefault();
    select(next, true);
  };

  const current = categories.find((c) => c.id === active) ?? categories[0]!;
  return (
    <div className="home-cats">
      <div className="home-cats__bar-wrap">
        <div
          className="home-cats__bar"
          role="tablist"
          aria-label="Game categories"
          ref={bar}
          onKeyDown={onKeyDown}
        >
          {indicator ? (
            <span
              className={`home-cats__indicator home-cats__indicator--${active}${
                indicatorInstant ? ' home-cats__indicator--instant' : ''
              }`}
              aria-hidden="true"
              style={{ transform: `translateX(${indicator.left}px)`, width: indicator.width }}
            />
          ) : null}
          {categories.map((category) => (
            <button
              key={category.id}
              id={`home-tab-${category.id}`}
              type="button"
              role="tab"
              className={`home-cats__tab encore-focus-ring${category.id === active ? ' home-cats__tab--active' : ''}`}
              aria-selected={category.id === active}
              aria-controls={`home-panel-${category.id}`}
              tabIndex={category.id === active ? 0 : -1}
              onClick={() => select(category.id)}
            >
              <span className="home-cats__icon">{ICONS[category.id]}</span>
              {category.tab}
            </button>
          ))}
        </div>
      </div>
      <section
        key={current.id}
        id={`home-panel-${current.id}`}
        role="tabpanel"
        aria-labelledby={`home-tab-${current.id}`}
        className={`home-cats__panel home-cat--${current.id} home-cats__panel--from-${direction}`}
      >
        <header className="home-cats__head">
          <h3 className="home-cats__title">{current.title}</h3>
          <p className="home-cats__analog">{startCue ?? current.analog}</p>
        </header>
        {current.content}
      </section>
    </div>
  );
}
