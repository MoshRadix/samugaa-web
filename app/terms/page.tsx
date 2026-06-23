import Link from "next/link";

const sections = [
  {
    title: "Use of Samugaa",
    body: "Samugaa is provided as a personal productivity workspace for notes, todos, device registration, and sync. You are responsible for the content you create and for keeping your account credentials secure.",
  },
  {
    title: "Accounts and Access",
    body: "You agree to provide accurate account information and to notify us if you believe your token, password, or device access has been compromised.",
  },
  {
    title: "Acceptable Use",
    body: "Do not use Samugaa to store or transmit unlawful, harmful, abusive, or security-compromising material, or to interfere with the service for other users.",
  },
  {
    title: "Service Changes",
    body: "Features may evolve as the application improves. We may update these terms when necessary and will make the current version available in the app.",
  },
  {
    title: "Disclaimer",
    body: "Samugaa is provided without warranties of uninterrupted availability or perfect data recovery. Keep independent backups of information that is critical to you.",
  },
];

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-[#f7f3ea] px-6 py-8 text-[#17130e]">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/"
          className="text-sm font-medium text-[#446a67] underline-offset-4 hover:underline"
        >
          Back to Samugaa
        </Link>
        <h1 className="mt-10 text-4xl font-semibold tracking-tight">
          Terms of Service
        </h1>
        <p className="mt-4 text-base leading-7 text-[#63584b]">
          Last updated June 23, 2026. These terms are a practical starting
          point for the application and should be reviewed by counsel before
          production launch.
        </p>
        <div className="mt-10 space-y-8">
          {sections.map((section) => (
            <section key={section.title}>
              <h2 className="text-xl font-semibold">{section.title}</h2>
              <p className="mt-3 leading-7 text-[#51483d]">{section.body}</p>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
