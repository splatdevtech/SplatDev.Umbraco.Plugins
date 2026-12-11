/**
 * Calls onVisible once when el scrolls into view. With no IntersectionObserver the
 * content is shown immediately. Returns a disposer.
 */
export function observeVisibility(
  el: Element,
  onVisible: () => void,
  options: IntersectionObserverInit = { threshold: 0.15 },
): () => void {
  if (typeof IntersectionObserver === "undefined") {
    onVisible();
    return () => {};
  }
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        onVisible();
        observer.disconnect();
        return;
      }
    }
  }, options);
  observer.observe(el);
  return () => observer.disconnect();
}
