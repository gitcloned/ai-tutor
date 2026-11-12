# Interactive resources compatibility server

Diagram code and manifests now live in [`prodigy/diagrams`](../../../diagrams/README.md). This folder preserves the old server entry point; it does not contain a second copy of the models.

Start the playground from the repository root with `pnpm --dir diagrams dev` on port 32003. The CMS backend also exposes `/interactive-models/` using the same library manifests. For the compatibility launcher, build the playground first, then use the existing `npm run dev` command here.

The public catalog and existing resource IDs (`cuboid-volume-01`, `function-graph`) are unchanged. Each manifest contains the teaching guidance, supported student events and lesson examples. The canvas still owns tutor playback and saved shape integration.
