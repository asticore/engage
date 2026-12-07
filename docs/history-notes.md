# Notes removed from the task list (7 Dec 2026)

Kept so nothing is lost. Old wording from the top of `remaining-work.md`.

Payload fully removed. Kept on purpose: `UNSIGNED-PAYLOAD` (S3/R2 constant in `src/features/backups/destinations/s3Client.ts`) and `payload` words in wrangler-generated `cloudflare-env.d.ts`.

## Tasks (2 open: Task 2 live checks, Task 3 admin review after the live checks; Task 1 security audit closed 7 Dec 2026; Tasks 1 and 2 of the old list closed (setup wizard 7 Dec 2026, static admin and page snapshot 5 Dec 2026), Task 5 removed 4 Dec 2026 (Matt dropped it), Task 7 removed 7 Dec 2026 (Matt: the PageSpeed review runs after every task as Process step 11); renumbered 7 Dec 2026)
Finished tasks live in `remaining-work-done.md`; this list keeps only what is still open. Renumbered 7 Dec 2026; each heading shows its old numbers as "was Task N"; sub-ids such as 44a and 45c keep their old letters. A "closed Task N" tag inside an older live check line keeps the number it had then, not today's; find the item by its name or by the done-file code. Reference sections are collected at the bottom under "Reference".

**Order set by Matt on 22 Nov 2026 (this is the numbering below):** first Task 39 (the old "first per Matt" speed and Worker task), then old 4, 40, 41, 21, 16, a new bulk page creation task, old 27, then old 28 to 38, then the new visual builder AI, Shine and Spark review and home page AI assistant tasks, old 42, the rest in their old order, and Live checks last. Changed 7 Dec 2026 (Matt): the manual admin review now comes after the live checks, and the security audit comes first.

Format of Tasks 11 to 17: each item has Scope (what to build), Done when (acceptance), Code (where it builds on what exists). Every item: off by default for a new install (registered in `src/features/registry.ts`), tables created by an idempotent migration plus the two fresh-install specs, Shine classes only, text in all thirteen languages, WCAG AA in light and dark, a Live checks live-check line when done. Paths are under `src/features/ecommerce` (written `ecom/`) unless stated.

