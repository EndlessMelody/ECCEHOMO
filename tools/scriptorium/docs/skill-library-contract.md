# Proposed Skill Library boundary

Status is proposed for later review. SCRIPTORIUM can operate independently.

A future connector could consume a user-selected UTF-8 JSON snapshot with `schema: 1`, a source revision and skill records containing stable ID, display title, description and a reference path. SCRIPTORIUM would attach IDs and revision information to portable project metadata. The runtime graph would contain its existing fields.

The snapshot should be immutable for the duration of an import. The editor should validate sizes and unique keys, display the revision before accepting it, and keep unresolved references as labeled authoring diagnostics. It should treat descriptions as text and paths as references. Access to files behind those paths would require a separate, explicit user operation. The proposal introduces no startup dependency on a generated catalog, registry or Session A working tree.
