/** Shown when the Supabase settings are missing, instead of a blank or broken app. */
export function SetupNeededScreen({ missing }: { missing: string[] }) {
  return (
    <main className="mx-auto max-w-md space-y-4 px-5 py-10">
      <h1 className="text-2xl font-bold">Almost there</h1>
      <p className="text-stone-700">The app can't reach its database yet. These settings are missing:</p>
      <ul className="list-disc pl-5 font-mono text-sm">
        {missing.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
      <p className="text-stone-700">
        Locally, copy <code>.env.example</code> to <code>.env.local</code> and fill them in. On Cloudflare,
        add them under Settings → Build → Variables and secrets, then redeploy. See <code>docs/setup.md</code>.
      </p>
    </main>
  )
}
