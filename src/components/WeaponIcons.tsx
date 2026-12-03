import { WeaponId } from '../game3d/types3d';

export function WeaponSilhouetteIcon({
  weaponId,
  className = 'w-14 h-7',
}: {
  weaponId: WeaponId;
  className?: string;
}) {
  if (weaponId === 'pistol') {
    return (
      <svg viewBox="0 0 64 40" fill="currentColor" className={className} aria-hidden="true">
        <path d="M12 11h34v6H30l-3 3h-5l-4 13H10l4-15-2-2v-5zm35 1h6v4h-6v-4z" />
      </svg>
    );
  }
  if (weaponId === 'melee') {
    return (
      <svg viewBox="0 0 64 40" fill="currentColor" className={className} aria-hidden="true">
        <path d="M8 29l10-10 3 3-10 10H8v-3zm13-13L48 6l6 2-18 18-7-7-8-3z" />
      </svg>
    );
  }
  if (weaponId === 'm24') {
    return (
      <svg viewBox="0 0 96 36" fill="currentColor" className={className} aria-hidden="true">
        <path d="M4 17l14-2h14l4-4h16v-3h-5V6h15v2h-5v3h6l3 4h26v2.5H65l-4 3.5H49l-3 7h-5l2-7H29l-6 5H6l-2-9z" />
      </svg>
    );
  }
  if (weaponId === 'm870') {
    return (
      <svg viewBox="0 0 96 36" fill="currentColor" className={className} aria-hidden="true">
        <path d="M6 20l14-4h18l4-2h46v3H54v2.5h18v3H52l-12-1-8 5h-6l3-5H14l-8 3v-4.5z" />
      </svg>
    );
  }
  if (weaponId === 'ak47') {
    return (
      <svg viewBox="0 0 96 36" fill="currentColor" className={className} aria-hidden="true">
        <path d="M6 17l15-2h11l4-3h18l3 2.5h29v2.5H59v2.5h-5l2 10h-5l-4-9-8 1-3 7h-5l2-7H22l-4 5H6v-9z" />
      </svg>
    );
  }
  if (weaponId === 'mp5k') {
    return (
      <svg viewBox="0 0 80 36" fill="currentColor" className={className} aria-hidden="true">
        <path d="M12 15h12l4-3h18l2 3h20v3H50v2h-5l3 10h-5l-3-9h-9l-3 7h-5l2-7H12v-6z" />
      </svg>
    );
  }
  // Default M416 / AR15 silhouette matching reference top-right rifle
  return (
    <svg viewBox="0 0 96 36" fill="currentColor" className={className} aria-hidden="true">
      <path d="M6 16h14l3-2h12v-3h16v3h7l3 2h28v2.5H62v2.5h-7l2 9h-5l-3-8.5h-9l-3 7.5h-5l2-7.5H21l-3 3H6V16z" />
    </svg>
  );
}

export function BulletFireIcon({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <path
        d="M32.5 11.5c1.5 1.5 1.2 4.5-.8 6.5l-11 11-5.2-5.2 11-11c2-2 4.5-2.8 6-1.3z"
        fill="currentColor"
      />
      <path d="M13.5 26l5.5 5.5-3.2 3.2-5.5-5.5 3.2-3.2z" fill="currentColor" opacity="0.88" />
      <path
        d="M27 8l4-3m5 8l4-1m-3 9l4 2"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.75"
      />
    </svg>
  );
}

export function SprintRunnerIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="currentColor" className={className} aria-hidden="true">
      <circle cx="19.5" cy="6.5" r="2.6" />
      <path d="M15.5 10.5l-4.5 2.5 1.5 2.3 3.2-1.6 1.8 2.8-4.8 4.8-5.2-.8-.5 2.7 6.8 1.1 4.2-4.2 2.4 2.5-.6 5.4h2.8l.9-7-3.3-3.4 2.1-3.3 3.4 1.6 1.1-2.4-4.7-2.2-6.6-.8z" />
    </svg>
  );
}

export function JumpPoseIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="currentColor" className={className} aria-hidden="true">
      <circle cx="17" cy="5.5" r="2.5" />
      <path d="M14 9.5l-5 3 1.4 2.1 3.7-2 1.8 4.4-4.9 4.5 1.8 1.9 4.6-4.2 3.2 3.8-.8 4.8h2.6l1.1-6.1-3.6-4.2 1.4-4.5 4.2-1.8-.9-2.2-5.3 2.1-5.3-1.6z" />
    </svg>
  );
}

export function CrouchPoseIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="currentColor" className={className} aria-hidden="true">
      <circle cx="17.5" cy="8.5" r="2.5" />
      <path d="M14 12.5l-4 4.5 4.5 3.5-2.5 5.5h2.8l2.5-5 3.2 1.5v3.5h2.6v-5.2l-4.5-2.2 1.4-3.4 5 .8.5-2.3-6.5-1.2-5-.5z" />
    </svg>
  );
}

export function PronePoseIcon({ className = 'w-7 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 22" fill="currentColor" className={className} aria-hidden="true">
      <circle cx="24" cy="9" r="2.3" />
      <path d="M4 15.5l9-2 6 1.2 4.5-2.2 6.5.8v1.8l-5.5.3-5.2 2.2-8.8-.3L4 17.5v-2z" />
    </svg>
  );
}

export function GrenadeIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" className={className} aria-hidden="true">
      <path d="M13 5h6v3h-6z" fill="currentColor" />
      <path d="M19 6.5h4l1.5 2.5" strokeLinecap="round" />
      <rect x="9.5" y="9.5" width="13" height="16.5" rx="6" fill="currentColor" fillOpacity="0.22" />
      <path d="M10 15h12M10 20h12M16 10v15.5" strokeWidth="1.4" />
    </svg>
  );
}

export function MeleeKnifeIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="currentColor" className={className} aria-hidden="true">
      <path d="M6 24l6-6 2 2-6 6H6v-2zm8-8L26 6l2 2-10 12-4-4z" />
    </svg>
  );
}
