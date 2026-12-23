import { For, Show } from 'solid-js';
import { Icon } from '../../ui/Icon.tsx';
import { lang, t } from '../../ui/i18n.ts';
import { Menu } from '../../ui/Menu.tsx';
import { Segments } from '../../ui/Segments.tsx';
import { type Plan, plans } from './plans.ts';

export interface FilterState {
  /** days without classes */
  off: number[];
  /** earliest start in minutes, 0 for any */
  before: number;
  noExamClash?: boolean;
}

export const noFilters: FilterState = { off: [], before: 0 };
/** How many preferences are set. */
export const active = (filters: FilterState) => Number(filters.off.length > 0) + Number(filters.before > 0) + Number(!!filters.noExamClash);

/** What a good week looks like to this student. A drawer over the week, so its effect is in sight. */
export function Preferences(props: {
  id: string;
  open: boolean;
  value: FilterState;
  onChange: (value: FilterState) => void;
  plan?: Plan;
  onPlan: (id: string) => void;
}) {
  const set = (part: Partial<FilterState>) => props.onChange({ ...props.value, ...part });
  const toggle = (day: number) =>
    set({ off: props.value.off.includes(day) ? props.value.off.filter((d) => d !== day) : [...props.value.off, day] });

  // The newest plan is the one to use from its year on; the others ended when the next began.
  const years = (plan: Plan) => (plan.from === 2024 ? t().from2024 : plan.from === 2023 ? '2023' : '2018–2022');

  return (
    <section class="drawer" classList={{ open: props.open }} id={props.id} aria-label={t().preferences} inert={!props.open}>
      <div class="preferences">
        <div class="wish">
          <p>{t().daysOff}</p>
          <div class="segments" role="group" aria-label={t().daysOff}>
            <For each={[0, 1, 2, 3, 4]}>
              {(day) => <button aria-pressed={props.value.off.includes(day)} onClick={() => toggle(day)}>{t().day[day]}</button>}
            </For>
          </div>
        </div>
        <div class="wish">
          <p>{t().earliest}</p>
          <Segments label={t().earliest} value={props.value.before}
            options={[[0, t().any], [540, '09:00'], [600, '10:00'], [720, '12:00']]}
            onChange={(before) => set({ before })} />
        </div>
        <div class="wish plan">
          <Show when={props.plan} fallback={<p>{t().plan}</p>}>
            {(plan) => (
              <p><a href={plan().pdf} target="_blank" rel="noreferrer" title={t().viewPlan}>{t().plan}<Icon name="out" /></a></p>
            )}
          </Show>
          <Menu end label={t().plan} value={props.plan?.id ?? ''} onChange={props.onPlan}
            options={[['', t().noPlan], ...plans.map((plan): [string, string] => [plan.id, `${plan.name[lang()]} ${years(plan)}`])]} />
        </div>
        <button class="wish toggle" role="switch" aria-checked={!!props.value.noExamClash}
          onClick={() => set({ noExamClash: !props.value.noExamClash })}>
          <span>{t().exams}</span>
          <i class="switch" />
        </button>
      </div>
    </section>
  );
}
