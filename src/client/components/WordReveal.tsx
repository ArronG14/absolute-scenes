import { motion } from 'motion/react';
import { splitWords, visibleWords, type RevealTimeline } from '../../shared/reveal';
import { spring } from '../design/motion';
import { useServerNow, type ShowClient } from '../net/client';

/** Picks a font size so long questions still fit the broadcast canvas. */
export function questionFontSize(text: string, scale = 1): number {
  const n = text.length;
  const px = n < 50 ? 104 : n < 90 ? 88 : n < 130 ? 76 : n < 180 ? 64 : n < 240 ? 54 : 46;
  return Math.round(px * scale);
}

/**
 * Word-by-word reveal driven by the server timeline. All words are laid out
 * from the start (hidden ones are invisible) so the text never reflows.
 */
export function WordReveal({
  client,
  text,
  reveal,
  fontSize,
  color = 'var(--ink)',
}: {
  client: ShowClient;
  text: string;
  reveal: RevealTimeline;
  fontSize?: number;
  color?: string;
}) {
  const now = useServerNow(client);
  const words = splitWords(text);
  const shown = visibleWords(reveal, now);
  const size = fontSize ?? questionFontSize(text);
  return (
    <p
      data-testid="question-text"
      data-visible-words={shown}
      className="display"
      style={{ fontSize: size, lineHeight: 1.04, margin: 0, color, fontStretch: '85%', fontWeight: 760, textWrap: 'balance' }}
    >
      {words.map((w, i) => [
        i > 0 ? ' ' : null,
        <motion.span
          key={i}
          initial={false}
          animate={i < shown ? { opacity: 1, y: 0, rotate: 0 } : { opacity: 0, y: size * 0.3, rotate: -3 }}
          transition={spring.pop}
          style={{ display: 'inline-block', transformOrigin: 'bottom left' }}
        >
          {w}
        </motion.span>,
      ])}
    </p>
  );
}
