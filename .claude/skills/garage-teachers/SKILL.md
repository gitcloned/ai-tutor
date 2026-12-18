---
name: garage-teachers
description: Discover AI teachers and assign or inherit teacher profiles when creating or editing Prodigy Content Garage curriculum nodes with the prodigy-content MCP.
---

Use the prodigy-content MCP with the same Garage workspace as the curriculum.

1. Call `teachers_list` to match requested teachers by display name and persona. Use returned IDs only. Keep credentials and provider IDs out of authored content.
2. Call `content_progression_teachers_get` with the parent node ID before creating a child. For an existing node, read its own mapping. The first effective teacher is the default. A null sourceNodeId means the platform default.
3. Preserve inheritance unless the author requests an override. On creation pass ordered `teacherIds` in the `content_progression_nodes_create` document or omit it to inherit. Assign at the highest node covered by the request.
4. To change a mapping, call `content_progression_teachers_save` with `nodeId`, the complete ordered `teacherIds` array and `expectedUpdatedAt` from the last read. Preserve alternatives unless asked to remove them. Send an empty array to restore inheritance. On conflict, reread before merging.
5. Read back the mapping and report the effective default and source. Use the returned version for subsequent edits. Never embed teacher identity in lesson instructions.
