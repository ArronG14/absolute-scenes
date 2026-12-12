/**
 * Native animated how-to-play demonstrations for every implemented game
 * (Phase 2 §3). Each step SHOWS the mechanic — phones, taps, buzzers,
 * answers, scoring — with dummy content only; the host explains verbally and
 * steps through at their own pace. Step counts must match src/config/demos.ts.
 * Points shown are the approved values (Whole-Show §11 / Phase 2 §9.2).
 */
import { motion } from 'motion/react';
import { spring } from '../../design/motion';
import { inkOutline } from '../../design/outline';
import { After, Buzzer, CREAM, INK, Mark, MiniTv, MockPhone, PhoneBtn, PointsPop, Tap, Typewriter, fallbackPeople, type DemoProps, type GameDemo } from './kit';
import { colourOfId } from '../../components/Portrait';
import { HOST_COLOUR } from '../../../shared/palette';

const Q = ({ children, size = 44 }: { children: React.ReactNode; size?: number }) => (
  <div className="display" style={{ position: 'absolute', left: 30, right: 30, top: 40, fontSize: size, lineHeight: 1.05, textTransform: 'uppercase', color: INK }}>{children}</div>
);
const Chip = ({ text, colour, x, y, delay = 0, size = 46 }: { text: string; colour: string; x: number; y: number; delay?: number; size?: number }) => {
  const c = colourOfId(colour);
  return (
    <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...spring.pop, delay }} className="display" style={{ position: 'absolute', left: x, top: y, background: c.hex, color: c.ink, border: `5px solid ${INK}`, padding: '2px 18px 6px', fontSize: size, textTransform: 'uppercase', zIndex: 12 }}>
      {text}
    </motion.div>
  );
};
const Flood = ({ colour, delay, children }: { colour: string; delay: number; children?: React.ReactNode }) => (
  <motion.div initial={{ clipPath: 'circle(0% at 50% 50%)' }} animate={{ clipPath: 'circle(80% at 50% 50%)' }} transition={{ delay, duration: 0.45 }} style={{ position: 'absolute', inset: 0, background: colourOfId(colour).hex, display: 'grid', placeItems: 'center' }}>
    {children}
  </motion.div>
);

// ---------------------------------------------------------------- Game 1 · The Big Fat Quiz

const bfq: GameDemo = {
  motif: '❓',
  tagline: 'Twenty questions about the year that was.',
  steps: [
    {
      caption: <>Fastest finger: <b>buzz first</b>, answer out loud. Wrong? You’re locked out — the others can steal.</>,
      Scene: ({ people }) => {
        const [a, b, c] = fallbackPeople(people);
        return (
          <>
            <MiniTv x={90} y={40}>
              <Q>Which planet is known as the Red Planet?</Q>
              <Flood colour={b.colour} delay={2.1}>
                <div className="display" style={{ fontSize: 90, color: colourOfId(b.colour).ink, textTransform: 'uppercase' }}>{b.name}!</div>
              </Flood>
            </MiniTv>
            <MockPhone person={a} x={950} y={60} scale={0.9}><Buzzer /></MockPhone>
            <MockPhone person={b} x={1250} y={60} scale={0.9} delay={0.1}><Buzzer pressedAt={2} /></MockPhone>
            <MockPhone person={c} x={1550} y={60} scale={0.9} delay={0.2}><Buzzer /></MockPhone>
            <Tap x={1370} y={270} delay={1.5} />
            <Mark ok x={1290} y={10} delay={3.5} />
            <PointsPop value={10} x={1380} y={0} delay={3.8} />
          </>
        );
      },
    },
    {
      caption: <>Typed answers: everyone types on their phone and <b>locks in</b> before the clock runs out.</>,
      Scene: ({ people }) => {
        const ps = fallbackPeople(people);
        const answers = ['Mars', 'Jupiter', 'mars'];
        return (
          <>
            {ps.map((p, i) => (
              <MockPhone key={p.name} person={p} x={170 + i * 560} y={40} delay={i * 0.1}>
                <div style={{ position: 'absolute', left: 20, right: 20, top: 40, height: 80, background: '#fff', border: `5px solid ${INK}`, borderRadius: 12, padding: '12px 14px', fontSize: 36, fontWeight: 800, color: INK }}>
                  <Typewriter text={answers[i]} delay={0.8 + i * 0.4} />
                </div>
                <PhoneBtn y={150} selectedAt={2.4 + i * 0.3}>Lock in</PhoneBtn>
                <Mark ok={i !== 1} x={95} y={290} delay={4 + i * 0.2} size={80} />
              </MockPhone>
            ))}
            {ps.map((p, i) => i !== 1 && <PointsPop key={p.name} value={10} x={380 + i * 560} y={60} delay={4.3 + i * 0.2} />)}
          </>
        );
      },
    },
    {
      caption: <>Multiple choice: <b>tap A, B, C or D</b>. Change your mind until you lock in.</>,
      Scene: ({ people }) => {
        const ps = fallbackPeople(people);
        const pick = [1, 1, 3];
        return (
          <>
            {ps.map((p, i) => (
              <MockPhone key={p.name} person={p} x={170 + i * 560} y={30} delay={i * 0.1}>
                {['A', 'B', 'C', 'D'].map((l, k) => (
                  <PhoneBtn key={l} y={20 + k * 90} selectedAt={k === pick[i] ? 1.2 + i * 0.4 : undefined} colour={k === 1 ? CREAM : CREAM}>
                    {l}
                  </PhoneBtn>
                ))}
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 3.4 }} style={{ position: 'absolute', left: 14, right: 14, top: 108, height: 84, border: '8px solid #36c28a', borderRadius: 18 }} />
              </MockPhone>
            ))}
            <Tap x={300} y={180} delay={0.6} />
            {ps.map((p, i) => i !== 2 && <PointsPop key={p.name} value={10} x={390 + i * 560} y={30} delay={3.6} />)}
          </>
        );
      },
    },
    {
      caption: <>True or false: one tap. <b>10 points for every correct answer</b> — wrong answers never lose points.</>,
      Scene: ({ people }) => {
        const ps = fallbackPeople(people);
        return (
          <>
            <MiniTv x={90} y={60} w={700} h={360}>
              <Q size={54}>A day on Venus is longer than its year.</Q>
              <After delay={3}>
                <div className="display" style={{ position: 'absolute', bottom: 30, left: 0, right: 0, textAlign: 'center', fontSize: 110, color: '#36c28a', textShadow: inkOutline(4, INK, 8) }}>TRUE!</div>
              </After>
            </MiniTv>
            {ps.map((p, i) => (
              <MockPhone key={p.name} person={p} x={900 + i * 330} y={60} scale={0.95} delay={i * 0.1}>
                <PhoneBtn y={30} h={170} selectedAt={i !== 1 ? 1.2 + i * 0.3 : undefined}>True</PhoneBtn>
                <PhoneBtn y={220} h={170} selectedAt={i === 1 ? 1.5 : undefined}>False</PhoneBtn>
              </MockPhone>
            ))}
            {ps.map((p, i) => i !== 1 && <PointsPop key={p.name} value={10} x={980 + i * 330} y={0} delay={3.3} />)}
          </>
        );
      },
    },
  ],
};

// ---------------------------------------------------------------- Game 2 · Bullshit or Britain

const bob: GameDemo = {
  motif: '🗞️',
  tagline: 'Real British headline, or complete bullshit?',
  steps: [
    {
      caption: <>A headline appears, word by word. Is it <b>real</b>?</>,
      Scene: () => (
        <MiniTv x={260} y={20} w={1400} h={640} bg="#f5ecd7">
          <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 110, background: '#c32626', display: 'grid', placeItems: 'center' }}>
            <span className="serif" style={{ fontSize: 80, color: '#fff' }}>The Daily Demo</span>
          </div>
          <div className="display" style={{ position: 'absolute', left: 60, right: 60, top: 170, fontSize: 96, lineHeight: 1, textTransform: 'uppercase', color: INK }}>
            {'Village bans swans from parish council meeting'.split(' ').map((w, i) => (
              <motion.span key={i} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 + i * 0.35 }} style={{ display: 'inline-block', marginRight: 24 }}>{w}</motion.span>
            ))}
          </div>
        </MiniTv>
      ),
    },
    {
      caption: <>Vote <b>BULLSHIT</b> or <b>BRITAIN</b> on your phone, then lock it in before the clock runs out.</>,
      Scene: ({ people }) => {
        const ps = fallbackPeople(people);
        const vote = [1, 0, 1];
        return (
          <>
            {ps.map((p, i) => (
              <MockPhone key={p.name} person={p} x={170 + i * 560} y={30} delay={i * 0.1}>
                <PhoneBtn y={30} h={150} colour="#ffd4d4" selectedAt={vote[i] === 0 ? 1.1 + i * 0.3 : undefined}>Bullshit</PhoneBtn>
                <PhoneBtn y={200} h={150} colour="#d9e4ff" selectedAt={vote[i] === 1 ? 1.1 + i * 0.3 : undefined}>Britain</PhoneBtn>
                <PhoneBtn y={380} h={60} selectedAt={2.6 + i * 0.2}>Lock in 🔒</PhoneBtn>
              </MockPhone>
            ))}
            <Tap x={300} y={330} delay={0.5} />
          </>
        );
      },
    },
    {
      caption: <>The verdict is stamped. <b>5 points</b> for every correct call.</>,
      Scene: ({ people }) => {
        const ps = fallbackPeople(people);
        return (
          <>
            <MiniTv x={90} y={30} w={900} h={500}>
              <div className="display" style={{ position: 'absolute', left: 40, right: 40, top: 40, fontSize: 60, lineHeight: 1, textTransform: 'uppercase' }}>Village bans swans from parish council meeting</div>
              <motion.div initial={{ scale: 3, rotate: -40, opacity: 0 }} animate={{ scale: 1, rotate: -12, opacity: 1 }} transition={{ ...spring.slam, delay: 0.8 }} className="display" style={{ position: 'absolute', left: 200, top: 250, fontSize: 130, color: '#c32626', border: '10px solid #c32626', padding: '0 30px 10px' }}>
                BRITAIN!
              </motion.div>
            </MiniTv>
            {ps.map((p, i) => (
              <div key={p.name}>
                <Chip text={p.name} colour={p.colour} x={1100} y={80 + i * 170} delay={1.4 + i * 0.2} />
                {i !== 1 ? <PointsPop value={5} x={1500} y={60 + i * 170} delay={1.8 + i * 0.2} /> : <Mark ok={false} x={1500} y={80 + i * 170} delay={1.8} size={80} />}
              </div>
            ))}
          </>
        );
      },
    },
  ],
};

// ---------------------------------------------------------------- Game 3 · Out of Order

const EVENTS = ['Big Ben bongs', 'Kettle boils', 'Tea is made', 'Biscuit dunked', 'Biscuit lost'];
const ooo: GameDemo = {
  motif: '🗓️',
  tagline: 'Five events. One timeline. Get them in order.',
  steps: [
    {
      caption: <>Five events from 2026 arrive on your phone <b>in a random order</b>.</>,
      Scene: ({ people }) => {
        const p = fallbackPeople(people)[0];
        const shuffled = [2, 0, 4, 1, 3];
        return (
          <>
            <MockPhone person={p} x={810} y={10}>
              {shuffled.map((e, k) => (
                <motion.div key={e} initial={{ x: 300, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.4 + k * 0.25 }} style={{ position: 'absolute', left: 16, right: 16, top: 16 + k * 86, height: 74, background: ['#e98158', '#e8b62d', '#7f9bc8', '#36c28a', '#b89ad9'][e], border: `4px solid ${INK}`, borderRadius: 10, display: 'flex', alignItems: 'center', padding: '0 14px', fontSize: 24, fontWeight: 800, color: INK }}>
                  ☰ {EVENTS[e]}
                </motion.div>
              ))}
            </MockPhone>
          </>
        );
      },
    },
    {
      caption: <>Drag them into the order they happened — <b>earliest at the top</b> — and lock in.</>,
      Scene: ({ people }) => {
        const p = fallbackPeople(people)[0];
        const order = [0, 1, 2, 3, 4];
        return (
          <>
            <MockPhone person={p} x={810} y={10}>
              {order.map((e, k) => (
                <motion.div key={e} initial={{ y: [2, 0, 4, 1, 3].indexOf(e) * 86 - k * 86 }} animate={{ y: 0 }} transition={{ delay: 1 + k * 0.35, ...spring.soft }} style={{ position: 'absolute', left: 16, right: 16, top: 16 + k * 86, height: 74, background: ['#e98158', '#e8b62d', '#7f9bc8', '#36c28a', '#b89ad9'][e], border: `4px solid ${INK}`, borderRadius: 10, display: 'flex', alignItems: 'center', padding: '0 14px', fontSize: 24, fontWeight: 800, color: INK }}>
                  ☰ {EVENTS[e]}
                </motion.div>
              ))}
            </MockPhone>
            <Tap x={880} y={130} delay={0.4} hold={1.2} />
          </>
        );
      },
    },
    {
      caption: <><b>1 point</b> per card in exactly the right spot. Three right earns a bonus (4 total). All five: <b>PERFECT TIMELINE — 10</b>.</>,
      Scene: () => (
        <>
          {[['3 right', '4'], ['5 right', '10']].map(([a, b], i) => (
            <motion.div key={a} initial={{ y: 100, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.4 + i * 0.6 }} style={{ position: 'absolute', left: 260 + i * 760, top: 120, width: 640, height: 400, background: CREAM, border: `7px solid ${INK}`, boxShadow: `14px 14px 0 ${INK}`, textAlign: 'center' }}>
              <div className="display" style={{ fontSize: 80, marginTop: 50, textTransform: 'uppercase' }}>{a}</div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 20 }}>
                {[0, 1, 2, 3, 4].map((k) => (
                  <Mark key={k} inline ok={i === 1 || k < 3} x={0} y={0} delay={0.8 + i * 0.6 + k * 0.1} size={70} />
                ))}
              </div>
              <div className="display" style={{ fontSize: 120, color: '#36c28a', textShadow: inkOutline(4, INK, 8) }}>{b} pts</div>
            </motion.div>
          ))}
        </>
      ),
    },
  ],
};

// ---------------------------------------------------------------- Game 4 · A Shot in the Dark

const sitd: GameDemo = {
  motif: '🎯',
  tagline: 'Nobody knows. Everybody guesses.',
  steps: [
    {
      caption: <>A numbers question nobody can possibly know. <b>Type your best guess.</b></>,
      Scene: ({ people }) => {
        const ps = fallbackPeople(people);
        const g = ['1,200', '350', '9,000'];
        return (
          <>
            <MiniTv x={90} y={30} w={760} h={360} bg="#193b34">
              <div className="display" style={{ position: 'absolute', left: 30, right: 30, top: 50, fontSize: 56, color: CREAM, textTransform: 'uppercase' }}>How many jelly beans fit in a bathtub?</div>
            </MiniTv>
            {ps.map((p, i) => (
              <MockPhone key={p.name} person={p} x={960 + i * 320} y={30} scale={0.95} delay={i * 0.1}>
                <div style={{ position: 'absolute', left: 20, right: 20, top: 40, height: 90, background: '#fff', border: `5px solid ${INK}`, borderRadius: 12, padding: '14px', fontSize: 46, fontWeight: 900, textAlign: 'right', color: INK }}>
                  <Typewriter text={g[i]} delay={0.7 + i * 0.4} cps={8} />
                </div>
                <PhoneBtn y={160} selectedAt={2.3 + i * 0.25}>Lock in</PhoneBtn>
              </MockPhone>
            ))}
          </>
        );
      },
    },
    {
      caption: <>The answer rolls in. <b>Closest scores 10</b>, second closest scores 5.</>,
      Scene: ({ people }) => {
        const ps = fallbackPeople(people);
        return (
          <>
            <motion.div initial={{ y: -200 }} animate={{ y: 0 }} transition={{ ...spring.slam, delay: 0.3 }} className="display" style={{ position: 'absolute', left: 0, right: 0, top: 20, textAlign: 'center', fontSize: 170, color: '#f5b900', textShadow: inkOutline(6, INK, 12) }}>
              1,000
            </motion.div>
            {[[0, '1,200', 10], [1, '350', 5], [2, '9,000', 0]].map(([i, g, pts], k) => (
              <div key={k}>
                <Chip text={`${ps[i as number].name} · ${g}`} colour={ps[i as number].colour} x={420} y={260 + k * 140} delay={1 + k * 0.3} size={56} />
                {(pts as number) > 0 && <PointsPop value={pts as number} x={1250} y={240 + k * 140} delay={1.6 + k * 0.3} />}
              </div>
            ))}
          </>
        );
      },
    },
    {
      caption: <>Precision bonus on top: within 5% <b>+5</b>, 3% <b>+10</b>, 1% <b>+15</b> — bang on <b>+30</b>.</>,
      Scene: () => (
        <>
          {[['5%', 5], ['3%', 10], ['1%', 15], ['Bang on', 30]].map(([l, v], i) => (
            <motion.div key={l as string} initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: [-3, 2, -2, 3][i] }} transition={{ ...spring.pop, delay: 0.4 + i * 0.5 }} style={{ position: 'absolute', left: 120 + i * 430, top: 140 + (i % 2) * 60, width: 360, height: 360, borderRadius: '50%', background: ['#f5ecd7', '#f5b900', '#d94c36', '#36c28a'][i], border: `9px solid ${INK}`, boxShadow: `12px 12px 0 ${INK}`, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
              <div className="display" style={{ fontSize: 60, textTransform: 'uppercase', lineHeight: 1 }}>{l}<div style={{ fontSize: 120 }}>+{v}</div></div>
            </motion.div>
          ))}
        </>
      ),
    },
  ],
};

// ---------------------------------------------------------------- Game 5 · The Connection

const conn: GameDemo = {
  motif: '📌',
  tagline: 'Three clues. One link. Buzz when you see it.',
  steps: [
    {
      caption: <>Clues are revealed one at a time. The sooner you buzz, the more it’s worth: <b>10, 7, 5</b> — then hints at <b>3</b> and <b>2</b>.</>,
      Scene: () => (
        <>
          {['Mercury', 'Freddie', 'Queen'].map((c, i) => (
            <motion.div key={c} initial={{ rotateY: 180, opacity: 0 }} animate={{ rotateY: 0, opacity: 1 }} transition={{ delay: 0.5 + i * 1.2, duration: 0.6 }} style={{ position: 'absolute', left: 160 + i * 560, top: 80, width: 460, height: 300, background: CREAM, border: `7px solid ${INK}`, boxShadow: `12px 12px 0 ${INK}`, display: 'grid', placeItems: 'center', transform: `rotate(${[-2, 1, -1][i]}deg)` }}>
              <div className="display" style={{ fontSize: 80, textTransform: 'uppercase' }}>{c}</div>
              <div className="display" style={{ position: 'absolute', top: -40, right: -30, width: 110, height: 110, borderRadius: '50%', background: '#f5b900', border: `6px solid ${INK}`, display: 'grid', placeItems: 'center', fontSize: 60 }}>{[10, 7, 5][i]}</div>
            </motion.div>
          ))}
          <motion.svg initial={{ pathLength: 0 }} width={1920} height={700} style={{ position: 'absolute', inset: 0 }}>
            <motion.path d="M390 230 C 650 450, 900 0, 950 230 S 1300 450, 1510 230" fill="none" stroke="#c8372d" strokeWidth={10} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 4, duration: 1.2 }} />
          </motion.svg>
          <After delay={5.2}><div className="display" style={{ position: 'absolute', left: 0, right: 0, top: 470, textAlign: 'center', fontSize: 100, color: '#f5b900', textShadow: inkOutline(4, INK, 8) }}>FAMOUS FREDDIES?</div></After>
        </>
      ),
    },
    {
      caption: <>See it? <b>Buzz</b> and answer out loud. You keep the value from the moment you buzzed.</>,
      Scene: ({ people }) => {
        const ps = fallbackPeople(people);
        return (
          <>
            {ps.map((p, i) => (
              <MockPhone key={p.name} person={p} x={170 + i * 560} y={30} delay={i * 0.1}>
                <Buzzer pressedAt={i === 2 ? 1.7 : undefined} />
              </MockPhone>
            ))}
            <Tap x={1240} y={240} delay={1.2} />
            <Mark ok x={1280} y={0} delay={3} />
            <PointsPop value={7} x={1380} y={-20} delay={3.3} />
          </>
        );
      },
    },
    {
      caption: <>Wrong? You’re <b>frozen</b> until the next clue (10 seconds once all clues are out). No points lost.</>,
      Scene: ({ people }) => {
        const p = fallbackPeople(people)[1];
        return (
          <>
            <MockPhone person={p} x={810} y={30}>
              <Buzzer pressedAt={0.8} />
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 0.85 }} transition={{ delay: 1.8, duration: 0.8 }} style={{ position: 'absolute', inset: 0, background: 'linear-gradient(160deg, #e8f8fd, #bde9f5)', display: 'grid', placeItems: 'center' }}>
                <div className="display" style={{ fontSize: 56, color: '#18263d' }}>❄ FROZEN</div>
              </motion.div>
            </MockPhone>
            <Mark ok={false} x={900} y={0} delay={1.5} />
          </>
        );
      },
    },
  ],
};

// ---------------------------------------------------------------- 6A · Name That Tune

const ntt: GameDemo = {
  motif: '💿',
  tagline: 'One second. Name that tune.',
  steps: [
    {
      caption: <>A clip plays for <b>half a second</b>, then 1, 2, 3 and 5. The earlier you buzz, the more it’s worth.</>,
      Scene: () => (
        <>
          <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: 'linear' }} style={{ position: 'absolute', left: 140, top: 60, width: 520, height: 520, borderRadius: '50%', background: 'repeating-radial-gradient(#1a1714 0 6px, #2a2622 6px 10px)', border: `8px solid ${INK}` }}>
            <div style={{ position: 'absolute', left: 185, top: 185, width: 150, height: 150, borderRadius: '50%', background: '#ff4f8b', border: `6px solid ${INK}` }} />
          </motion.div>
          {[['½s', 15], ['1s', 10], ['2s', 7], ['3s', 5], ['5s', 2]].map(([l, v], i) => (
            <motion.div key={l as string} initial={{ x: 300, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.4 + i * 0.5 }} style={{ position: 'absolute', left: 820, top: 40 + i * 116, width: 900, height: 98, background: ['#e8513a', '#f5b700', '#ff4f8b', '#2f4fd8', '#36c28a'][i], border: `6px solid ${INK}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 40px' }}>
              <span className="display" style={{ fontSize: 76, color: '#fff', textShadow: inkOutline(3, INK, 5) }}>{l}</span>
              <span className="display" style={{ fontSize: 76, color: '#fff', textShadow: inkOutline(3, INK, 5) }}>{v} pts</span>
            </motion.div>
          ))}
        </>
      ),
    },
    {
      caption: <><b>Buzz</b> and say the song title. Wrong costs nothing — the buzzers reopen. After a clue it’s worth 1.</>,
      Scene: ({ people }) => {
        const ps = fallbackPeople(people);
        return (
          <>
            {ps.map((p, i) => (
              <MockPhone key={p.name} person={p} x={170 + i * 560} y={30} delay={i * 0.1}>
                <Buzzer pressedAt={i === 0 ? 1.6 : undefined} />
              </MockPhone>
            ))}
            <Tap x={300} y={240} delay={1.1} />
            <Chip text="“Demo Song”" colour={ps[0].colour} x={180} y={-20} delay={2.4} size={50} />
            <Mark ok x={520} y={0} delay={3.2} />
            <PointsPop value={7} x={620} y={-20} delay={3.4} />
          </>
        );
      },
    },
    {
      caption: <>Title right? Add the <b>main artist (+2)</b> and <b>each featured artist (+2)</b>. No title, no bonus.</>,
      Scene: () => (
        <>
          {[['Title', '+7', '#f5b700'], ['Main artist', '+2', '#ff4f8b'], ['Featuring…', '+2', '#2f4fd8']].map(([a, b, c], i) => (
            <motion.div key={a} initial={{ y: 150, opacity: 0 }} animate={{ y: 0, opacity: 1, rotate: [-2, 1, -1][i] }} transition={{ ...spring.soft, delay: 0.4 + i * 0.8 }} style={{ position: 'absolute', left: 150 + i * 570, top: 150, width: 480, height: 330, background: c, border: `8px solid ${INK}`, boxShadow: `14px 14px 0 ${INK}`, textAlign: 'center' }}>
              <div className="display" style={{ fontSize: 70, marginTop: 50, color: '#fff', textShadow: inkOutline(3, INK, 6), textTransform: 'uppercase' }}>{a}</div>
              <div className="display" style={{ fontSize: 150, color: '#fff', textShadow: inkOutline(5, INK, 10) }}>{b}</div>
            </motion.div>
          ))}
        </>
      ),
    },
  ],
};

// ---------------------------------------------------------------- 6B · Finish That Lyric

const ftl: GameDemo = {
  motif: '🎤',
  tagline: 'The music stops. You carry on.',
  steps: [
    {
      caption: <>Each of you gets your own songs. When the music <b>cuts out</b>, sing or say the next line.</>,
      Scene: ({ people }) => {
        const p = fallbackPeople(people)[0];
        return (
          <>
            <div style={{ position: 'absolute', left: 260, top: 80, display: 'flex', alignItems: 'flex-end', gap: 10, height: 300 }}>
              {Array.from({ length: 32 }, (_, i) => (
                <motion.div key={i} animate={{ height: [40, 80 + ((i * 37) % 200), 40] }} transition={{ duration: 0.5, repeat: 3, delay: (i % 5) * 0.05 }} style={{ width: 30, background: i % 3 ? '#ff4f8b' : '#f5b700', border: `4px solid ${INK}` }} />
              ))}
            </div>
            <After delay={2.1}>
              <div className="display" style={{ position: 'absolute', left: 250, top: 120, fontSize: 170, color: '#fff', textShadow: inkOutline(6, INK, 12), transform: 'rotate(-4deg)' }}>FINISH THAT LYRIC!</div>
            </After>
            <Chip text={`${p.name}'s song`} colour={p.colour} x={1300} y={460} delay={0.2} size={56} />
            <After delay={3}><div className="serif" style={{ position: 'absolute', left: 300, top: 460, fontSize: 64, color: CREAM }}>“…and the ________ ________”</div></After>
          </>
        );
      },
    },
    {
      caption: <>Got it? <b>+5</b>. Missed it? <b>The floor opens</b> — the others can buzz to steal.</>,
      Scene: ({ people }) => {
        const ps = fallbackPeople(people);
        return (
          <>
            <motion.div initial={{ y: 0 }} animate={{ y: [0, 0, 700], rotate: [0, 0, 30] }} transition={{ delay: 1, duration: 1.2, times: [0, 0.3, 1] }} style={{ position: 'absolute', left: 760, top: 160 }}>
              <Chip text={ps[0].name} colour={ps[0].colour} x={0} y={0} size={80} />
            </motion.div>
            <After delay={1.6}><div className="display" style={{ position: 'absolute', left: 0, right: 0, top: 30, textAlign: 'center', fontSize: 120, color: '#ff4f8b', textShadow: inkOutline(5, INK, 10) }}>THE FLOOR IS OPEN!</div></After>
            {ps.slice(1).map((p, i) => (
              <MockPhone key={p.name} person={p} x={420 + i * 760} y={200} scale={0.8} delay={2 + i * 0.1}>
                <Buzzer pressedAt={i === 0 ? 3.4 : undefined} label="STEAL" />
              </MockPhone>
            ))}
            <Tap x={530} y={370} delay={2.9} />
            <PointsPop value={5} x={700} y={180} delay={4.3} />
          </>
        );
      },
    },
    {
      caption: <>A failed steal gives the last player <b>one final chance</b> — no buzzer. One award per song; never negative.</>,
      Scene: ({ people }) => {
        const ps = fallbackPeople(people);
        return (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} style={{ position: 'absolute', left: 660, top: 40, width: 600, height: 620, background: 'radial-gradient(ellipse at top, rgba(255,240,200,0.45), transparent 70%)' }} />
            <Chip text={ps[2].name} colour={ps[2].colour} x={790} y={360} delay={0.6} size={90} />
            <After delay={1.2}><div className="display" style={{ position: 'absolute', left: 0, right: 0, top: 60, textAlign: 'center', fontSize: 110, color: '#f5b700', textShadow: inkOutline(5, INK, 10) }}>FINAL CHANCE</div></After>
            <Mark ok x={1150} y={330} delay={2.6} />
            <PointsPop value={5} x={1260} y={300} delay={2.9} />
          </>
        );
      },
    },
  ],
};

// ---------------------------------------------------------------- Game 7 · The Specialist Round

const SpecMiniWheel = ({ people }: { people: { name: string; colour: string }[] }) => {
  const seg = 360 / people.length;
  return (
    <div style={{ position: 'absolute', left: 660, top: 40, width: 600, height: 600 }}>
      <div style={{ position: 'absolute', left: 14, top: 14, width: 600, height: 600, borderRadius: '50%', background: INK }} />
      <motion.svg width={600} height={600} viewBox="-100 -100 200 200" initial={{ rotate: 0 }} animate={{ rotate: 360 * 4 + 300 }} transition={{ duration: 4, ease: [0.15, 0.6, 0.15, 1], delay: 0.3 }} style={{ position: 'absolute', inset: 0 }}>
        <circle r="99" fill="#f5b900" stroke={INK} strokeWidth="3" />
        {people.map((p, i) => {
          const a0 = ((i * seg - 90) * Math.PI) / 180;
          const a1 = (((i + 1) * seg - 90) * Math.PI) / 180;
          const mid = (((i + 0.5) * seg - 90) * Math.PI) / 180;
          const c = colourOfId(p.colour);
          return (
            <g key={p.name}>
              <path d={`M0 0 L${Math.cos(a0) * 91} ${Math.sin(a0) * 91} A91 91 0 0 1 ${Math.cos(a1) * 91} ${Math.sin(a1) * 91} Z`} fill={c.hex} stroke={INK} strokeWidth="3" />
              <text x={Math.cos(mid) * 55} y={Math.sin(mid) * 55} textAnchor="middle" dominantBaseline="middle" fontSize="15" fontWeight="900" fill={c.ink} transform={`rotate(${(i + 0.5) * seg} ${Math.cos(mid) * 55} ${Math.sin(mid) * 55})`}>{p.name.toUpperCase()}</text>
            </g>
          );
        })}
        <circle r="16" fill="#0b0c15" stroke={INK} strokeWidth="3" />
      </motion.svg>
      <svg width={90} height={100} viewBox="0 0 80 90" style={{ position: 'absolute', left: 255, top: -50 }} aria-hidden><path d="M40 88 L6 8 L74 8 Z" fill="#e23b2e" stroke={INK} strokeWidth="7" /></svg>
    </div>
  );
};

const spec: GameDemo = {
  motif: '🪑',
  tagline: 'Two minutes. Your subject. No hiding.',
  steps: [
    {
      caption: <><b>The wheel</b> decides who’s next in the chair. Once you’ve played, you’re off the wheel.</>,
      Scene: ({ people }) => <SpecMiniWheel people={fallbackPeople(people)} />,
    },
    {
      caption: <><b>Two minutes</b> on your subject. <b>5 points</b> a correct answer, bonuses at 10, 15, 20, 25 &amp; 30 correct, <b>+10</b> for a perfect round.</>,
      Scene: ({ people }) => {
        const p = fallbackPeople(people)[0];
        return (
          <>
            <div style={{ position: 'absolute', left: 660, top: 0, width: 600, height: 700, background: `linear-gradient(180deg, ${colourOfId(p.colour).hex}88, transparent 80%)`, clipPath: 'polygon(40% 0, 60% 0, 100% 100%, 0 100%)' }} />
            <div style={{ position: 'absolute', left: 850, top: 380, fontSize: 200 }}>🪑</div>
            <Chip text={p.name} colour={p.colour} x={820} y={300} delay={0.4} size={60} />
            <motion.div className="display" initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ position: 'absolute', left: 0, right: 0, top: 20, textAlign: 'center', fontSize: 220, color: '#f5b900', textShadow: inkOutline(7, INK, 14) }}>
              <CountDown from={120} />
            </motion.div>
            <PointsPop value={5} x={1300} y={300} delay={1.2} size={130} />
            <After delay={2.2}><div className="display" style={{ position: 'absolute', left: 150, top: 330, fontSize: 80, color: '#fff', textShadow: inkOutline(4, INK, 8), textTransform: 'uppercase', lineHeight: 0.95 }}>10 correct<br />+10 bonus</div></After>
          </>
        );
      },
    },
    {
      caption: <>Not in the chair? <b>Predict!</b> <b>🤝 Back Your Boy</b>: they’ll get <b>15 or more</b>. <b>🚩 Calling Bullshit</b>: they won’t.</>,
      Scene: ({ people }) => {
        const [a, b, c] = fallbackPeople(people);
        return (
          <>
            <Chip text={`${a.name}: 15+?`} colour={a.colour} x={760} y={20} delay={0.2} size={64} />
            {[b, c].map((p, i) => (
              <MockPhone key={p.name} person={p} x={430 + i * 640} y={130} scale={0.92} delay={0.3 + i * 0.15}>
                <PhoneBtn y={40} h={110} colour="#36c28a" selectedAt={i === 0 ? 1.6 : undefined}>🤝 Back Your Boy</PhoneBtn>
                <PhoneBtn y={180} h={110} colour="#e23b2e" selectedAt={i === 1 ? 2.1 : undefined}>🚩 Calling Bullshit</PhoneBtn>
                <PhoneBtn y={330} h={80} selectedAt={i === 0 ? 2.6 : 3}>Lock in 🔒</PhoneBtn>
              </MockPhone>
            ))}
          </>
        );
      },
    },
    {
      caption: <>Locked in secret, revealed before the clock starts. <b>Right call +20</b>. <b>Wrong call −20</b>.</>,
      Scene: ({ people }) => {
        const [a, b, c] = fallbackPeople(people);
        const cards: [typeof b, string, string, string, number][] = [[b, '🤝', 'Back Your Boy', '#36c28a', 20], [c, '🚩', 'Calling Bullshit', '#e23b2e', -20]];
        return (
          <>
            <Chip text={`${a.name} got 17!`} colour={a.colour} x={740} y={10} delay={0.2} size={64} />
            {cards.map(([p, emoji, title, bg, pts], i) => (
              <motion.div key={title} initial={{ rotateY: 90, opacity: 0 }} animate={{ rotateY: 0, opacity: 1 }} transition={{ duration: 0.5, delay: 0.6 + i * 0.6 }} style={{ position: 'absolute', left: 330 + i * 680, top: 150, width: 580, height: 400, background: bg, border: `8px solid ${INK}`, boxShadow: `14px 14px 0 ${INK}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, color: '#fff' }}>
                <div className="display" style={{ fontSize: 50, textTransform: 'uppercase', background: colourOfId(p.colour).hex, color: colourOfId(p.colour).ink, border: `5px solid ${INK}`, padding: '0 16px 4px' }}>{p.name}</div>
                <div style={{ fontSize: 100 }}>{emoji}</div>
                <div className="display" style={{ fontSize: 64, textTransform: 'uppercase', textShadow: inkOutline(3, INK, 6) }}>{title}</div>
              </motion.div>
            ))}
            <PointsPop value={20} x={560} y={520} delay={2.2} size={120} />
            <PointsPop value={-20} x={1240} y={520} delay={2.6} size={120} />
          </>
        );
      },
    },
  ],
};

// ---------------------------------------------------------------- Game 8 · The Blind Bet

const bb: GameDemo = {
  motif: '🎲',
  tagline: 'How many can you really name?',
  steps: [
    {
      caption: <>A category is revealed. The bid climbs <b>one at a time</b> — lock in the number you dare, <b>in secret</b>.</>,
      Scene: ({ people }) => {
        const ps = fallbackPeople(people);
        return (
          <>
            <MiniTv x={90} y={40} w={700} h={360} bg="#29183e">
              <div className="display" style={{ position: 'absolute', left: 30, right: 30, top: 40, fontSize: 60, color: '#f7cd68', textTransform: 'uppercase' }}>Name a London Underground line</div>
              <div className="display" style={{ position: 'absolute', left: 0, right: 0, bottom: 20, textAlign: 'center', fontSize: 140, color: '#fff' }}><CountUp to={6} delay={0.5} step={0.45} /></div>
            </MiniTv>
            {ps.map((p, i) => (
              <MockPhone key={p.name} person={p} x={900 + i * 330} y={40} scale={0.95} delay={i * 0.1}>
                <div className="display" style={{ position: 'absolute', left: 0, right: 0, top: 40, textAlign: 'center', fontSize: 120 }}><CountUp to={[4, 6, 3][i]} delay={0.5} step={0.45} /></div>
                <PhoneBtn y={220} h={90} selectedAt={[2.3, 3.2, 1.9][i]}>Lock in 🔒</PhoneBtn>
              </MockPhone>
            ))}
          </>
        );
      },
    },
    {
      caption: <>Highest bid plays: name that many answers out loud, <b>3 seconds per answer</b>.</>,
      Scene: ({ people }) => {
        const p = fallbackPeople(people)[1];
        return (
          <>
            <Chip text={`${p.name} · 6`} colour={p.colour} x={720} y={40} delay={0.3} size={90} />
            {['Victoria', 'Central', 'Jubilee', 'Northern', 'Piccadilly', 'Bakerloo'].map((a, i) => (
              <motion.div key={a} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...spring.pop, delay: 1 + i * 0.5 }} className="display" style={{ position: 'absolute', left: 180 + (i % 3) * 540, top: 260 + Math.floor(i / 3) * 170, width: 480, background: '#f5ecd7', border: `6px solid ${INK}`, padding: '10px 0 16px', textAlign: 'center', fontSize: 64, textTransform: 'uppercase' }}>
                ✓ {a}
              </motion.div>
            ))}
          </>
        );
      },
    },
    {
      caption: <><b>Double stakes!</b> Make it: <b>win twice your bid</b>. Miss it: <b>lose twice your bid</b>. Tied bids go to <b>sudden death</b>.</>,
      Scene: ({ people }) => {
        const p = fallbackPeople(people)[1];
        return (
          <>
            <motion.div initial={{ x: -700 }} animate={{ x: 0 }} transition={{ ...spring.slam, delay: 0.3 }} style={{ position: 'absolute', left: 160, top: 120, width: 720, height: 420, background: '#36c28a', border: `9px solid ${INK}`, boxShadow: `14px 14px 0 ${INK}`, textAlign: 'center' }}>
              <div className="display" style={{ fontSize: 110, marginTop: 40, color: '#fff', textShadow: inkOutline(4, INK, 8) }}>NAILED IT</div>
              <div className="display" style={{ fontSize: 180, color: '#fff', textShadow: inkOutline(6, INK, 12) }}>+12</div>
            </motion.div>
            <motion.div initial={{ x: 700 }} animate={{ x: 0 }} transition={{ ...spring.slam, delay: 1.2 }} style={{ position: 'absolute', left: 1040, top: 120, width: 720, height: 420, background: '#e23b2e', border: `9px solid ${INK}`, boxShadow: `14px 14px 0 ${INK}`, textAlign: 'center' }}>
              <div className="display" style={{ fontSize: 110, marginTop: 40, color: '#fff', textShadow: inkOutline(4, INK, 8) }}>BUST</div>
              <div className="display" style={{ fontSize: 180, color: '#fff', textShadow: inkOutline(6, INK, 12) }}>−12</div>
            </motion.div>
            <Chip text={p.name} colour={p.colour} x={800} y={20} delay={0.1} size={60} />
          </>
        );
      },
    },
    {
      // Final amendment §6.2–6.3.
      caption: <>Not bidding? You’re still in. Call it in secret: <b>🤝 Back Your Boy</b> or <b>🚩 Calling Bullshit</b>. Right call <b>+5</b>, wrong call <b>−5</b>. <b>Think fast</b> — the bidder thinks while you dither.</>,
      Scene: ({ people }) => {
        const ps = fallbackPeople(people);
        const cards: [number, string, string, string, string][] = [[0, '🤝', 'Back Your Boy', '#36c28a', 'Does it: +5 · fails: −5'], [2, '🚩', 'Calling Bullshit', '#e23b2e', 'Does it: −5 · fails: +5']];
        return (
          <>
            <Chip text={`${ps[1].name} · bids 6`} colour={ps[1].colour} x={700} y={20} delay={0.1} size={60} />
            {cards.map(([pi, emoji, title, bg, odds], i) => (
              <motion.div key={title} initial={{ rotateY: 90, opacity: 0 }} animate={{ rotateY: 0, opacity: 1 }} transition={{ ...spring.pop, delay: 0.8 + i * 1.1 }} style={{ position: 'absolute', left: 200 + i * 820, top: 170, width: 700, height: 430, background: bg, border: `9px solid ${INK}`, boxShadow: `14px 14px 0 ${INK}`, textAlign: 'center', color: '#fff' }}>
                <div className="display" style={{ fontSize: 60, marginTop: 20, textTransform: 'uppercase', textShadow: inkOutline(3, INK, 6) }}>{ps[pi].name}</div>
                <div style={{ fontSize: 110, lineHeight: 1.1 }}>{emoji}</div>
                <div className="display" style={{ fontSize: 76, textTransform: 'uppercase', textShadow: inkOutline(4, INK, 8) }}>{title}</div>
                <div style={{ fontSize: 36, fontWeight: 800, marginTop: 8 }}>{odds}</div>
              </motion.div>
            ))}
          </>
        );
      },
    },
  ],
};

function CountUp({ to, delay = 0, step = 0.25 }: { to: number; delay?: number; step?: number }) {
  return (
    <span style={{ position: 'relative', display: 'inline-block' }}>
      {Array.from({ length: to + 1 }, (_, i) => (
        <motion.span key={i} initial={{ opacity: i === 0 ? 1 : 0 }} animate={{ opacity: i === to ? 1 : [0, 1, 1, 0] }} transition={i === to ? { delay: delay + i * step } : { delay: delay + i * step, duration: step, times: [0, 0.05, 0.95, 1] }} style={{ position: i === 0 ? 'relative' : 'absolute', left: 0, top: 0 }}>
          {i}
        </motion.span>
      ))}
    </span>
  );
}

function CountDown({ from }: { from: number }) {
  const steps = 8;
  return (
    <span style={{ position: 'relative', display: 'inline-block' }}>
      {Array.from({ length: steps }, (_, i) => {
        const v = from - i;
        const mm = `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`;
        return (
          <motion.span key={i} initial={{ opacity: i === 0 ? 1 : 0 }} animate={{ opacity: i === steps - 1 ? 1 : [0, 1, 1, 0] }} transition={{ delay: 0.5 + i * 0.6, duration: 0.6, times: [0, 0.05, 0.95, 1] }} style={{ position: i === 0 ? 'relative' : 'absolute', left: 0, top: 0 }}>
            {mm}
          </motion.span>
        );
      })}
    </span>
  );
}


// ---------------------------------------------------------------- Game 09 Back Chat (Phase 3.1)
// Example name only ("Taylor Swift" — not in the bank). Never mentions any hidden/bonus names.
const BC_COL = { bg: '#1c1238', coral: '#ff5a5f', yellow: '#ffd23f', mint: '#3ee6b0', felt: '#0d5a3c', gold: '#e8b84a' };
const DemoWave = ({ x, y, w = 520, active = true, colour = BC_COL.mint, delay = 0 }: { x: number; y: number; w?: number; active?: boolean; colour?: string; delay?: number }) => (
  <div style={{ position: 'absolute', left: x, top: y, display: 'flex', gap: 10, alignItems: 'center', height: 120 }}>
    {Array.from({ length: Math.floor(w / 26) }, (_, i) => (
      <motion.div key={i} initial={{ scaleY: 0.2 }} animate={active ? { scaleY: [0.3, 0.3 + ((i * 37) % 70) / 100, 0.3] } : { scaleY: 0.3 }} transition={{ duration: 0.5 + (i % 4) * 0.1, repeat: Infinity, delay: delay + i * 0.02 }} style={{ width: 16, height: 110, background: colour, border: `3px solid ${INK}`, borderRadius: 6 }} />
    ))}
  </div>
);
const Mirror = ({ children }: { children: string }) => <span style={{ display: 'inline-block', transform: 'scaleX(-1)' }}>{children}</span>;

const bc: GameDemo = {
  motif: '◀◀',
  tagline: 'Say it. Reverse it. Guess it.',
  steps: [
    {
      caption: <>On your turn, <b>pick a champion</b> — another player or the host. Then head to the <b>guessing seat</b> and put the <b>headphones</b> on.</>,
      Scene: ({ people }) => {
        const ps = fallbackPeople(people);
        return (
          <>
            <MockPhone person={ps[0]} x={140} y={40} scale={1.05}>
              <div className="display" style={{ position: 'absolute', left: 0, right: 0, top: 24, textAlign: 'center', fontSize: 34 }}>PICK YOUR CHAMPION</div>
              {[ps[1].name, ps[2].name, 'Host'].map((n, i) => (
                <PhoneBtn key={n} y={100 + i * 100} h={80} selectedAt={i === 1 ? 1.6 : undefined}>{n}</PhoneBtn>
              ))}
            </MockPhone>
            <Tap x={300} y={360} delay={1.4} />
            <motion.div initial={{ x: 400, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ ...spring.soft, delay: 2.2 }} style={{ position: 'absolute', left: 900, top: 160, width: 820, background: BC_COL.yellow, border: `8px solid ${INK}`, boxShadow: `14px 14px 0 ${INK}`, padding: '30px 34px', transform: 'rotate(-1.5deg)' }}>
              <div className="display" style={{ fontSize: 80, lineHeight: 1 }}>🎧 TO THE GUESSING SEAT</div>
              <div style={{ fontSize: 34, fontWeight: 750, marginTop: 10 }}>Headphones on — you mustn’t hear the name.</div>
            </motion.div>
          </>
        );
      },
    },
    {
      caption: <>Your champion secretly <b>records the name</b>. Then headphones off: you play it <b>backwards on the TV</b> — as many times as you like.</>,
      Scene: ({ people }) => {
        const ps = fallbackPeople(people);
        return (
          <>
            <MockPhone person={ps[2]} x={140} y={40} scale={1.05}>
              <div style={{ position: 'absolute', left: 0, right: 0, top: 30, textAlign: 'center', fontSize: 22, fontWeight: 800 }}>SECRET NAME</div>
              <div className="display" style={{ position: 'absolute', left: 20, right: 20, top: 80, textAlign: 'center', fontSize: 48, background: CREAM, border: `5px solid ${INK}`, padding: '8px 0 12px' }}>TAYLOR SWIFT</div>
              <PhoneBtn y={300} h={90} colour={BC_COL.coral} selectedAt={0.8}>🎙️ Record</PhoneBtn>
            </MockPhone>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.6 }}>
              <div className="display" style={{ position: 'absolute', left: 820, top: 120, fontSize: 120, color: BC_COL.yellow, textShadow: inkOutline(5, INK, 10) }}>◀◀ REVERSED</div>
              <DemoWave x={820} y={300} w={900} delay={1.8} />
              <div className="display" style={{ position: 'absolute', left: 820, top: 470, fontSize: 96, color: '#fff', textShadow: inkOutline(4, INK, 8) }}><Mirror>TAYLOR SWIFT</Mirror></div>
              <div style={{ position: 'absolute', left: 820, top: 600, fontSize: 40, fontWeight: 800, color: '#fff' }}>“Tfiws rolyat…?” Listen again. And again.</div>
            </motion.div>
          </>
        );
      },
    },
    {
      caption: <>When you’re ready: <b>one recording</b> of you saying what you heard. It’s sent the moment you stop, and we reverse <b>your attempt</b> — will it sound like the real name?</>,
      Scene: ({ people }) => {
        const ps = fallbackPeople(people);
        return (
          <>
            <MockPhone person={ps[0]} x={140} y={40} scale={1.05}>
              <PhoneBtn y={60} h={90} colour={BC_COL.mint}>▶ Play it on the TV</PhoneBtn>
              <PhoneBtn y={180} h={90} colour={BC_COL.coral} selectedAt={1}>🎙️ Record my ONE attempt</PhoneBtn>
              <PhoneBtn y={300} h={90} selectedAt={2.4}>■ Stop · sent</PhoneBtn>
            </MockPhone>
            <div className="display" style={{ position: 'absolute', left: 820, top: 110, fontSize: 96, color: '#fff', textShadow: inkOutline(4, INK, 8) }}>ONE GO ONLY</div>
            <After delay={2.8}>
              <DemoWave x={820} y={260} w={900} colour={BC_COL.coral} />
              <div className="display" style={{ position: 'absolute', left: 820, top: 420, fontSize: 110, color: BC_COL.mint, textShadow: inkOutline(5, INK, 10) }}>🔁 REVERSED BACK</div>
              <div style={{ position: 'absolute', left: 820, top: 560, fontSize: 40, fontWeight: 800, color: '#fff' }}>Keep your answer to yourself until the room hears it!</div>
            </After>
          </>
        );
      },
    },
    {
      caption: <>Meanwhile <b>bets are open</b> for <b>20 seconds</b>: the other two predict <b>Correct</b> or <b>Incorrect</b> and stake <b>1–20</b> points. Right: <b>win</b> the stake. Wrong: <b>lose</b> it.</>,
      Scene: ({ people }) => {
        const ps = fallbackPeople(people);
        return (
          <>
            <div style={{ position: 'absolute', inset: 0, background: BC_COL.felt }} />
            <div className="display" style={{ position: 'absolute', left: 0, right: 0, top: 30, textAlign: 'center', fontSize: 110, color: BC_COL.gold, textShadow: inkOutline(5, INK, 10) }}>BETS ARE OPEN · 20</div>
            <MockPhone person={ps[1]} x={220} y={190} scale={0.95}>
              <PhoneBtn y={40} h={80} colour={BC_COL.mint} selectedAt={1}>✓ Correct</PhoneBtn>
              <PhoneBtn y={140} h={80} colour={BC_COL.gold} selectedAt={1.8}>15</PhoneBtn>
              <PhoneBtn y={240} h={80} selectedAt={2.6}>🔒 Lock bet</PhoneBtn>
            </MockPhone>
            <MockPhone person={ps[2]} x={1360} y={190} scale={0.95} delay={0.2}>
              <PhoneBtn y={40} h={80} colour={BC_COL.coral} selectedAt={1.3}>✗ Incorrect</PhoneBtn>
              <PhoneBtn y={140} h={80} colour={BC_COL.gold} selectedAt={2}>20</PhoneBtn>
              <PhoneBtn y={240} h={80} selectedAt={2.9}>🔒 Lock bet</PhoneBtn>
            </MockPhone>
            <After delay={3.4}>
              <div style={{ position: 'absolute', left: 700, top: 300, width: 520, textAlign: 'center' }}>
                <div className="display" style={{ fontSize: 60, color: '#fff', textShadow: inkOutline(3, INK, 6) }}>RIGHT</div>
                <div className="display" style={{ fontSize: 120, color: BC_COL.gold, textShadow: inkOutline(5, INK, 10) }}>+15</div>
                <div className="display" style={{ fontSize: 60, color: '#fff', textShadow: inkOutline(3, INK, 6) }}>WRONG</div>
                <div className="display" style={{ fontSize: 120, color: BC_COL.coral, textShadow: inkOutline(5, INK, 10) }}>−20</div>
              </div>
            </After>
          </>
        );
      },
    },
    {
      caption: <>Bets closed? The room hears your reconstruction — then <b>one answer</b>. Name it and score <b>10 points</b>. (Bets are championship points only.)</>,
      Scene: ({ people }) => {
        const ps = fallbackPeople(people);
        return (
          <>
            <MiniTv x={140} y={40} w={900} h={460} bg={BC_COL.bg}>
              <div className="display" style={{ position: 'absolute', left: 0, right: 0, top: 40, textAlign: 'center', fontSize: 64, color: BC_COL.yellow }}>THE RECONSTRUCTION</div>
              <DemoWave x={90} y={170} w={720} />
            </MiniTv>
            <After delay={2}>
              <motion.div initial={{ scale: 2, opacity: 0, rotate: -8 }} animate={{ scale: 1, opacity: 1, rotate: -3 }} transition={spring.slam} className="display" style={{ position: 'absolute', left: 1120, top: 100, fontSize: 90, background: CREAM, border: `8px solid ${INK}`, boxShadow: `12px 12px 0 ${INK}`, padding: '10px 30px 18px' }}>TAYLOR SWIFT</motion.div>
              <Mark ok x={1160} y={320} />
              <PointsPop value={10} x={1400} y={330} delay={0.4} size={130} />
              <div style={{ position: 'absolute', left: 1120, top: 520, fontSize: 36, fontWeight: 800, color: '#fff' }}>{ps[0].name} names it!</div>
            </After>
          </>
        );
      },
    },
  ],
};

// ---------------------------------------------------------------- Perfect Timing (final game, 10 Dec)
// Teaches only the stopwatch. The reaction test and Act II ("Let's up the odds") stay a surprise.
const PTC = { board: '#15171c', face: '#f5ecd7', yellow: '#ffd23f', orange: '#ff5a1f', green: '#2fd27a', red: '#e8352c' };
const DemoWatch = ({ x, y, size = 300, sec, label, colour }: { x: number; y: number; size?: number; sec: number; label: string; colour: string }) => (
  <div style={{ position: 'absolute', left: x, top: y, width: size, textAlign: 'center' }}>
    <svg width={size} height={size} viewBox="0 0 200 200" aria-hidden>
      <rect x={86} y={0} width={28} height={16} rx={4} fill={PTC.orange} stroke={INK} strokeWidth={4} />
      <circle cx={100} cy={110} r={86} fill={colourOfId(colour).hex} stroke={INK} strokeWidth={5} />
      <circle cx={100} cy={110} r={72} fill={PTC.face} stroke={INK} strokeWidth={4} />
      <motion.line x1={100} y1={110} x2={100} y2={48} stroke={INK} strokeWidth={6} strokeLinecap="round" initial={{ rotate: 0 }} animate={{ rotate: (sec / 4) * 360 }} transition={{ duration: 1.6, ease: 'easeOut', delay: 0.4 }} style={{ originX: '100px', originY: '110px' }} />
      <circle cx={100} cy={110} r={8} fill={PTC.orange} stroke={INK} strokeWidth={3} />
    </svg>
    <div className="display" style={{ fontSize: 56, background: INK, color: PTC.yellow, display: 'inline-block', padding: '0 16px 4px' }}>{label}</div>
  </div>
);
const pt: GameDemo = {
  motif: '⏱',
  tagline: 'Trust your own sense of time.',
  steps: [
    {
      caption: <>A <b>target time</b> is announced. Start your <b>hidden stopwatch</b> on your phone whenever you feel ready.</>,
      Scene: ({ people }) => {
        const ps = fallbackPeople(people);
        return (
          <>
            <MiniTv x={120} y={60} w={760} h={420} bg={PTC.board}>
              <div className="display" style={{ position: 'absolute', left: 0, right: 0, top: 40, textAlign: 'center', fontSize: 50, color: PTC.yellow }}>YOUR TARGET</div>
              <div className="display" style={{ position: 'absolute', left: 0, right: 0, top: 110, textAlign: 'center', fontSize: 170, color: PTC.face, textShadow: inkOutline(5, INK, 10) }}>3 SECS</div>
            </MiniTv>
            <MockPhone person={ps[0]} x={1150} y={40} scale={1.05}>
              <div style={{ position: 'absolute', left: 0, right: 0, top: 26, textAlign: 'center', fontSize: 24, fontWeight: 800 }}>TARGET 3 S</div>
              <motion.div initial={{ background: PTC.green }} animate={{ background: [PTC.green, PTC.green, PTC.red] }} transition={{ delay: 1.6, duration: 0.2, times: [0, 0.5, 1] }} className="display" style={{ position: 'absolute', left: 36, top: 110, width: 200, height: 200, borderRadius: '50%', border: `8px solid ${INK}`, display: 'grid', placeItems: 'center', fontSize: 46, color: INK }}>
                <motion.span initial={{ opacity: 1 }} animate={{ opacity: [1, 1, 0] }} transition={{ delay: 1.6, duration: 0.2 }}>START</motion.span>
              </motion.div>
            </MockPhone>
            <Tap x={1290} y={290} delay={1.1} />
          </>
        );
      },
    },
    {
      caption: <>It runs until <b>you</b> stop it. You <b>never see the time</b> — count it in your head, then press <b>Stop</b>.</>,
      Scene: ({ people }) => {
        const ps = fallbackPeople(people);
        return (
          <>
            <MockPhone person={ps[1]} x={240} y={40} scale={1.05}>
              <div style={{ position: 'absolute', left: 0, right: 0, top: 30, textAlign: 'center', fontSize: 22, fontWeight: 800 }}>RUNNING — COUNT IN YOUR HEAD</div>
              <motion.div className="display" initial={{ scale: 1 }} animate={{ scale: [1, 0.88, 1] }} transition={{ delay: 2.4, duration: 0.3 }} style={{ position: 'absolute', left: 36, top: 120, width: 200, height: 200, borderRadius: '50%', border: `8px solid ${INK}`, background: PTC.red, color: '#fff', display: 'grid', placeItems: 'center', fontSize: 52 }}>STOP</motion.div>
            </MockPhone>
            <Tap x={380} y={300} delay={1.9} />
            <After delay={0.6}>
              <div className="display" style={{ position: 'absolute', left: 860, top: 140, fontSize: 200, color: PTC.face, textShadow: inkOutline(6, INK, 12) }}>?.??</div>
              <div className="serif" style={{ position: 'absolute', left: 870, top: 400, fontSize: 64, color: PTC.yellow }}>“One elephant, two elephant…”</div>
            </After>
          </>
        );
      },
    },
    {
      caption: <>Stopped too early? <b>Resume</b> — it <b>adds</b> to the time you already have. There’s <b>no reset</b> and no going back.</>,
      Scene: () => (
        <>
          <div style={{ position: 'absolute', left: 160, top: 170, width: 1600, height: 130, background: PTC.face, border: `8px solid ${INK}`, boxShadow: `12px 12px 0 ${INK}` }}>
            <motion.div initial={{ width: 0 }} animate={{ width: 860 }} transition={{ duration: 1.2, delay: 0.3 }} style={{ position: 'absolute', left: 0, top: 0, bottom: 0, background: PTC.orange, borderRight: `8px solid ${INK}` }} />
            <motion.div initial={{ width: 0 }} animate={{ width: 520 }} transition={{ duration: 0.8, delay: 2.4 }} style={{ position: 'absolute', left: 868, top: 0, bottom: 0, background: PTC.yellow, borderRight: `8px solid ${INK}` }} />
          </div>
          <After delay={1.5}><div className="display" style={{ position: 'absolute', left: 520, top: 340, fontSize: 64, color: PTC.face }}>STOP · 1.9 s</div></After>
          <After delay={3.2}><div className="display" style={{ position: 'absolute', left: 1090, top: 340, fontSize: 64, color: PTC.yellow }}>+ RESUME · 1.1 s</div></After>
          <After delay={4}>
            <div className="display" style={{ position: 'absolute', left: 0, right: 0, top: 480, textAlign: 'center', fontSize: 120, color: PTC.face, textShadow: inkOutline(5, INK, 10) }}>= 3.0 SECONDS</div>
            <div className="serif" style={{ position: 'absolute', left: 0, right: 0, top: 640, textAlign: 'center', fontSize: 56, color: PTC.yellow }}>Second-guess yourself at your peril.</div>
          </After>
        </>
      ),
    },
    {
      caption: <>Happy? <b>Lock it in.</b> When everyone has locked, the stopwatches come to life on the TV. <b>Closest wins</b> — early or late counts the same.</>,
      Scene: ({ people }) => {
        const ps = fallbackPeople(people);
        return (
          <>
            <DemoWatch x={160} y={110} sec={2.87} label="2.87" colour={ps[0].colour} />
            <DemoWatch x={810} y={110} sec={3.42} label="3.42" colour={ps[1].colour} />
            <DemoWatch x={1460} y={110} sec={3.61} label="3.61" colour={ps[2].colour} />
            <After delay={2}>
              <Chip text={ps[0].name} colour={ps[0].colour} x={190} y={520} size={48} />
              <div className="display" style={{ position: 'absolute', left: 190, top: 610, fontSize: 52, color: PTC.green }}>0.13 EARLY ✓</div>
              <div className="display" style={{ position: 'absolute', left: 840, top: 610, fontSize: 52, color: PTC.face }}>0.42 LATE</div>
              <div className="display" style={{ position: 'absolute', left: 1490, top: 610, fontSize: 52, color: PTC.face }}>0.61 LATE</div>
              <PointsPop value={10} x={420} y={60} delay={0.5} size={130} />
            </After>
          </>
        );
      },
    },
    {
      // Final amendment §5 — Beat the Host.
      caption: <><b>Beat the Host!</b> The Host plays every challenge too, but <b>his score doesn’t count</b>. He’s just the time to beat: <b>anyone who beats him gets +5</b> on top. Closest still wins the points.</>,
      Scene: ({ people }) => {
        const ps = fallbackPeople(people);
        const rows: [string, string, string, boolean][] = [[ps[0].name, '1.10 s', '0.10', true], [ps[1].name, '0.80 s', '0.20', true], [ps[2].name, '1.40 s', '0.40', false]];
        return (
          <>
            <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring.pop} className="display" style={{ position: 'absolute', left: 560, top: 40, width: 800, textAlign: 'center', fontSize: 60, background: INK, color: HOST_COLOUR.hex, border: `7px dashed ${HOST_COLOUR.hex}`, padding: '6px 0 12px', textTransform: 'uppercase' }}>
              The Host · 1.25 s · 0.25 off
            </motion.div>
            {rows.map(([name, t, d, beat], i) => (
              <After key={name} delay={0.8 + i * 0.5}>
                <div className="display" style={{ position: 'absolute', left: 260, top: 230 + i * 150, fontSize: 64, color: PTC.face, textShadow: inkOutline(3, INK, 6), textTransform: 'uppercase' }}>{name} · {t} · {d} off</div>
                {beat && (
                  <motion.div initial={{ scale: 2.4, opacity: 0, rotate: -16 }} animate={{ scale: 1, opacity: 1, rotate: -6 }} transition={{ ...spring.slam, delay: 1 }} className="display" style={{ position: 'absolute', left: 1250, top: 220 + i * 150, fontSize: 52, background: HOST_COLOUR.hex, color: HOST_COLOUR.ink, border: `6px solid ${INK}`, boxShadow: `8px 8px 0 ${INK}`, padding: '2px 16px 8px', textTransform: 'uppercase' }}>
                    🎯 Beat the Host +5
                  </motion.div>
                )}
              </After>
            ))}
          </>
        );
      },
    },
  ],
};

// ---------------------------------------------------------------- Outlasted (final game, 10 Dec)
// Dummy categories only ("Name a planet", "Rock or Paper") — never the real bank.
const OLC = { bg: '#121417', bone: '#efe6d2', orange: '#ff6a13', safe: '#2fbf71', out: '#e23b2e', violet: '#9b5de5' };
const Plate = ({ x, y, text, colour = OLC.bone, delay = 0, ink = INK }: { x: number; y: number; text: string; colour?: string; delay?: number; ink?: string }) => (
  <motion.div initial={{ rotateX: 90, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} transition={{ ...spring.pop, delay }} className="display" style={{ position: 'absolute', left: x, top: y, width: 330, textAlign: 'center', fontSize: 56, background: colour, color: ink, border: `6px solid ${INK}`, boxShadow: `8px 8px 0 ${INK}`, padding: '4px 0 10px' }}>
    {text}
  </motion.div>
);
const ol: GameDemo = {
  motif: '✕',
  tagline: 'Don’t say what the Host says.',
  steps: [
    {
      caption: <>Everyone gets the <b>same category</b> — <b>including the Host</b>. Type your answer privately and lock it in.</>,
      Scene: ({ people }) => {
        const ps = fallbackPeople(people);
        return (
          <>
            <div className="display" style={{ position: 'absolute', left: 0, right: 0, top: 30, textAlign: 'center', fontSize: 96, color: OLC.bone, textShadow: inkOutline(4, INK, 8) }}>NAME A PLANET</div>
            {ps.map((p, i) => (
              <MockPhone key={p.name} person={p} x={110 + i * 420} y={180} scale={0.85} delay={0.2 * i}>
                <div className="display" style={{ position: 'absolute', left: 20, right: 20, top: 60, height: 70, background: CREAM, border: `5px solid ${INK}`, borderRadius: 12, display: 'grid', placeItems: 'center', fontSize: 36 }}>
                  <Typewriter text={['MARS', 'VENUS', 'SATURN'][i]} delay={0.8 + i * 0.3} cps={8} />
                </div>
                <PhoneBtn y={170} h={80} colour={OLC.orange} selectedAt={2 + i * 0.3}>🔒 Lock in</PhoneBtn>
              </MockPhone>
            ))}
            <MiniTv x={1380} y={200} w={420} h={420} bg={OLC.bg} delay={0.6}>
              <div className="display" style={{ position: 'absolute', left: 0, right: 0, top: 40, textAlign: 'center', fontSize: 40, color: OLC.orange }}>THE HOST</div>
              <div className="display" style={{ position: 'absolute', left: 30, right: 30, top: 130, textAlign: 'center', fontSize: 64, background: OLC.bone, border: `5px solid ${INK}` }}>🔒 ?</div>
              <div style={{ position: 'absolute', left: 0, right: 0, top: 260, textAlign: 'center', fontSize: 26, fontWeight: 800, color: OLC.bone }}>answers too — secretly</div>
            </MiniTv>
          </>
        );
      },
    },
    {
      caption: <>Your answers appear first, then the Host’s. <b>Said the same thing as the Host? You’re out.</b> Different? <b>Safe — +5.</b></>,
      Scene: ({ people }) => {
        const ps = fallbackPeople(people);
        return (
          <>
            {ps.map((p, i) => (
              <div key={p.name}>
                <Chip text={p.name} colour={p.colour} x={130 + i * 430} y={90} size={50} />
                <Plate x={110 + i * 430} y={200} text={['MARS', 'VENUS', 'SATURN'][i]} delay={0.3} />
                <After delay={2.4}>
                  <div className="display" style={{ position: 'absolute', left: 150 + i * 430, top: 330, fontSize: 70, color: '#fff', background: i === 0 ? OLC.out : OLC.safe, border: `6px solid ${INK}`, padding: '0 20px 8px', transform: 'rotate(-6deg)' }}>{i === 0 ? 'OUT' : 'SAFE +5'}</div>
                </After>
              </div>
            ))}
            <After delay={1.4}>
              <div className="display" style={{ position: 'absolute', left: 1440, top: 90, fontSize: 50, color: OLC.orange }}>THE HOST</div>
              <Plate x={1400} y={200} text="MARS" colour={OLC.orange} />
            </After>
          </>
        );
      },
    },
    {
      caption: <>Two <b>Easy</b>, two <b>Medium</b>, two <b>Hard</b>, two <b>Brutal</b> — fewer answers every time. Still standing after that? <b>Sudden Death 50/50s</b>.</>,
      Scene: () => (
        <>
          {(['EASY', 'EASY', 'MEDIUM', 'MEDIUM', 'HARD', 'HARD', 'BRUTAL', 'BRUTAL', '50/50'] as const).map((l, i) => (
            <motion.div key={i} initial={{ y: 200, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring.soft, delay: 0.15 * i }} className="display" style={{ position: 'absolute', left: 90 + i * 196, bottom: 120, width: 176, height: 120 + i * 50, background: ['#2fbf71', '#2fbf71', '#f5b700', '#f5b700', '#ff6a13', '#ff6a13', '#e23b2e', '#e23b2e', OLC.violet][i], border: `6px solid ${INK}`, color: i >= 6 ? '#fff' : INK, display: 'grid', placeItems: 'end center', paddingBottom: 12, fontSize: 30 }}>{l}</motion.div>
          ))}
          <After delay={2}>
            <div className="display" style={{ position: 'absolute', left: 0, right: 0, top: 40, textAlign: 'center', fontSize: 86, color: OLC.bone, textShadow: inkOutline(4, INK, 8) }}>ROCK <span style={{ color: OLC.violet }}>or</span> PAPER?</div>
          </After>
        </>
      ),
    },
    {
      caption: <>Last one standing wins the heat: <b>+20</b>. Everybody out at once? <b>TOTAL WIPEOUT</b> — you all come back, straight to Sudden Death, and the bonus drops to <b>10</b>. Four heats.</>,
      Scene: ({ people }) => {
        const p = fallbackPeople(people)[2];
        return (
          <>
            <motion.div initial={{ x: -700 }} animate={{ x: 0 }} transition={{ ...spring.slam, delay: 0.3 }} style={{ position: 'absolute', left: 140, top: 130, width: 760, height: 440, background: OLC.orange, border: `9px solid ${INK}`, boxShadow: `14px 14px 0 ${INK}`, textAlign: 'center' }}>
              <div className="display" style={{ fontSize: 90, marginTop: 50, color: INK }}>{p.name.toUpperCase()}</div>
              <div className="display" style={{ fontSize: 70, color: INK }}>OUTLASTED THEM</div>
              <div className="display" style={{ fontSize: 130, color: '#fff', textShadow: inkOutline(5, INK, 10) }}>+20</div>
            </motion.div>
            <motion.div initial={{ x: 700 }} animate={{ x: 0 }} transition={{ ...spring.slam, delay: 1.3 }} style={{ position: 'absolute', left: 1020, top: 130, width: 760, height: 440, background: OLC.out, border: `9px solid ${INK}`, boxShadow: `14px 14px 0 ${INK}`, textAlign: 'center' }}>
              <div className="display" style={{ fontSize: 100, marginTop: 60, color: '#fff', textShadow: inkOutline(4, INK, 8) }}>TOTAL WIPEOUT</div>
              <div className="display" style={{ fontSize: 56, color: '#fff' }}>→ SUDDEN DEATH</div>
              <div className="display" style={{ fontSize: 90, color: '#fff', textShadow: inkOutline(4, INK, 8) }}>BONUS 10</div>
            </motion.div>
          </>
        );
      },
    },
  ],
};

export const GAME_DEMOS: Record<string, GameDemo> = {
  'big-fat-quiz': bfq,
  'bullshit-or-britain': bob,
  'out-of-order': ooo,
  'shot-in-the-dark': sitd,
  'the-connection': conn,
  'name-that-tune': ntt,
  'finish-that-lyric': ftl,
  'specialist-round': spec,
  'blind-bet': bb,
  'back-chat': bc,
  'perfect-timing': pt,
  outlasted: ol,
};

export type { DemoProps };
