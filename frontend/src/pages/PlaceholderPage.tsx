/** Stands in for pages that later tasks build. */
export function PlaceholderPage({ title, task }: { title: string; task: string }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-2 p-6 text-center">
      <h1 className="text-2xl font-semibold text-teal-700">{title}</h1>
      <p className="text-sage-700">This page is built in task {task}.</p>
    </main>
  );
}
