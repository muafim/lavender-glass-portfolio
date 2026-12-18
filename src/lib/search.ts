import type { ProjectCard } from "@/content/schema";

export function filterProjects(items: ProjectCard[], query: string, category: string) {
  const words = query.trim().toLowerCase().split(/\s+/);
  return items.filter(item => {
    const content = [item.name, item.summary, item.category, ...item.stack].join(" ").toLowerCase();
    return (!category || item.category === category) && words.every(word => content.includes(word));
  });
}
