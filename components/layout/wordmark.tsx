/**
 * "beresin" with a drawn b: the orange card in place of its hole is a laptop module sliding into its slot.
 * Sized in em, so it follows the text around it. Screen readers need a name from the parent.
 */
export function Wordmark() {
  return (
    <span aria-hidden className="whitespace-nowrap">
      <svg viewBox="0 0 52 56" className="mr-[0.05em] inline-block h-[0.735em] w-auto align-baseline">
        <path fill="currentColor" d="M0 0h14v16h20a14 14 0 0 1 14 14v12a14 14 0 0 1-14 14H0z" />
        <rect x="22" y="28" width="30" height="16" rx="1" className="fill-accent" />
      </svg>
      eresin
    </span>
  );
}
