import { onCleanup } from 'solid-js';

/** One line about what just happened, with a way back. Goes away by itself, but not while in use. */
export function Toast(props: { text: string; action: string; onAction: () => void; onDone: () => void }) {
  let timer: ReturnType<typeof setTimeout>;
  const wait = () => { clearTimeout(timer); timer = setTimeout(props.onDone, 8000); };
  const hold = () => clearTimeout(timer);
  wait();
  onCleanup(hold);
  return (
    <div class="toast" onPointerEnter={hold} onPointerLeave={wait} onFocusIn={hold} onFocusOut={wait}>
      <span role="status">{props.text}</span>
      <button onClick={props.onAction}>{props.action}</button>
    </div>
  );
}
