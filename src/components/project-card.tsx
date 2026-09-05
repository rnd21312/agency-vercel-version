import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import type { Locale } from "@/lib/i18n";
import type { HomeProject } from "@/lib/repos/site";
import { MotionReveal } from "@/components/motion-reveal";

export function ProjectCard({
  project,
  locale,
  priority = false,
}: {
  project: HomeProject;
  locale: Locale;
  priority?: boolean;
}) {
  return (
    <MotionReveal>
      <Link href={`/${locale}/work/${project.slug}`} className="group block">
        <div className="relative aspect-[4/3] overflow-hidden rounded-media bg-surface-2">
          {project.cover ? (
            <Image
              src={project.cover.url}
              alt={project.cover.alt}
              fill
              priority={priority}
              sizes="(min-width: 768px) 50vw, 100vw"
              className="object-cover transition duration-700 ease-out group-hover:scale-105"
            />
          ) : null}
          <div className="absolute inset-0 bg-ink/0 transition group-hover:bg-ink/10" />
        </div>
        <div className="flex items-start justify-between border-b border-line py-4">
          <div>
            <h3 className="text-xl font-medium">{project.title}</h3>
            <p className="mt-1 text-sm text-muted">
              {[project.clientName, project.year].filter(Boolean).join(" · ")}
            </p>
          </div>
          <ArrowUpRight
            className="size-5 transition group-hover:-translate-y-1 group-hover:translate-x-1 rtl:group-hover:-translate-x-1"
            aria-hidden
          />
        </div>
      </Link>
    </MotionReveal>
  );
}
