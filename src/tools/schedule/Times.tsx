import { For } from 'solid-js';
import type { Section } from '../../lib/data.ts';
import { t } from '../../ui/i18n.ts';
import { times } from './model.ts';

/** When a section meets, one line per time. */
export const Times = (props: { section: Section }) => (
  <For each={times(props.section)}>
    {([time, days]) => (
      <span class="when">
        {days.map((d) => t().day[d]).join(' ')} <bdi dir="ltr">{time}</bdi>
      </span>
    )}
  </For>
);
