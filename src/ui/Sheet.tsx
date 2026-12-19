import { type JSX, onMount } from 'solid-js';

/** A panel over the page: from the bottom on phones, at the side on wider screens. */
export function Sheet(props: { label: string; onClose: () => void; children: JSX.Element }) {
  let dialog!: HTMLDialogElement;
  onMount(() => dialog.showModal());
  return (
    <dialog class="sheet" ref={dialog} aria-label={props.label}
      onClose={props.onClose} onClick={(e) => { if (e.target === dialog) dialog.close(); }}>
      <div class="sheet-body">{props.children}</div>
    </dialog>
  );
}
