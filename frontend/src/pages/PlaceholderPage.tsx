/** Stands in for a section that a later task builds. The layout's header shows its title. */
export function PlaceholderPage({ task }: { task: string }) {
  return (
    <div className="border-sage-300 rounded-2xl border border-dashed bg-white p-8 text-center text-stone-500">
      Coming soon. This page is built in task {task}.
    </div>
  );
}
