import type { GrownUpCorner } from '@shared/grownup';
import { playStage } from '@shared/sort';
import { note } from '@shared/sound';

interface Hooks {
  corner: GrownUpCorner;
  back(): void;
  finish?(): void;
  next(): void;
}

export function playScreen(root: HTMLElement, count: number, hooks: Hooks): () => void {
  const stage = playStage(root, {
    className: 'sky',
    back: hooks.back,
    tools: [hooks.corner.gear()],
    confetti: { glyphs: ['⭐', '✨'] },
  });
  let lit = 0;
  for (let i = 0; i < count; i++) {
    const star = document.createElement('button');
    star.className = 'star';
    star.setAttribute('aria-label', 'Star ' + (i + 1));
    star.textContent = '☆';
    star.addEventListener('click', () => {
      star.disabled = true;
      star.textContent = '★';
      stage.sparkleAt(star);
      note({ from: 330 + 80 * lit });
      if (++lit !== count) return;
      hooks.finish?.();
      const art = document.createElement('strong');
      art.textContent = String(count);
      stage.end({ art, text: 'How many stars did you light?' }, hooks.next);
    });
    stage.stage.append(star);
  }
  return stage.leave;
}
