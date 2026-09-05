"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Image as ImageExtension } from "@tiptap/extension-image";
import { Placeholder } from "@tiptap/extension-placeholder";
import { TableKit } from "@tiptap/extension-table";
import { TaskList } from "@tiptap/extension-task-list";
import { TaskItem } from "@tiptap/extension-task-item";
import {
  Bold,
  Code,
  Heading2,
  Heading3,
  Heading4,
  ImagePlus,
  Italic,
  Link2,
  Link2Off,
  List,
  ListOrdered,
  ListTodo,
  Minus,
  Quote,
  Redo2,
  SquareCode,
  Strikethrough,
  Table as TableIcon,
  Underline as UnderlineIcon,
  Undo2,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { PROSE } from "@/lib/prose";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { safeExternalUrl } from "@/lib/safe-redirect";

/**
 * Structured article editor.
 *
 * TipTap over ProseMirror: the document is a real tree, so pasted markup is
 * coerced into the same small vocabulary the sanitiser allows on the way to the
 * database. Anything the allowlist in `lib/sanitize.ts` would drop is not
 * offered here, so what an editor sees is what a reader gets.
 *
 * Links are validated before insertion - an unsafe protocol is refused with a
 * message rather than silently stored and stripped later.
 */

export type MediaOption = { id: string; url: string; altEn: string | null; kind: string };

const TOOLBAR_BUTTON =
  "inline-flex size-9 items-center justify-center rounded border border-transparent text-muted hover:border-line hover:text-ink disabled:opacity-40";

function ToolbarButton({
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(TOOLBAR_BUTTON, active && "border-accent bg-accent-soft text-ink")}
    >
      {children}
    </button>
  );
}

export function RichTextEditor({
  value,
  onChange,
  dir,
  media,
  placeholder,
  label,
}: {
  value: string;
  onChange: (html: string) => void;
  dir: "ltr" | "rtl";
  media: MediaOption[];
  placeholder: string;
  label: string;
}) {
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkValue, setLinkValue] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);
  const [imageOpen, setImageOpen] = useState(false);
  const [status, setStatus] = useState("");
  // Compared against the incoming value so an external change (revision
  // restore, locale switch) is applied without echoing our own edits back.
  const lastEmitted = useRef(value);

  const extensions = useMemo(
    () => [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
        link: {
          openOnClick: false,
          autolink: true,
          protocols: ["http", "https", "mailto", "tel"],
          HTMLAttributes: { rel: "noopener noreferrer" },
        },
      }),
      Placeholder.configure({ placeholder }),
      ImageExtension.configure({ inline: false, allowBase64: false }),
      TableKit.configure({ table: { resizable: false } }),
      TaskList,
      TaskItem.configure({ nested: false }),
    ],
    [placeholder],
  );

  const editor = useEditor({
    extensions,
    content: value,
    // The dashboard renders on the server first; TipTap must not run there.
    immediatelyRender: false,
    editorProps: {
      attributes: {
        dir,
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": label,
        class: cn(
          PROSE,
          "min-h-[22rem] max-w-none rounded-b-md bg-surface px-4 py-3 outline-none focus-visible:ring-2 focus-visible:ring-accent",
        ),
      },
    },
    onUpdate: ({ editor: instance }) => {
      const html = instance.getHTML();
      lastEmitted.current = html;
      onChange(html);
    },
  });

  // Apply changes that came from outside this component only.
  useEffect(() => {
    if (!editor) return;
    if (value === lastEmitted.current) return;
    lastEmitted.current = value;
    editor.commands.setContent(value, { emitUpdate: false });
  }, [editor, value]);

  const openLink = useCallback(() => {
    if (!editor) return;
    setLinkValue(editor.getAttributes("link").href ?? "");
    setLinkError(null);
    setLinkOpen(true);
  }, [editor]);

  function applyLink() {
    if (!editor) return;
    const raw = linkValue.trim();
    if (!raw) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      setLinkOpen(false);
      return;
    }
    // The same protocol and open-redirect check the public site uses.
    const href = safeExternalUrl(raw);
    if (!href) {
      setLinkError("Use an internal path, or an http, https, mailto or tel link.");
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
    setLinkOpen(false);
    setStatus("Link applied");
  }

  if (!editor) {
    return (
      <div className="rounded-md border border-line">
        <div className="h-11 border-b border-line bg-surface-2" />
        <div className="min-h-[22rem] skeleton rounded-b-md" />
      </div>
    );
  }

  const text = editor.getText();
  const words = text.split(/\s+/).filter(Boolean).length;
  const characters = text.length;

  return (
    <div className="rounded-md border border-line">
      <div
        role="toolbar"
        aria-label={`${label} formatting`}
        aria-orientation="horizontal"
        className="flex flex-wrap items-center gap-0.5 rounded-t-md border-b border-line bg-surface-2 p-1"
      >
        <ToolbarButton
          label="Undo"
          disabled={!editor.can().undo()}
          onClick={() => editor.chain().focus().undo().run()}
        >
          <Undo2 className="size-4" aria-hidden />
        </ToolbarButton>
        <ToolbarButton
          label="Redo"
          disabled={!editor.can().redo()}
          onClick={() => editor.chain().focus().redo().run()}
        >
          <Redo2 className="size-4" aria-hidden />
        </ToolbarButton>

        <span className="mx-1 h-6 w-px bg-line" aria-hidden />

        <ToolbarButton
          label="Bold"
          active={editor.isActive("bold")}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <Bold className="size-4" aria-hidden />
        </ToolbarButton>
        <ToolbarButton
          label="Italic"
          active={editor.isActive("italic")}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <Italic className="size-4" aria-hidden />
        </ToolbarButton>
        <ToolbarButton
          label="Underline"
          active={editor.isActive("underline")}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
        >
          <UnderlineIcon className="size-4" aria-hidden />
        </ToolbarButton>
        <ToolbarButton
          label="Strike-through"
          active={editor.isActive("strike")}
          onClick={() => editor.chain().focus().toggleStrike().run()}
        >
          <Strikethrough className="size-4" aria-hidden />
        </ToolbarButton>
        <ToolbarButton
          label="Inline code"
          active={editor.isActive("code")}
          onClick={() => editor.chain().focus().toggleCode().run()}
        >
          <Code className="size-4" aria-hidden />
        </ToolbarButton>

        <span className="mx-1 h-6 w-px bg-line" aria-hidden />

        {([2, 3, 4] as const).map((level) => {
          const Icon = level === 2 ? Heading2 : level === 3 ? Heading3 : Heading4;
          return (
            <ToolbarButton
              key={level}
              label={`Heading ${level}`}
              active={editor.isActive("heading", { level })}
              onClick={() => editor.chain().focus().toggleHeading({ level }).run()}
            >
              <Icon className="size-4" aria-hidden />
            </ToolbarButton>
          );
        })}

        <span className="mx-1 h-6 w-px bg-line" aria-hidden />

        <ToolbarButton
          label="Bulleted list"
          active={editor.isActive("bulletList")}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          <List className="size-4" aria-hidden />
        </ToolbarButton>
        <ToolbarButton
          label="Numbered list"
          active={editor.isActive("orderedList")}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered className="size-4" aria-hidden />
        </ToolbarButton>
        <ToolbarButton
          label="Task list"
          active={editor.isActive("taskList")}
          onClick={() => editor.chain().focus().toggleTaskList().run()}
        >
          <ListTodo className="size-4" aria-hidden />
        </ToolbarButton>
        <ToolbarButton
          label="Quote"
          active={editor.isActive("blockquote")}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
        >
          <Quote className="size-4" aria-hidden />
        </ToolbarButton>
        <ToolbarButton
          label="Code block"
          active={editor.isActive("codeBlock")}
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
        >
          <SquareCode className="size-4" aria-hidden />
        </ToolbarButton>
        <ToolbarButton
          label="Divider"
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
        >
          <Minus className="size-4" aria-hidden />
        </ToolbarButton>
        <ToolbarButton
          label="Insert table"
          onClick={() =>
            editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
          }
        >
          <TableIcon className="size-4" aria-hidden />
        </ToolbarButton>

        <span className="mx-1 h-6 w-px bg-line" aria-hidden />

        <ToolbarButton label="Add or edit link" active={editor.isActive("link")} onClick={openLink}>
          <Link2 className="size-4" aria-hidden />
        </ToolbarButton>
        <ToolbarButton
          label="Remove link"
          disabled={!editor.isActive("link")}
          onClick={() => editor.chain().focus().unsetLink().run()}
        >
          <Link2Off className="size-4" aria-hidden />
        </ToolbarButton>
        <ToolbarButton label="Insert image from library" onClick={() => setImageOpen((v) => !v)}>
          <ImagePlus className="size-4" aria-hidden />
        </ToolbarButton>
      </div>

      {linkOpen ? (
        <div className="border-b border-line bg-surface-2 p-3">
          <label className="block text-xs uppercase tracking-[.14em] text-muted">
            Link target
            <Input
              autoFocus
              dir="ltr"
              value={linkValue}
              placeholder="/en/services or https://example.com"
              onChange={(event) => {
                setLinkValue(event.target.value);
                setLinkError(null);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  applyLink();
                }
                if (event.key === "Escape") setLinkOpen(false);
              }}
            />
          </label>
          {linkError ? <p className="mt-1 text-xs text-danger">{linkError}</p> : null}
          <div className="mt-2 flex gap-2">
            <Button type="button" size="sm" variant="signal" onClick={applyLink}>
              Apply
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setLinkOpen(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : null}

      {imageOpen ? (
        <div className="max-h-64 overflow-y-auto border-b border-line bg-surface-2 p-3">
          <p className="mb-2 text-xs uppercase tracking-[.14em] text-muted">
            Media library — images only
          </p>
          {media.filter((m) => m.kind === "image").length === 0 ? (
            <p className="text-sm text-muted">
              No images in the library yet. Upload one from Media first.
            </p>
          ) : (
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {media
                .filter((m) => m.kind === "image")
                .map((asset) => (
                  <li key={asset.id}>
                    <button
                      type="button"
                      className="block w-full overflow-hidden rounded border border-line hover:border-accent"
                      onClick={() => {
                        editor
                          .chain()
                          .focus()
                          .setImage({ src: asset.url, alt: asset.altEn ?? "" })
                          .run();
                        setImageOpen(false);
                        setStatus("Image inserted");
                      }}
                    >
                      {/* Library thumbnails are already small and same-origin. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={asset.url}
                        alt={asset.altEn ?? ""}
                        className="aspect-square w-full object-cover"
                      />
                    </button>
                  </li>
                ))}
            </ul>
          )}
        </div>
      ) : null}

      <EditorContent editor={editor} />

      <div className="flex items-center justify-between border-t border-line px-3 py-1.5 text-xs text-muted">
        <span aria-live="polite">{status}</span>
        <span className="tabular-nums">
          {words} words · {characters} characters
        </span>
      </div>
    </div>
  );
}

export type { Editor };
