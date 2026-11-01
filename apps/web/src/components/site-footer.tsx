/** Sellers are the organisers, so it says so wherever a buyer might look for who they paid. */
export function SiteFooter() {
  return (
    <footer className="border-t border-separator print:hidden">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-1 px-4 py-6 text-sm text-muted sm:px-8">
        <p>Tickets for festivals and independent events, with honest all-in prices.</p>
        <p>Organisers sell their own tickets. TicketPulse issues them on their behalf.</p>
      </div>
    </footer>
  );
}
