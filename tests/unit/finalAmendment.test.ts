import { describe, expect, it } from 'vitest';
import { harness } from './helpers';
import { CONTESTANT_COLOURS, HOST_COLOUR, colourById } from '../../src/shared/palette';
import { OL } from '../../src/client/games/outlasted/OlTv';
import { playerAction } from '../../src/engine/show';

/** Final production amendments (11 Dec, docs/28-final-production-amendments.md) §1–2. */
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort();
  return (y + 0.05) / (x + 0.05);
};

describe('§1 the Host profile', () => {
  it('his colour is electric turquoise from his logo (#00DCC0); Outlasted keeps its own orange accent', () => {
    expect(HOST_COLOUR.hex.toLowerCase()).toBe('#00dcc0');
    expect(colourById('host')).toBe(HOST_COLOUR);
    expect(OL.orange).toBe('#ff6a13');
  });

  it('is automatic: name, display name, theme, representing, colour — only the photo is his to add; it persists', () => {
    const h = harness();
    const p = () => h.view({ role: 'host' }).social.hostProfile;
    expect(p()).toEqual({ actualName: 'Arron Gill', displayName: 'The Host', theme: 'Calculated Chaos', representing: 'Jamaica', colour: 'host', portrait: null });
    expect(() => h.host({ type: 'show.hostPhoto', portrait: '/portraits/live/alise-abcdef123456.jpg' } as never)).toThrow(/did not upload/);
    expect(() => h.host({ type: 'show.hostPhoto', portrait: 'https://evil.example/x.jpg' } as never)).toThrow(/did not upload/);
    h.host({ type: 'show.hostPhoto', portrait: '/portraits/live/host-abcdef123456.jpg' } as never);
    expect(p().portrait).toBe('/portraits/live/host-abcdef123456.jpg');
    h.state = JSON.parse(JSON.stringify(h.state)); // a restart keeps it
    expect(p().portrait).toBe('/portraits/live/host-abcdef123456.jpg');
    // It reaches the TV (production media) and the phones.
    expect(h.view({ role: 'tv' }).production.media.hostPortrait).toBe('/portraits/live/host-abcdef123456.jpg');
  });

  it('a complete profile never makes him a contestant: no seat, no standings, no ledger', () => {
    const h = harness();
    h.host({ type: 'show.hostPhoto', portrait: '/portraits/live/host-abcdef123456.jpg' } as never);
    expect(h.state.contestants.some((c) => c.id === 'host')).toBe(false);
    expect(Object.keys(h.view({ role: 'host' }).totals)).not.toContain('host');
  });
});

describe('§2 the contestant palette', () => {
  it('twelve distinct, legible colours; the Host’s orange is never offered', () => {
    expect(CONTESTANT_COLOURS).toHaveLength(12);
    expect(new Set(CONTESTANT_COLOURS.map((c) => c.id)).size).toBe(12);
    expect(new Set(CONTESTANT_COLOURS.map((c) => c.hex.toLowerCase())).size).toBe(12);
    expect(CONTESTANT_COLOURS.some((c) => c.id === HOST_COLOUR.id || c.hex.toLowerCase() === HOST_COLOUR.hex.toLowerCase())).toBe(false);
    for (const c of [...CONTESTANT_COLOURS, HOST_COLOUR]) expect(contrast(c.hex, c.ink), c.name).toBeGreaterThanOrEqual(4.5);
  });

  it('saved profiles still resolve (original ids kept; retired Tangerine still renders)', () => {
    for (const id of ['tomato', 'cobalt', 'sunflower', 'mint', 'bubblegum', 'teal', 'plum']) expect(colourById(id).id).toBe(id);
    expect(colourById('tangerine').id).toBe('tangerine');
  });

  it('registration refuses the Host’s colour, a retired colour and a taken colour', () => {
    const h = harness();
    h.join('Alice', 'tomato');
    expect(() => h.join('Bob', 'host')).toThrow(/reserved for the Host/);
    expect(() => h.join('Bob', 'tangerine')).toThrow(/Pick a colour/);
    expect(() => h.join('Bob', 'tomato')).toThrow(/taken/);
    void playerAction;
  });
});

describe('§1 the Host’s monogram', () => {
  it('placeholders use his actual initials (AG), never "TH" from "The Host" — on every screen', () => {
    const h = harness();
    expect(h.view({ role: 'host' }).social.hostInitials).toBe('AG');
    expect(h.view({ role: 'tv' }).social.hostInitials).toBe('AG');
  });
});
