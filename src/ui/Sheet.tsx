import { type JSX, onMount } from 'solid-js';
import { reduced } from './motion.tsx';

/** A panel that rises from the bottom of a phone. Its content is given the way to close it. */
export function Sheet(props: { label: string; onClose: () => void; children: (leave: () => void) => JSX.Element }) {
  let dialog!: HTMLDialogElement;
  onMount(() => dialog.showModal());
  // It leaves the way it came, then closes.
  let leaving = false;
  const leave = async () => {
    if (leaving) return;
    leaving = true;
    if (!reduced()) {
      dialog.classList.add('leaving');
      await dialog.animate([{}, { translate: '0 100%' }], { duration: 200, easing: 'ease-in', fill: 'forwards' }).finished;
    }
    dialog.close();
  };
  return (
    <dialog class="sheet" ref={dialog} aria-label={props.label} onClose={props.onClose}
      onCancel={(e) => { e.preventDefault(); void leave(); }}
      onClick={(e) => { if (e.target === dialog) void leave(); }}>
      {props.children(leave)}
    </dialog>
  );
}
