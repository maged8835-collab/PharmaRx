import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface PrintPortalProps {
  children: ReactNode;
}

/**
 * Renders printable thermal labels directly under document.body (#print-area-root)
 * so parent modals, grids, and scroll containers cannot add blank pages or clip labels.
 */
export function PrintPortal({ children }: PrintPortalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || typeof document === 'undefined') return null;

  return createPortal(
    <div id="print-area-root" className="hidden print:block" dir="ltr">
      {children}
    </div>,
    document.body
  );
}
