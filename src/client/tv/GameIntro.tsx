/**
 * Every game opens with (Phase 2 §3): a distinctive animated TITLE SEQUENCE
 * in the game's own palette → a host-paced animated DEMO (mock phones, taps,
 * buzzers, scoring; dummy content only) → a READY-TO-PLAY hold. Plus the
 * Game 1 House Rules explainer. Nothing here starts gameplay or a timer.
 */
import { motion } from 'motion/react';
import type { TvView } from '../../shared/types';
import { padCode } from '../components/RulesScreen';
import { Portrait } from '../components/Portrait';
import { isRecent, spring } from '../design/motion';
import { inkOutline } from '../design/outline';
import { GAME_THEMES } from '../design/themes';
import { CLIENT_GAMES } from '../games/registry';
import { GAME_DEMOS } from '../games/demos/demos';
import { useShowCue } from './AudioDirector';
import { Big, CREAM, Halftone, INK, Stamp, Sunburst, YELLOW, full } from './kit';

const resolve = (v: string) => (v.startsWith('var(') ? undefined : v);

export function TvGameIntro({ view }: { view: TvView }) {
  const entry = view.lineup[view.gameIndex];
  const gi = view.production.gameIntro;
  if (!entry || !gi) return null;
  if (gi.stage === 'demo') return <DemoStage view={view} />;
  if (gi.stage === 'ready') return <Ready view={view} />;
  return <TitleSequence view={view} />;
}

function themeOf(id: string) {
  const t = GAME_THEMES[id];
  return { bg: resolve(t?.bg ?? '') ?? CREAM, accent: resolve(t?.accent ?? '') ?? YELLOW, accent3: resolve(t?.accent3 ?? '') ?? '#e8513a' };
}

function TitleSequence({ view }: { view: TvView }) {
  const entry = view.lineup[view.gameIndex];
  const gi = view.production.gameIntro!;
  const demo = GAME_DEMOS[entry.id];
  const th = themeOf(entry.id);
  const dark = ['#121320', '#18263d', '#1d2340', '#29183e', '#193b34'].includes(th.bg);
  const fresh = isRecent(gi.at, view.serverNow, 6000);
  useShowCue('gameTitle', gi.at, view.serverNow);
  const words = entry.title.split(' ');
  return (
    <div style={{ ...full, background: th.bg }} data-testid="tv-game-title">
      <Sunburst colour={dark ? 'rgba(255,255,255,0.06)' : 'rgba(26,23,20,0.06)'} speed={40} />
      <Halftone colour={dark ? 'rgba(255,255,255,0.05)' : 'rgba(26,23,20,0.08)'} />
      <motion.div initial={fresh ? { x: -1200, rotate: -20 } : false} animate={{ x: 0, rotate: -8 }} transition={{ ...spring.slam, delay: 0.75 }} className="display" style={{ position: 'absolute', left: -40, top: -60, fontSize: 820, lineHeight: 1, color: th.accent, textShadow: inkOutline(16, INK, 34, 28) }}>
        {padCode(entry.code)}
      </motion.div>
      <motion.div initial={fresh ? { scale: 0, rotate: 200 } : false} animate={{ scale: 1, rotate: 0 }} transition={{ ...spring.pop, delay: 1.1 }} style={{ position: 'absolute', right: 140, top: 110, width: 360, height: 360, borderRadius: '50%', background: CREAM, border: `10px solid ${INK}`, boxShadow: `18px 18px 0 ${INK}`, display: 'grid', placeItems: 'center', fontSize: 210 }}>
        <motion.span animate={{ rotate: [-8, 8, -8] }} transition={{ duration: 2.4, repeat: Infinity }}>{demo?.motif ?? '★'}</motion.span>
      </motion.div>
      <div style={{ position: 'absolute', left: 110, right: 110, bottom: 210 }}>
        <div className="label" style={{ fontSize: 34, color: dark ? CREAM : INK, marginBottom: 10 }}>Game {padCode(entry.code)}</div>
        <h1 data-testid="game-intro-title" className="display" aria-label={entry.title} style={{ margin: 0, fontSize: entry.title.length > 22 ? 150 : 190, lineHeight: 0.86, textTransform: 'uppercase', color: '#fff', textShadow: inkOutline(8, INK, 18, 28) }}>
          {words.map((w, i) => (
            <motion.span key={i} initial={fresh ? { y: 200, opacity: 0, rotate: 10 } : false} animate={{ y: 0, opacity: 1, rotate: 0 }} transition={{ ...spring.pop, delay: 1.4 + i * 0.12 }} style={{ display: 'inline-block', marginRight: '0.22em' }}>
              {w}
            </motion.span>
          ))}
        </h1>
      </div>
      {demo && (
        <motion.div initial={fresh ? { opacity: 0, x: 80 } : false} animate={{ opacity: 1, x: 0 }} transition={{ delay: 2.4 }} className="serif" style={{ position: 'absolute', left: 110, bottom: 90, fontSize: 56, color: dark ? YELLOW : INK }}>
          {demo.tagline}
        </motion.div>
      )}
    </div>
  );
}

function DemoStage({ view }: { view: TvView }) {
  const entry = view.lineup[view.gameIndex];
  const gi = view.production.gameIntro!;
  const demo = GAME_DEMOS[entry.id];
  const th = themeOf(entry.id);
  const dark = ['#121320', '#18263d', '#1d2340', '#29183e', '#193b34'].includes(th.bg);
  useShowCue('whooshUp', gi.demoAt, view.serverNow);
  if (!demo) return <Ready view={view} />;
  const step = demo.steps[Math.min(gi.demoStep, demo.steps.length - 1)];
  const people = view.contestants.map((c) => ({ name: c.name, colour: c.colour }));
  return (
    <div style={{ ...full, background: th.bg }} data-testid="tv-demo" data-step={gi.demoStep + 1}>
      <Halftone colour={dark ? 'rgba(255,255,255,0.05)' : 'rgba(26,23,20,0.07)'} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 120, background: INK, display: 'flex', alignItems: 'center', padding: '0 70px', gap: 30 }}>
        <span className="display" style={{ fontSize: 52, color: th.accent, textTransform: 'uppercase' }}>How to play</span>
        <span className="display" data-testid="game-intro-title" style={{ fontSize: 52, color: CREAM, textTransform: 'uppercase' }}>{entry.title}</span>
        <span style={{ marginLeft: 'auto', display: 'flex', gap: 14 }}>
          {demo.steps.map((_, i) => (
            <span key={i} className="display" style={{ width: 58, height: 58, borderRadius: '50%', display: 'grid', placeItems: 'center', fontSize: 32, border: `4px solid ${CREAM}`, background: i === gi.demoStep ? th.accent : 'transparent', color: i === gi.demoStep ? INK : CREAM }}>{i + 1}</span>
          ))}
        </span>
      </div>
      <div key={`${gi.demoStep}-${gi.demoAt}`} style={{ position: 'absolute', left: 0, right: 0, top: 170, height: 700 }}>
        <step.Scene people={people} />
      </div>
      <motion.div key={`cap-${gi.demoStep}-${gi.demoAt}`} initial={{ y: 200 }} animate={{ y: 0 }} transition={spring.soft} data-testid="tv-demo-caption" style={{ position: 'absolute', left: 90, right: 90, bottom: 40, background: CREAM, color: INK, border: `7px solid ${INK}`, boxShadow: `12px 12px 0 ${th.accent}`, padding: '20px 36px 24px', fontSize: 44, fontWeight: 650, lineHeight: 1.2 }}>
        {step.caption}
      </motion.div>
    </div>
  );
}

function Ready({ view }: { view: TvView }) {
  const entry = view.lineup[view.gameIndex];
  const gi = view.production.gameIntro;
  const mod = CLIENT_GAMES[entry.id];
  const demo = GAME_DEMOS[entry.id];
  const th = themeOf(entry.id);
  useShowCue('slam', gi?.at, view.serverNow);
  // Games with an approved native rules screen keep it as their ready card.
  if (mod?.Intro && mod.rulesScreen)
    return (
      <div style={full} data-testid="tv-game-ready">
        <mod.Intro number={entry.code} title={entry.title} />
        <ReadyBanner />
      </div>
    );
  const people = view.contestants.map((c) => ({ name: c.name, colour: c.colour }));
  const steps = demo?.steps ?? [];
  const w = steps.length > 3 ? 410 : 550;
  return (
    <div style={{ ...full, background: th.bg }} data-testid="tv-game-ready">
      <div data-testid="rules-screen" style={full}>
        <Halftone colour="rgba(26,23,20,0.07)" />
        <div style={{ position: 'absolute', left: 100, top: 50 }}>
          <div className="label" style={{ fontSize: 28, color: th.accent3 }}>Game {padCode(entry.code)} · How to play</div>
          <h1 data-testid="game-intro-title" className="display" style={{ margin: 0, fontSize: 130, lineHeight: 0.9, textTransform: 'uppercase', color: '#fff', textShadow: inkOutline(5, INK, 12) }}>{entry.title}</h1>
        </div>
        <div style={{ position: 'absolute', left: 80, right: 80, top: 290, display: 'flex', gap: 34, justifyContent: 'center' }}>
          {steps.map((s, i) => (
            <motion.div key={i} data-testid={`rules-step-${i + 1}`} initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1, rotate: i % 2 ? 0.8 : -0.8 }} transition={{ ...spring.soft, delay: 0.2 + i * 0.15 }} style={{ width: w, background: CREAM, border: `7px solid ${INK}`, boxShadow: `14px 14px 0 ${INK}`, display: 'flex', flexDirection: 'column' }}>
              <div style={{ height: w * 0.37, overflow: 'hidden', position: 'relative', background: th.bg, borderBottom: `6px solid ${INK}` }}>
                <div style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 700, transform: `scale(${w / 1920})`, transformOrigin: 'top left' }}>
                  <s.Scene people={people} />
                </div>
              </div>
              <div style={{ padding: '20px 22px 26px', fontSize: steps.length > 3 ? 29 : 33, fontWeight: 650, lineHeight: 1.22, display: 'flex', gap: 14, minHeight: 250 }}>
                <span className="display" style={{ flex: 'none', width: 52, height: 52, borderRadius: '50%', background: th.accent, border: `4px solid ${INK}`, display: 'grid', placeItems: 'center', fontSize: 32 }}>{i + 1}</span>
                <span>{s.caption}</span>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
      <div style={{ position: 'absolute', left: 110, bottom: 40, display: 'flex', gap: 20 }}>
        {view.contestants.map((c) => (
          <Portrait key={c.id} src={c.portrait} name={c.name} colour={c.colour} size={110} border={6} />
        ))}
      </div>
      <ReadyBanner />
    </div>
  );
}

function ReadyBanner() {
  return (
    <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: -8 }} transition={{ ...spring.slam, delay: 0.5 }} style={{ position: 'absolute', right: 60, bottom: 40, zIndex: 50 }}>
      <motion.div animate={{ scale: [1, 1.05, 1] }} transition={{ duration: 1, repeat: Infinity }}>
        <Stamp size={110} colour="#e23b2e" rotate={0} testid="tv-ready-banner">Ready?</Stamp>
      </motion.div>
    </motion.div>
  );
}

// ---------------------------------------------------------------- House Rules (Game 1 only)

export function TvHouseRulesIntro({ view }: { view: TvView }) {
  const rules = view.social.rules;
  return (
    <div style={{ ...full, background: '#3b1366' }} data-testid="tv-house-rules-intro">
      <Sunburst colour="rgba(247,205,104,0.1)" speed={80} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 60 }}>
        <Big size={170} colour="#f7cd68">House Rules</Big>
        <div className="serif" style={{ fontSize: 56, marginTop: 10, color: CREAM, textAlign: 'center' }}>Win a round. Make the law.</div>
      </div>
      <div style={{ position: 'absolute', left: 70, right: 70, top: 340, display: 'flex', gap: 28 }}>
        {[
          ['Win a round', 'Make the law: the round winner writes a House Rule. The Host approves it. Rules last all night.'],
          [`${['Zero', 'One', 'Two', 'Three', 'Four'][view.social.maxRules] ?? view.social.maxRules} at a time`, `Up to ${view.social.maxRules} rules, plus the Headmaster Rule (always, separate). When full, the winner chooses one to replace.`],
          ['Break one?', 'RULE BREAK! Called out on the telly — that’s a shot, outstanding until it’s dealt with. Powers or Buy Your Freedom can help.'],
          ['🚨 Snitch!', 'Shout it out to the Host, or tap 🚨 Report on your phone. The Host gives the verdict. Guilty: Certified Grass. Wrong: −5, wasting police time.'],
          // Correction 01: bounties explained here (no practice bounty needed).
          ['🎯 Bounties', 'The Host can put a bounty on a rule. Catch someone breaking it: bonus points. Claim it on your phone — or just shout it.'],
        ].map(([h, b], i) => (
          <motion.div key={h} data-testid={`tv-house-rules-card-${i + 1}`} initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1, rotate: i % 2 ? 1 : -1 }} transition={{ ...spring.soft, delay: 0.4 + i * 0.3 }} style={{ flex: 1, background: CREAM, color: INK, border: `7px solid ${INK}`, boxShadow: `14px 14px 0 #f7cd68`, padding: '18px 22px 22px', position: 'relative' }}>
            <div className="display" style={{ fontSize: 40, textTransform: 'uppercase' }}>{h}</div>
            <div style={{ fontSize: 25, fontWeight: 650, lineHeight: 1.25, marginTop: 8 }}>{b}</div>
            {i === 4 && (
              // Where an active bounty appears on the phone: the 🎯 Claim button beside 🚨 Report.
              <motion.div data-testid="tv-bounty-phone-hint" animate={{ scale: [1, 1.06, 1] }} transition={{ duration: 1.4, repeat: Infinity }} style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                <span style={{ border: `3px solid ${INK}`, borderRadius: 10, padding: '4px 8px', fontWeight: 800, fontSize: 20, background: '#fff', whiteSpace: 'nowrap' }}>🚨 Report</span>
                <span style={{ border: `3px solid ${INK}`, borderRadius: 10, padding: '4px 8px', fontWeight: 800, fontSize: 20, background: '#f5b700', whiteSpace: 'nowrap', boxShadow: `0 0 0 5px rgba(245,183,0,0.35)` }}>🎯 Claim 20</span>
              </motion.div>
            )}
          </motion.div>
        ))}
      </div>
      <div style={{ position: 'absolute', left: 110, right: 110, bottom: 60 }}>
        {rules[0] ? (
          <motion.div data-testid="tv-first-rule" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1, rotate: -1 }} transition={spring.pop} style={{ background: '#f7cd68', border: `8px solid ${INK}`, boxShadow: `16px 16px 0 ${INK}`, padding: '14px 34px 20px' }}>
            <span className="label" style={{ fontSize: 24, color: INK }}>Rule 1 · by {rules[0].authorName}</span>
            <div className="display" style={{ fontSize: 80, textTransform: 'uppercase', lineHeight: 1 }}>{rules[0].title}</div>
            <div style={{ fontSize: 34, fontWeight: 650 }}>{rules[0].text}</div>
          </motion.div>
        ) : (
          <div className="display" style={{ fontSize: 60, textTransform: 'uppercase', color: CREAM, textAlign: 'center' }}>Nobody’s won yet — so {view.social.hostName} sets the first rule…</div>
        )}
      </div>
    </div>
  );
}
