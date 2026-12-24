// Movement that CSS transitions cannot do alone: things leaving the page, and lists closing up.
// Everything else moves with plain transitions. Reduced motion skips all of it.
import { createListTransition } from '@solid-primitives/transition-group';
import { children, type JSX } from 'solid-js';

const still = matchMedia('(prefers-reduced-motion: reduce)');
export const reduced = () => still.matches;

// The same curves as in app.css.
const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name);

const moving = new WeakMap<Element, Animation>();

/**
 * Children arrive and leave with the given keyframes. With `move`, the ones that stay glide to
 * their new place, starting from wherever they are at that moment. Leaving takes half of `ms`.
 */
export function Flow(props: { children: JSX.Element; from: Keyframe; to?: Keyframe; move?: boolean; ms?: number }) {
  const resolved = children(() => props.children);
  const kept = createListTransition(() => resolved.toArray().filter((el): el is HTMLElement => el instanceof HTMLElement), {
    exitMethod: 'keep-index',
    onChange({ added, removed, unchanged, finishRemoved }) {
      if (still.matches) return finishRemoved(removed);
      for (const el of added) queueMicrotask(() => el.animate([props.from, {}], { duration: props.ms ?? 320, easing: css('--arrive') }));

      const before = props.move ? unchanged.map((el) => [el, el.getBoundingClientRect()] as const) : [];
      if (props.move) {
        for (const el of removed) Object.assign(el.style, { position: 'absolute', top: `${el.offsetTop}px`, width: `${el.offsetWidth}px` });
      }
      for (const el of removed) {
        el.inert = true;
        el.animate([{}, props.to ?? props.from], { duration: (props.ms ?? 320) / 2, easing: 'ease-out', fill: 'forwards' })
          .finished.then(() => finishRemoved([el]), () => finishRemoved([el]));
      }
      queueMicrotask(() => {
        for (const [el, old] of before) {
          moving.get(el)?.cancel();
          const now = el.getBoundingClientRect();
          const [x, y] = [old.x - now.x, old.y - now.y];
          if (x || y) moving.set(el, el.animate([{ translate: `${x}px ${y}px` }, {}], { duration: 420, easing: css('--glide') }));
        }
      });
    },
  });
  return <>{kept()}</>;
}
