/**
 * Typographic rules for sanitised rich text.
 *
 * Shared by the public article renderer and the dashboard editor so what an
 * editor types looks like what a reader gets. Logical properties (`ps`,
 * `border-s`) keep Arabic indentation on the correct side.
 */
export const PROSE = [
  "prose-body max-w-[68ch]",
  "[&_p]:my-5",
  "[&_h2]:mt-12 [&_h2]:mb-3 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:scroll-mt-24",
  "[&_h3]:mt-8 [&_h3]:mb-2 [&_h3]:text-xl [&_h3]:font-semibold [&_h3]:scroll-mt-24",
  "[&_h4]:mt-6 [&_h4]:mb-2 [&_h4]:text-lg [&_h4]:font-semibold [&_h4]:scroll-mt-24",
  "[&_ul]:my-5 [&_ul]:list-disc [&_ul]:ps-6",
  "[&_ol]:my-5 [&_ol]:list-decimal [&_ol]:ps-6",
  "[&_li]:my-1.5",
  "[&_a]:text-accent [&_a]:underline [&_a]:underline-offset-2",
  "[&_blockquote]:my-6 [&_blockquote]:border-s-2 [&_blockquote]:border-accent [&_blockquote]:ps-5 [&_blockquote]:text-lg",
  "[&_code]:rounded [&_code]:bg-surface-2 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-[.9em]",
  "[&_pre]:my-6 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-surface-2 [&_pre]:p-4",
  "[&_pre_code]:bg-transparent [&_pre_code]:p-0",
  "[&_hr]:my-10 [&_hr]:border-line",
  "[&_img]:my-6 [&_img]:rounded-md",
  "[&_table]:my-6 [&_table]:w-full [&_table]:text-sm",
  "[&_th]:border-b [&_th]:border-line [&_th]:p-2 [&_th]:text-start",
  "[&_td]:border-b [&_td]:border-line [&_td]:p-2",
  // Task lists keep their own marker, so the disc bullet is removed.
  '[&_ul[data-type="taskList"]]:list-none [&_ul[data-type="taskList"]]:ps-0',
  '[&_ul[data-type="taskList"]_li]:flex [&_ul[data-type="taskList"]_li]:items-start [&_ul[data-type="taskList"]_li]:gap-2',
].join(" ");
