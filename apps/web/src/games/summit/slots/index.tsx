import type { ReactNode } from 'react';
import { getSkin } from '../skins/index.js';
import '../summit.css';
import { DEFAULT_SLOTS, SkinContext } from './registry.js';

/** Applies a skin: its token class on a wrapper plus any slot overrides. */
export function SummitSkinProvider({ skinId, children }: { skinId?: string; children: ReactNode }) {
  const skin = getSkin(skinId);
  const slots = { ...DEFAULT_SLOTS, ...skin.components };
  return (
    <SkinContext.Provider value={{ skin, slots }}>
      <div className={`summit-root ${skin.className}`} data-skin={skin.id}>
        {children}
      </div>
    </SkinContext.Provider>
  );
}
