import { For } from 'solid-js';
import { t } from '../../ui/i18n.ts';
import { Segments } from '../../ui/Segments.tsx';

export interface FilterState {
  /** days without classes */
  off: number[];
  /** earliest start in minutes, 0 for any */
  before: number;
  noExamClash?: boolean;
}

export function Preferences(props: { value: FilterState; onChange: (value: FilterState) => void }) {
  const set = (part: Partial<FilterState>) => props.onChange({ ...props.value, ...part });
  const toggle = (day: number) =>
    set({ off: props.value.off.includes(day) ? props.value.off.filter((d) => d !== day) : [...props.value.off, day] });

  return (
    <section class="preferences" aria-label={t().preferences}>
      <p>{t().daysOff}</p>
      <div class="segments" role="group" aria-label={t().daysOff}>
        <For each={[0, 1, 2, 3, 4]}>
          {(day) => (
            <button aria-pressed={props.value.off.includes(day)} onClick={() => toggle(day)}>{t().day[day]}</button>
          )}
        </For>
      </div>
      <p>{t().earliest}</p>
      <Segments label={t().earliest} value={props.value.before}
        options={[[0, t().any], [540, '09:00'], [600, '10:00'], [720, '12:00']]}
        onChange={(before) => set({ before })} />
      <button class="toggle" role="switch" aria-checked={!!props.value.noExamClash}
        onClick={() => set({ noExamClash: !props.value.noExamClash })}>
        {t().exams}
        <i class="switch" />
      </button>
    </section>
  );
}
