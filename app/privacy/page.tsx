import Link from "next/link";

const sections = [
  {
    title: "Information We Collect",
    body: "Samugaa stores account details, hashed passwords, registered devices, notes, todos, subtasks, sync metadata, and operational logs needed to keep devices in sync.",
  },
  {
    title: "How We Use Information",
    body: "We use your information to authenticate requests, return your notes and todos, resolve sync changes, improve reliability, and protect the service from abuse.",
  },
  {
    title: "Security",
    body: "Passwords are hashed before storage, API access uses bearer tokens, and device identifiers are used to scope sync activity. No system is perfect, so avoid storing secrets you cannot afford to lose.",
  },
  {
    title: "Data Retention",
    body: "Deleted records may be retained as tombstones for sync until cleanup policies are implemented. You can request deletion of account data when account management features are added.",
  },
  {
    title: "Third Parties",
    body: "The application may use hosting, database, and observability providers to operate the service. These providers process data only as needed to run the app.",
  },
];

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-[#10100e] px-6 py-8 text-[#f7f3ea]">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/"
          className="text-sm font-medium text-[#9cc7b7] underline-offset-4 hover:underline"
        >
          Back to Samugaa
        </Link>
        <h1 className="mt-10 text-4xl font-semibold tracking-tight">
          Privacy Policy
        </h1>
        <p className="mt-4 text-base leading-7 text-[#d4c6b4]">
          Last updated June 23, 2026. This policy describes the data model
          currently implemented in the app and should be reviewed before public
          release.
        </p>
        <div className="mt-10 space-y-8">
          {sections.map((section) => (
            <section key={section.title}>
              <h2 className="text-xl font-semibold">{section.title}</h2>
              <p className="mt-3 leading-7 text-[#eadfcd]">{section.body}</p>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
