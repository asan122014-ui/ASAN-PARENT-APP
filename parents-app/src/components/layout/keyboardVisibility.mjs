// VisualViewport covers browsers that shrink the visible area without resizing the layout.
export function isKeyboardVisible({ nativeVisible, keyboardHeight = 0, editing, restingHeight, layoutHeight, visualHeight, scale }) {
  if (typeof nativeVisible === "boolean") return nativeVisible;
  if (keyboardHeight > 0) return true;
  if (!editing || Math.abs(scale - 1) > 0.08) return false;
  return Math.max(restingHeight - layoutHeight, layoutHeight - visualHeight, restingHeight - visualHeight) >= 110;
}
