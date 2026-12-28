// Focus and a single ordinary tap place the insertion point after the address.
// Do not interfere with drag/double-click selection, typing or keyboard motion.
export function placeLocationSearchCaretAtEnd({ currentTarget: input }) {
  const end = input.value.length;
  input.setSelectionRange(end, end);
}

export function handleLocationSearchTap(event) {
  const input = event.currentTarget;
  if (event.detail !== 1 || input.selectionStart !== input.selectionEnd) return;
  placeLocationSearchCaretAtEnd(event);
}
