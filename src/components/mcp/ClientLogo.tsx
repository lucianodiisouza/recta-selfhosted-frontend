import { useState } from 'react';
import { cn } from '../ui';

const sizes = {
  md: 'h-10 w-10 rounded-xl text-base',
  lg: 'h-14 w-14 rounded-2xl text-xl',
};

/**
 * Logo of an OAuth client (Claude, ChatGPT...). Client names and logos are self-declared at
 * registration, so only https images are loaded; anything else, or a broken image, falls back to
 * the initial on a tinted square.
 */
const ClientLogo = ({ name, logoUri, size = 'md', className }: { name: string; logoUri: string | null; size?: keyof typeof sizes; className?: string }) => {
  const [failed, setFailed] = useState(false);
  const src = logoUri && logoUri.startsWith('https://') && !failed ? logoUri : null;
  const initial = (name.trim()[0] ?? '?').toUpperCase();

  return (
    <div
      className={cn('flex shrink-0 items-center justify-center overflow-hidden bg-brand-soft font-rounded font-semibold text-brand-on-soft ring-1 ring-line-subtle', sizes[size], className)}
      aria-hidden="true"
    >
      {src ? (
        <img src={src} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      ) : (
        initial
      )}
    </div>
  );
};

export default ClientLogo;
