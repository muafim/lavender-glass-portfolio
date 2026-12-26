"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main style={{ padding: 48 }}>
      <h1>Unable to load your workspace</h1>
      <p role="alert">Check the content connection and try again.</p>
      <button className="glassButton" style={{ padding: 16 }} onClick={reset}>
        Retry
      </button>
    </main>
  );
}
