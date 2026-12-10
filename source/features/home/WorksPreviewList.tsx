import { For } from "retend";
import listClasses from "@/components/layout/SimpleListPage.module.css";
import { projects } from "@/features/works/data/projects";

export const WorksPreviewList = () => {
  return (
    <ul class={listClasses.list}>
      {For(projects.slice(0, 3), (project) => (
        <li class={listClasses.item}>
          <a
            href={project.link}
            title={project.name}
            target="_blank"
            rel="noopener noreferrer"
            class={listClasses.itemContent}
          >
            <h3 title={project.name} class={listClasses.itemTitle}>
              {project.name}
            </h3>
            <div class={listClasses.itemSubtitle}>{project.description}</div>
          </a>
        </li>
      ))}
    </ul>
  );
};
