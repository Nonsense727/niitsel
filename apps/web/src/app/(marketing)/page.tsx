import { format, messages } from "@/lib/messages";

export default function LandingPage() {
  return (
    <main className="page py-16">
      <p className="text-micro font-semibold text-muted-ink">{messages.demo.badge}</p>
      <h1 className="mt-4 max-w-reading text-display">{messages.hero.title}</h1>
      <p className="mt-6 max-w-reading text-lead text-muted-ink">
        {format(messages.hero.lead, { total: 12 })}
      </p>
    </main>
  );
}
