import NumberFlow from 'number-flow';
import { createEffect } from 'solid-js';

/** A number whose digits roll to the new value. Hidden from screen readers: say it in words nearby. */
export function Count(props: { value: number; suffix?: string }) {
  const element = new NumberFlow();
  element.setAttribute('aria-hidden', 'true');
  // Western digits with thousands separators, as everywhere on the page.
  element.locales = 'en';
  const timing = { duration: 420, easing: 'cubic-bezier(.2, 0, 0, 1)' };
  Object.assign(element, { transformTiming: timing, spinTiming: timing, opacityTiming: { duration: 200, easing: 'ease-out' } });
  createEffect(() => {
    element.numberSuffix = props.suffix;
    element.update(props.value);
  });
  return element;
}
