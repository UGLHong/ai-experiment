from collections import defaultdict


def generate_wiki_links(atoms: list[dict]) -> list[dict]:
    part_id_index: dict[str, list[str]] = defaultdict(list)
    category_index: dict[str, list[str]] = defaultdict(list)
    path_to_title: dict[str, str] = {}

    for atom in atoms:
        fm = atom["frontmatter"]
        path = atom["path"]
        path_to_title[path] = fm.get("title", path)

        for pid in fm.get("part_ids", []):
            part_id_index[pid].append(path)
        category_index[fm.get("category", "general")].append(path)

    for atom in atoms:
        fm = atom["frontmatter"]
        current_path = atom["path"]
        related_paths: set[str] = set()

        for pid in fm.get("part_ids", []):
            for linked_path in part_id_index[pid]:
                if linked_path != current_path:
                    related_paths.add(linked_path)

        for cat_path in category_index.get(fm.get("category", ""), []):
            if cat_path != current_path:
                related_paths.add(cat_path)

        if related_paths:
            links_section = "\n\n---\n\n## Related Documents\n\n"
            for rp in sorted(related_paths):
                link_name = path_to_title.get(rp, rp)
                link_target = rp.replace(".md", "")
                links_section += f"- [[{link_target}|{link_name}]]\n"

            atom["content"] += links_section

    return atoms
