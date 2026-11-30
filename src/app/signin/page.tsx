import { redirect } from "next/navigation";
import { signIn } from "@/auth";
import { config } from "@/lib/config";
import { getCurrentUser } from "@/lib/session";

const ERRORS: Record<string, string> = {
  AccessDenied: "Your account isn't allowed to use this site. Ask the administrator for access.",
  Configuration: "Sign-in isn't configured correctly. Contact the administrator.",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await getCurrentUser()) redirect("/");
  const { error } = await searchParams;

  return (
    <div className="mx-auto mt-16 max-w-sm rounded-xl border border-gray-200 bg-white p-8 shadow-sm">
      <h1 className="text-xl font-semibold">Sign in</h1>
      <p className="mt-2 text-sm text-gray-600">Use your work Microsoft account.</p>
      {error && (
        <p className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700">
          {ERRORS[error] ?? "Sign-in failed. Please try again."}
        </p>
      )}
      <form
        className="mt-6"
        action={async () => {
          "use server";
          await signIn("microsoft-entra-id", { redirectTo: "/" });
        }}
      >
        <button className="flex w-full items-center justify-center gap-3 rounded-md bg-[#2f2f2f] px-4 py-2.5 text-sm font-medium text-white hover:bg-black">
          <MicrosoftLogo />
          Sign in with Microsoft
        </button>
      </form>

      {config.devLogin && (
        <form
          className="mt-8 space-y-2 border-t border-dashed border-gray-300 pt-6"
          action={async (data: FormData) => {
            "use server";
            await signIn("dev-login", {
              email: data.get("email"),
              name: data.get("name"),
              redirectTo: "/",
            });
          }}
        >
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
            Development login (disabled in production)
          </p>
          <input name="email" type="email" required placeholder="email@example.com" className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
          <input name="name" placeholder="Display name" className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
          <button className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm hover:bg-gray-50">
            Sign in (dev)
          </button>
        </form>
      )}
    </div>
  );
}

function MicrosoftLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 21 21" aria-hidden="true">
      <rect x="1" y="1" width="9" height="9" fill="#f25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
      <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
      <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
    </svg>
  );
}
