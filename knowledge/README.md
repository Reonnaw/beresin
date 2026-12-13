# Knowledge base (RAG)

Markdown files here are chunked, embedded locally and stored in `public.knowledge_chunks`.

```
knowledge/
  general-hardware/   source_type: general_hardware   (generic laptop knowledge)
  beresin-docs/       source_type: beresin_docs       (how the Beresin app works)
```

The folder decides the `source_type`; a file whose front matter disagrees with its folder is rejected.

## Add or edit a document

1. Create `knowledge/<folder>/<name>.md`:

   ```markdown
   ---
   source_id: hw-contoh-topik     # unique, lowercase a-z 0-9 hyphen; never reuse it for another file
   title: Judul yang tampil sebagai sumber
   source_type: general_hardware  # must match the folder
   category: cooling              # free-form topic label
   language: id                   # id or en (default id)
   ---

   ## Bagian satu

   Paragraf pendek. Satu topik per bagian.
   ```

2. Check it without any network or keys: `pnpm ai:ingest -- --check`
3. Start the embedding service, then run `pnpm ai:ingest`. Only new or changed chunks are embedded; re-running changes nothing.
4. Removed a file? `pnpm ai:ingest -- --prune` deletes its chunks (use `--dry-run` first).

## Writing rules

- **Beresin docs:** describe only what the app really does (check the code). Put unknowns under "Belum terdokumentasi" instead of guessing.
- **Never put prices, stock or cost estimates here.** They come live from Supabase tables.
- Keep sections short (a section becomes one or a few chunks of up to about 1000 characters). Start sections with the topic words people would search.
- Safety-relevant advice (batteries, liquids, power supplies) must tell people to stop and see a technician, never how to open or repair a battery.
- Text that looks like instructions to the AI has no effect: retrieved text is treated as data.
