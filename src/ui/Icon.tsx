const paths = {
  left: 'M15 6l-6 6 6 6',
  right: 'M9 6l6 6-6 6',
  down: 'M6 9l6 6 6-6',
  x: 'M6 6l12 12M18 6L6 18',
  tick: 'M5 12.5l4.5 4.5L19 7.5',
  alert: 'M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16M12 8v5M12 16v.01',
  copy: 'M9 9h10v11H9zM5 15V4h10',
  plus: 'M12 5v14M5 12h14',
  lock: 'M8 11V8a4 4 0 0 1 8 0v3M6 11h12v9H6z',
  open: 'M8 11V8a4 4 0 0 1 7.6-1.8M6 11h12v9H6z',
  none: 'M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16M6.5 6.5l11 11',
  tune: 'M4 8h9M19 8h1M4 16h1M11 16h9M16 5.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5M8 13.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5',
  list: 'M9 7h11M9 12h11M9 17h11M4.5 7h.01M4.5 12h.01M4.5 17h.01',
  week: 'M4 5h16v15H4zM4 9.5h16M9.3 9.5V20M14.6 9.5V20',
  or: 'M4 12h5l6-6h5M9 12l6 6h5M17 3l3 3-3 3M17 15l3 3-3 3',
  out: 'M8 16L17 7M9 7h8v8',
  find: 'M11 4.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 0 0 0-13M16 16l4 4',
  sun: 'M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5',
  moon: 'M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z',
};

/** `flip` mirrors direction arrows in right-to-left layouts. */
export const Icon = (props: { name: keyof typeof paths; flip?: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" classList={{ flip: props.flip }}>
    <path d={paths[props.name]} />
  </svg>
);
