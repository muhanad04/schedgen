import { createSignal } from 'solid-js';
import { Icon } from '../../ui/Icon.tsx';
import { t } from '../../ui/i18n.ts';
import { Menu } from '../../ui/Menu.tsx';
import type { Timetable } from './context.ts';

/** Taking the timetable away: the section numbers for registration, or a PDF. */
export function Actions(props: {
  chosen: Timetable;
  /** How many timetables can be exported, and whether that is all there are. */
  count: number;
  complete: boolean;
  onExport: (count: number) => void;
  /** The PDF is about to be wanted. */
  onReady: () => void;
}) {
  const [copied, setCopied] = createSignal(false);
  let timer: ReturnType<typeof setTimeout>;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(props.chosen.map((o) => `${o.code} ${o.sections[0][0]}`).join('\n'));
      setCopied(true);
      clearTimeout(timer);
      timer = setTimeout(() => setCopied(false), 1800);
    } catch {
      // The numbers stay selectable when the clipboard is unavailable.
    }
  };
  return (
    <div class="actions" onPointerEnter={() => props.onReady()} onFocusIn={() => props.onReady()}>
      <button class="primary copy" classList={{ done: copied() }} onClick={copy}>
        <span class="turn"><Icon name="copy" /><Icon name="tick" /></span>
        {/* Both labels hold their place, so the button keeps its width. */}
        <span class="either"><span aria-hidden={copied()}>{t().copy}</span><span aria-hidden={!copied()}>{t().copied}</span></span>
        <span class="sr" role="status">{copied() ? t().copied : ''}</span>
      </button>
      <Menu end up label={t().exportPdf} action={t().exportPdf} onChange={props.onExport}
        options={[[1, t().thisOne],
          ...(props.count > 10 ? [[10, t().first('10')] as [number, string]] : []),
          ...(props.count > 1 ? [[props.count, (props.complete ? t().every : t().first)(props.count.toLocaleString('en'))] as [number, string]] : [])]} />
    </div>
  );
}
