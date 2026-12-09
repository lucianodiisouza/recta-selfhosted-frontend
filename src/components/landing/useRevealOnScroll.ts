import { useEffect, useRef, useState } from 'react';
import { analyticsHelpers } from '../../utils/analytics';

/** Becomes true the first time the section scrolls into view, and logs the landing section view once. */
export function useRevealOnScroll<T extends HTMLElement>(sectionName: string) {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          analyticsHelpers.logLandingSectionViewed(sectionName);
          observer.disconnect();
        }
      },
      { threshold: 0.1, rootMargin: '0px 0px -100px 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [sectionName]);

  return { ref, visible };
}
