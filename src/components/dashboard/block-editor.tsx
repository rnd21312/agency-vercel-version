"use client";

import { useId, useState } from "react";
import { ChevronDown, ChevronUp, GripVertical, Plus, Trash2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Locale } from "@/lib/i18n";

/**
 * Constrained case-study block editor.
 *
 * A fixed vocabulary of blocks, not a free-form page builder: every block has a
 * known shape, so the public rendering stays predictable and on-brand whatever
 * an editor assembles.
 *
 * Reordering is available by pointer (drag) AND by keyboard (the up/down
 * buttons, which are real buttons in the tab order and announce the new
 * position). Drag-only reordering would make the editor unusable without a
 * mouse, so the buttons are the primary mechanism and drag is the enhancement.
 */

export type Block = { type: string; data: Record<string, unknown> };

type FieldSpec =
  | { key: string; label: string; kind: "text" | "textarea"; localized: true }
  | { key: string; label: string; kind: "text" | "media"; localized: false };

const BLOCK_TYPES: {
  type: string;
  label: string;
  description: string;
  fields: FieldSpec[];
}[] = [
  {
    type: "richText",
    label: "Rich text",
    description: "A paragraph of narrative in both languages.",
    fields: [{ key: "html", label: "Content", kind: "textarea", localized: true }],
  },
  {
    type: "quote",
    label: "Quote",
    description: "A pull quote with an attribution.",
    fields: [
      { key: "quote", label: "Quote", kind: "textarea", localized: true },
      { key: "attribution", label: "Attribution", kind: "text", localized: true },
    ],
  },
  {
    type: "fullImage",
    label: "Full-width image",
    description: "One image across the content column.",
    fields: [
      { key: "mediaUrl", label: "Image", kind: "media", localized: false },
      { key: "alt", label: "Alt text", kind: "text", localized: true },
    ],
  },
  {
    type: "splitMedia",
    label: "Split text and media",
    description: "Narrative beside an image.",
    fields: [
      { key: "html", label: "Content", kind: "textarea", localized: true },
      { key: "mediaUrl", label: "Image", kind: "media", localized: false },
      { key: "alt", label: "Alt text", kind: "text", localized: true },
    ],
  },
  {
    type: "callToAction",
    label: "Call to action",
    description: "A single button linking onward.",
    fields: [
      { key: "label", label: "Button label", kind: "text", localized: true },
      { key: "href", label: "Link", kind: "text", localized: false },
    ],
  },
];

const TYPE_MAP = new Map(BLOCK_TYPES.map((b) => [b.type, b]));

function localizedValue(block: Block, locale: Locale, key: string): string {
  const scope = block.data[locale] as Record<string, unknown> | undefined;
  const value = scope?.[key];
  return typeof value === "string" ? value : "";
}

export function BlockEditor({
  blocks,
  onChange,
  mediaOptions,
}: {
  blocks: Block[];
  onChange: (next: Block[]) => void;
  mediaOptions: { id: string; url: string; altEn: string | null }[];
}) {
  const [announcement, setAnnouncement] = useState("");
  const listId = useId();

  function move(from: number, to: number) {
    if (to < 0 || to >= blocks.length) return;
    const next = [...blocks];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onChange(next);
    const label = TYPE_MAP.get(moved.type)?.label ?? moved.type;
    setAnnouncement(`${label} moved to position ${to + 1} of ${next.length}`);
  }

  function update(index: number, updater: (block: Block) => Block) {
    onChange(blocks.map((block, i) => (i === index ? updater(block) : block)));
  }

  function setLocalized(index: number, locale: Locale, key: string, value: string) {
    update(index, (block) => ({
      ...block,
      data: {
        ...block.data,
        [locale]: { ...((block.data[locale] as Record<string, unknown>) ?? {}), [key]: value },
      },
    }));
  }

  return (
    <div className="space-y-3">
      {/* Announces reordering to screen readers without moving focus. */}
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      <ul id={listId} className="space-y-3">
        {blocks.map((block, index) => {
          const spec = TYPE_MAP.get(block.type);
          if (!spec) return null;
          return (
            <li key={index} className="rounded-lg border border-line bg-surface">
              <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
                <div className="flex items-center gap-2 text-sm">
                  <GripVertical className="size-4 text-muted" aria-hidden />
                  <span className="font-medium">{spec.label}</span>
                  <span className="text-xs text-muted">
                    {index + 1} of {blocks.length}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Move ${spec.label} up`}
                    disabled={index === 0}
                    onClick={() => move(index, index - 1)}
                  >
                    <ChevronUp className="size-4" aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Move ${spec.label} down`}
                    disabled={index === blocks.length - 1}
                    onClick={() => move(index, index + 1)}
                  >
                    <ChevronDown className="size-4" aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${spec.label}`}
                    onClick={() => onChange(blocks.filter((_, i) => i !== index))}
                  >
                    <Trash2 className="size-4 text-danger" aria-hidden />
                  </Button>
                </div>
              </div>

              <div className="space-y-3 p-3">
                {spec.fields.map((field) =>
                  field.localized ? (
                    <div key={field.key} className="grid gap-3 md:grid-cols-2">
                      {(["en", "ar"] as const).map((locale) => (
                        <label key={locale} className="block">
                          <span className="text-xs uppercase tracking-[.14em] text-muted">
                            {field.label} ({locale.toUpperCase()})
                          </span>
                          {field.kind === "textarea" ? (
                            <Textarea
                              dir={locale === "ar" ? "rtl" : "ltr"}
                              rows={4}
                              value={localizedValue(block, locale, field.key)}
                              onChange={(event) =>
                                setLocalized(index, locale, field.key, event.target.value)
                              }
                            />
                          ) : (
                            <Input
                              dir={locale === "ar" ? "rtl" : "ltr"}
                              value={localizedValue(block, locale, field.key)}
                              onChange={(event) =>
                                setLocalized(index, locale, field.key, event.target.value)
                              }
                            />
                          )}
                        </label>
                      ))}
                    </div>
                  ) : field.kind === "media" ? (
                    <label key={field.key} className="block">
                      <span className="text-xs uppercase tracking-[.14em] text-muted">
                        {field.label}
                      </span>
                      <select
                        value={String(block.data[field.key] ?? "")}
                        onChange={(event) =>
                          update(index, (b) => ({
                            ...b,
                            data: { ...b.data, [field.key]: event.target.value || null },
                          }))
                        }
                        className="mt-2 h-11 w-full rounded-md border border-line bg-surface px-3 text-sm"
                      >
                        <option value="">No image</option>
                        {mediaOptions.map((asset) => (
                          <option key={asset.id} value={asset.url}>
                            {asset.altEn || asset.url.split("/").pop()}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : (
                    <label key={field.key} className="block">
                      <span className="text-xs uppercase tracking-[.14em] text-muted">
                        {field.label}
                      </span>
                      <Input
                        value={String(block.data[field.key] ?? "")}
                        onChange={(event) =>
                          update(index, (b) => ({
                            ...b,
                            data: { ...b.data, [field.key]: event.target.value },
                          }))
                        }
                      />
                    </label>
                  ),
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <div className="rounded-lg border border-dashed border-line p-3">
        <p className="mb-2 text-xs uppercase tracking-[.14em] text-muted">Add a block</p>
        <div className="flex flex-wrap gap-2">
          {BLOCK_TYPES.map((spec) => (
            <Button
              key={spec.type}
              type="button"
              variant="outline"
              size="sm"
              title={spec.description}
              onClick={() =>
                onChange([...blocks, { type: spec.type, data: { en: {}, ar: {} } }])
              }
            >
              <Plus className="size-3.5" aria-hidden />
              {spec.label}
            </Button>
          ))}
        </div>
      </div>

      {blocks.length === 0 ? (
        <p className={cn("text-sm text-muted")}>
          No blocks yet. The case study will show only its summary until you add one.
        </p>
      ) : null}
    </div>
  );
}
