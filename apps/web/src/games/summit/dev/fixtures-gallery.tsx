import type { Snapshot } from '@encore/battle-engine';
import {
  battleScore,
  createTranslator,
  attackingTypes,
  getRuleset,
  puzzleContext,
  summitContent,
  summitGameModule,
  summitText,
  type BattleResult,
} from '@encore/game-summit';
import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SummitContent } from '../../../components/summit-content.js';
import { BattleScreen } from '../battle-screen.js';
import { applyDelta, viewFromSnapshot, type BattleView } from '../battle-view.js';
import { listSkins } from '../skins/index.js';
import { SummitSkinProvider } from '../slots/index.js';
import { useSkin } from '../slots/registry.js';
import { TypeBadge } from '../slots/type-badge.js';
import data from './ui-fixtures.json';

interface UiFixture {
  id: string;
  label: string;
  phase: 'lead' | 'battle' | 'over' | 'types';
  encoded?: string;
  lead?: number;
  before?: Snapshot | null;
  after?: Snapshot;
  protocol?: string[];
  outcome?: 'void';
  synthetic?: string;
}

const FIXTURES = (data as { fixtures: UiFixture[] }).fixtures;
const describe = (kind: 'species' | 'abilities' | 'items' | 'moves', id: string) =>
  summitText.describe('gen3', kind, id);

function resultFor(after: Snapshot): BattleResult | null {
  if (after.outcome === 'playing') return null;
  const left = after.p.filter((m) => !m.fainted).length;
  const share = after.p.reduce((sum, m) => sum + (m.fainted ? 0 : m.hp / m.maxhp), 0);
  return {
    outcome: after.outcome === 'tie' ? 'draw' : after.outcome,
    forfeited: false,
    left,
    hpPermille: Math.round((share * 1000) / after.p.length),
    turns: after.turn,
    redKos: after.r.filter((m) => m.fainted).length,
  };
}

function FixtureView({ fixture }: { fixture: UiFixture }) {
  const { slots, skin } = useSkin();
  const puzzle = fixture.encoded ? summitGameModule.decode(fixture.encoded) : null;
  const context = puzzle ? puzzleContext(summitContent, puzzle) : null;

  const played = useMemo(() => {
    if (!fixture.after) return null;
    const translator = createTranslator({ trainerName: context?.trainer.name ?? 'Red' });
    let view: BattleView = viewFromSnapshot(fixture.before ?? fixture.after);
    if (fixture.before) translator.prime({ p: fixture.before.p, r: fixture.before.r });
    const events = translator.translate(fixture.protocol ?? []);
    for (const event of events) view = applyDelta(view, event.snapshotDelta);
    const shown = events.filter((e) => e.kind !== 'quiet' && e.kind !== 'turn' && e.text);
    return {
      view: viewFromSnapshot(fixture.after, view),
      text: shown[shown.length - 1]?.text ?? '',
      announcement: shown.map((e) => e.text).join(' '),
    };
  }, [fixture, context?.trainer.name]);

  if (fixture.phase === 'types') {
    return (
      <div className="summit-gallery__types">
        {[...attackingTypes(3), 'Fairy', '???'].map((type) => (
          <TypeBadge key={type} type={type} />
        ))}
      </div>
    );
  }
  if (!puzzle || !context) return null;
  const { team, trainer, location } = context;

  if (fixture.phase === 'lead') {
    return (
      <div className="summit-gallery__lead">
        <slots.TrainerCard
          name={trainer.name}
          spriteId={trainer.sprite}
          location={location.name}
          line={trainer.lines.intro}
        />
        <div className="summit-gallery__cards">
          {team.map((set, slot) => (
            <slots.TeamCard
              key={set.id}
              set={set}
              describe={describe}
              spriteStyle={skin.spriteStyle}
              isLead={slot === (fixture.lead ?? 0)}
              onSetLead={() => {}}
            />
          ))}
        </div>
      </div>
    );
  }

  const after = fixture.after!;
  const seen = new Set(after.r.filter((m) => m.fainted || m.hp < m.maxhp).map((m) => m.slot));
  seen.add(after.ra);
  const screen = (
    <BattleScreen
      view={played!.view}
      location={location}
      trainerName={trainer.name}
      team={team}
      foeTeam={trainer.team}
      seen={seen}
      generation={getRuleset(puzzle.rulesetId).generation}
      message={{
        text: played!.text,
        announcement: played!.announcement,
        assertive: false,
        pending: 0,
      }}
      moves={after.moves}
      disabled={fixture.phase === 'over'}
      canSwitch={after.canSwitch}
      onOpenSwitch={() => {}}
      describeMove={(id) => describe('moves', id)}
    />
  );

  if (fixture.id === 'forced-switch') {
    return (
      <>
        {screen}
        <slots.SwitchSheet
          open
          forced
          spriteStyle={skin.spriteStyle}
          allowed={after.switches}
          party={after.p.map((mon) => ({
            ...mon,
            active: mon.slot === after.pa,
            types: team[mon.slot]?.types ?? [],
          }))}
          onPick={() => {}}
          onClose={() => {}}
        />
      </>
    );
  }
  if (fixture.phase === 'over') {
    const result = resultFor(after);
    const outcome = fixture.outcome ?? result?.outcome ?? 'lost';
    return (
      <>
        {screen}
        <slots.ResultSheet
          open
          outcome={outcome}
          forfeited={false}
          trainerName={trainer.name}
          playerPips={after.p.map((m) => (m.fainted ? 'down' : 'standing'))}
          trainerPips={after.r.map((m) => (m.fainted ? 'down' : 'standing'))}
          left={result?.left ?? 0}
          turns={after.turn}
          score={result ? battleScore(result) : null}
          streak={outcome === 'won' ? { current: 3, best: 5 } : null}
          onShare={() => {}}
          onReplay={() => {}}
          onPractice={() => {}}
          onClose={() => {}}
        />
      </>
    );
  }
  return screen;
}

/**
 * Dev-only fixtures gallery: every UI state from recorded snapshots, for every
 * skin, with no battle running. `?fixture=<id>&skin=<id>` renders one state
 * (used by the visual regression snapshots).
 */
function FixturesGallery() {
  const [params] = useSearchParams();
  const only = params.get('fixture');
  const skins = params.get('skin')
    ? listSkins().filter((s) => s.id === params.get('skin'))
    : listSkins();
  const fixtures = only ? FIXTURES.filter((f) => f.id === only) : FIXTURES;
  return (
    <main className="summit-gallery">
      <h1 className="summit-gallery__title">Summit fixtures</h1>
      {skins.map((skin) =>
        fixtures.map((fixture) => (
          <section
            key={`${skin.id}-${fixture.id}`}
            className="summit-gallery__item"
            data-fixture={fixture.id}
            data-skin={skin.id}
            aria-labelledby={`fx-${skin.id}-${fixture.id}`}
          >
            <h2 id={`fx-${skin.id}-${fixture.id}`} className="summit-gallery__label">
              {fixture.label} <small>({skin.name})</small>
              {fixture.synthetic ? <small> synthetic: {fixture.synthetic}</small> : null}
            </h2>
            <SummitSkinProvider skinId={skin.id}>
              <FixtureView fixture={fixture} />
            </SummitSkinProvider>
          </section>
        )),
      )}
    </main>
  );
}

export const FIXTURE_IDS = FIXTURES.map((f) => f.id);

export default function SummitFixturesGallery() {
  return (
    <SummitContent game="summit">
      <FixturesGallery />
    </SummitContent>
  );
}
