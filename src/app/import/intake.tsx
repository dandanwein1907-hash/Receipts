"use client";
import { useCallback, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Avatar, Label, MessageLine } from "@/components/ui/primitives";
import { IconFile, IconPaste, IconUpload, IconWarning, IconLock, IconArrowRight, IconClose } from "@/components/icons";
import { parseFilesAsync, parseTextAsync, statsAsync } from "@/lib/parse/client";
import { applyMapping, type PersonEdit } from "@/lib/parse/mapping";
import { useCases } from "@/lib/store/case-store";
import type { CaseFile, ParsedChat } from "@/lib/types";
import { fmtBytes, fmtDate, fmtInt, fmtTime } from "@/lib/util/format";
import { cn } from "@/lib/util/cn";
import { loadDemoCase } from "@/lib/demo";

const PLATFORM_NAME: Record<string, string> = {
  whatsapp: "WhatsApp",
  discord: "Discord",
  telegram: "Telegram",
  instagram: "Instagram",
  messenger: "Messenger",
  csv: "CSV",
  json: "JSON",
  paste: "Pasted text",
  unknown: "Unknown",
};

type Stage = { kind: "intake" } | { kind: "parsing"; label: string } | { kind: "review"; chat: ParsedChat; fileName?: string; bytes?: number } | { kind: "saving"; label: string };

export function Intake() {
  const router = useRouter();
  const { save, open } = useCases();
  const [stage, setStage] = useState<Stage>({ kind: "intake" });
  const [error, setError] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [mode, setMode] = useState<"file" | "paste">("file");
  const [paste, setPaste] = useState("");
  const [drag, setDrag] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = useCallback(
    async (files: File[]) => {
      if (!files.length) return;
      if (!consent) {
        setError("Tick the consent box first — only upload chats you're in and allowed to analyze.");
        return;
      }
      setError(null);
      const bytes = files.reduce((a, f) => a + f.size, 0);
      setStage({ kind: "parsing", label: `Reading ${files.length > 1 ? `${files.length} files` : files[0].name} (${fmtBytes(bytes)})…` });
      try {
        const chat = await parseFilesAsync(files);
        setStage({ kind: "review", chat, fileName: files.map((f) => f.name).join(", "), bytes });
      } catch (e) {
        setError((e as Error).message);
        setStage({ kind: "intake" });
      }
    },
    [consent],
  );

  const handlePaste = async () => {
    if (!consent) return setError("Tick the consent box first.");
    setError(null);
    setStage({ kind: "parsing", label: "Reading pasted text…" });
    try {
      const chat = await parseTextAsync(paste);
      setStage({ kind: "review", chat });
    } catch (e) {
      setError((e as Error).message);
      setStage({ kind: "intake" });
    }
  };

  const openDemo = async () => {
    setStage({ kind: "saving", label: "Unsealing the sample case…" });
    try {
      const c = await loadDemoCase();
      await save(c);
      await open(c.id);
      router.push("/dossier/overview");
    } catch (e) {
      setError((e as Error).message);
      setStage({ kind: "intake" });
    }
  };

  if (stage.kind === "parsing" || stage.kind === "saving") return <Working label={stage.label} />;

  if (stage.kind === "review")
    return (
      <Review
        chat={stage.chat}
        fileName={stage.fileName}
        onCancel={() => setStage({ kind: "intake" })}
        onConfirm={async (chat, title) => {
          setStage({ kind: "saving", label: `Counting ${fmtInt(chat.messages.length)} messages…` });
          try {
            const stats = await statsAsync(chat);
            const now = Date.now();
            const c: CaseFile = {
              id: crypto.randomUUID(),
              title,
              createdAt: now,
              updatedAt: now,
              status: "stats_ready",
              isDemo: false,
              source: { platform: chat.platform, fileName: stage.fileName, bytes: stage.bytes },
              chat,
              stats,
            };
            await save(c);
            await open(c.id);
            router.push("/dossier/overview");
          } catch (e) {
            setError((e as Error).message);
            setStage({ kind: "review", chat, fileName: stage.fileName, bytes: stage.bytes });
          }
        }}
        error={error}
      />
    );

  return (
    <div className="mt-10 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
      <div>
        <div className="mb-3 flex gap-1" role="tablist">
          {(["file", "paste"] as const).map((m) => (
            <button
              key={m}
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={cn("flex items-center gap-2 px-3 py-2 text-[13px] border-b-2", mode === m ? "border-mark text-paper" : "border-transparent text-paper-faint hover:text-paper-dim")}
            >
              {m === "file" ? <IconFile size={15} /> : <IconPaste size={15} />}
              {m === "file" ? "Upload export" : "Paste text"}
            </button>
          ))}
        </div>

        {mode === "file" ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              handleFiles([...e.dataTransfer.files]);
            }}
            onClick={() => inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
            className={cn(
              "flex min-h-72 cursor-pointer flex-col items-center justify-center gap-4 border border-dashed p-10 text-center transition-colors",
              drag ? "border-mark bg-[color-mix(in_oklab,var(--mark)_6%,transparent)]" : "border-rule-strong bg-ink-1 hover:border-paper-faint",
            )}
          >
            <IconUpload size={32} className={drag ? "text-mark" : "text-paper-faint"} />
            <p className="font-display text-3xl">{drag ? "Let go. We've got it." : "Drop the chat here"}</p>
            <p className="max-w-sm text-[14px] text-paper-dim">.txt · .json · .csv · .zip — or click to choose. Multiple Instagram/Messenger parts are merged.</p>
            <input
              ref={inputRef}
              type="file"
              multiple
              accept=".txt,.json,.csv,.zip,text/plain,application/json,text/csv,application/zip"
              className="hidden"
              onChange={(e) => handleFiles([...(e.target.files ?? [])])}
            />
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <textarea
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
              placeholder={"12/31/23, 9:41 PM - Maya: ok but hear me out\n12/31/23, 9:50 PM - Theo: k\n\n…or just\nMaya: ok but hear me out\nTheo: k"}
              className="min-h-72 w-full resize-y border border-rule-strong bg-ink-1 p-4 font-mono text-[13px] leading-relaxed text-paper placeholder:text-paper-ghost focus:border-paper-faint focus:outline-none"
            />
            <div className="flex justify-between gap-3">
              <span className="text-[12px] text-paper-faint">{fmtInt(paste.split("\n").filter(Boolean).length)} lines</span>
              <Button onClick={handlePaste} disabled={!paste.trim()}>
                Parse it <IconArrowRight size={16} />
              </Button>
            </div>
          </div>
        )}

        <label className="mt-5 flex cursor-pointer items-start gap-3 text-[14px] text-paper-dim">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 size-4 accent-[var(--mark)]" />
          <span>I&apos;m in this chat and have permission to analyze it. I won&apos;t use the results to harass anyone.</span>
        </label>

        {error && (
          <p role="alert" className="mt-4 flex gap-2 border-l-2 border-heat pl-3 text-[14px] text-heat">
            <IconWarning size={16} className="mt-0.5 shrink-0" /> {error}
          </p>
        )}

        <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-rule pt-6">
          <Button variant="outline" onClick={openDemo}>
            Open the sample case
          </Button>
          <span className="text-[13px] text-paper-faint">Fictional friend group, clearly labeled as demo data.</span>
        </div>
      </div>

      <aside className="border-t border-rule pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
        <Label>How to export</Label>
        <dl className="mt-4 divide-y divide-rule text-[13px]">
          {[
            ["WhatsApp", "Open chat → ⋯ / name → Export chat → Without media. Upload the .zip or .txt."],
            ["Telegram", "Desktop app → chat ⋮ → Export chat history → JSON. Upload result.json."],
            ["Discord", "DiscordChatExporter → JSON or CSV. Upload the file."],
            ["Instagram", "Settings → Your activity → Download your information → JSON. Upload every message_N.json from the thread."],
            ["Messenger", "Facebook → Download your information → Messages → JSON. Same as Instagram."],
            ["Anything else", "CSV with sender / message / timestamp columns, a JSON array, or paste “Name: message” lines."],
          ].map(([n, d]) => (
            <div key={n} className="py-3">
              <dt className="font-medium text-paper">{n}</dt>
              <dd className="mt-0.5 text-paper-dim">{d}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-6 flex gap-2 text-[13px] text-paper-faint">
          <IconLock size={14} className="mt-0.5 shrink-0" />
          Parsing runs in your browser. The file is never uploaded.
        </p>
      </aside>
    </div>
  );
}

function Working({ label }: { label: string }) {
  return (
    <div className="mt-16 flex flex-col items-center gap-5 text-center" aria-live="polite">
      <div className="relative h-1 w-64 overflow-hidden bg-ink-3">
        <div className="absolute inset-y-0 w-1/3 bg-mark" style={{ animation: "scan 1.1s ease-in-out infinite alternate" }} />
      </div>
      <p className="font-display text-2xl">{label}</p>
      <style>{`@keyframes scan{from{left:0}to{left:66%}}`}</style>
    </div>
  );
}

function Review({
  chat,
  fileName,
  onCancel,
  onConfirm,
  error,
}: {
  chat: ParsedChat;
  fileName?: string;
  onCancel: () => void;
  onConfirm: (chat: ParsedChat, title: string) => void;
  error: string | null;
}) {
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const x of chat.messages) m.set(x.authorId, (m.get(x.authorId) ?? 0) + 1);
    return m;
  }, [chat]);
  const [edits, setEdits] = useState<Record<string, PersonEdit>>(() =>
    Object.fromEntries(chat.participants.map((p) => [p.id, { displayName: p.displayName, included: !p.isSystem, isSystem: Boolean(p.isSystem) }])),
  );
  const people = [...chat.participants].sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0));
  const humans = people.filter((p) => !edits[p.id].isSystem && !edits[p.id].mergeInto);
  const [title, setTitle] = useState(chat.title || `${humans.slice(0, 3).map((p) => edits[p.id].displayName.split(" ")[0]).join(", ")}${humans.length > 3 ? " & co." : ""}`);
  const nameOf = (id: string) => edits[id]?.displayName ?? id;
  const preview = chat.messages.length > 40 ? [...chat.messages.slice(0, 25), null, ...chat.messages.slice(-10)] : chat.messages;
  const caps = chat.capabilities;
  const set = (id: string, patch: Partial<PersonEdit>) => setEdits((e) => ({ ...e, [id]: { ...e[id], ...patch } }));

  return (
    <div className="mt-10 rise">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-6">
        <div>
          <Label>Evidence received{fileName ? ` · ${fileName}` : ""}</Label>
          <div className="mt-2 font-display text-4xl">
            {fmtInt(chat.messages.length)} messages · {humans.length} people
          </div>
          <div className="mt-1 text-[14px] text-paper-dim">
            {PLATFORM_NAME[chat.platform]} {chat.range ? `· ${fmtDate(chat.range.start)} → ${fmtDate(chat.range.end)}` : "· no dates"}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["Timestamps", caps.timestamps],
              ["Replies", caps.explicitReplies],
              ["Reactions", caps.reactions],
              ["Mentions", caps.mentions],
              ["Media placeholders", caps.mediaPlaceholders],
            ] as const
          ).map(([n, ok]) => (
            <span key={n} className={cn("border px-2 py-1 font-mono text-[10.5px] uppercase tracking-wider", ok ? "border-cool/50 text-cool" : "border-rule text-paper-ghost line-through")}>
              {n}
            </span>
          ))}
        </div>
      </div>

      {chat.warnings.length > 0 && (
        <ul className="mt-4 flex flex-col gap-1 text-[13px] text-paper-dim">
          {chat.warnings.map((w) => (
            <li key={w.code} className="flex gap-2">
              <IconWarning size={14} className="mt-0.5 shrink-0 text-paper-faint" /> {w.message}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-8 grid gap-10 lg:grid-cols-[1.3fr_1fr]">
        <section>
          <Label>Who&apos;s who</Label>
          <p className="mt-1 text-[13px] text-paper-faint">Rename people, merge duplicates (name changes, numbers), or leave someone out of profiles and roasts.</p>
          <div className="mt-4 divide-y divide-rule border-y border-rule">
            {people.map((p) => {
              const e = edits[p.id];
              return (
                <div key={p.id} className={cn("grid grid-cols-[auto_1fr] items-center gap-3 py-3 sm:grid-cols-[auto_1fr_auto]", (e.mergeInto || e.isSystem) && "opacity-50")}>
                  <Avatar name={e.displayName} colorIndex={p.colorIndex} size={32} />
                  <div className="min-w-0">
                    <input
                      aria-label={`Name for ${p.displayName}`}
                      value={e.displayName}
                      onChange={(ev) => set(p.id, { displayName: ev.target.value })}
                      disabled={Boolean(e.mergeInto)}
                      className="w-full bg-transparent text-[15px] font-medium focus:outline-none"
                    />
                    <div className="font-mono text-[11px] text-paper-faint">
                      {fmtInt(counts.get(p.id) ?? 0)} msgs{p.aliases[0] !== e.displayName ? ` · was “${p.aliases[0]}”` : ""}
                    </div>
                  </div>
                  <div className="col-span-2 flex flex-wrap items-center gap-3 text-[12px] sm:col-span-1">
                    <select
                      aria-label="Merge into"
                      value={e.mergeInto ?? ""}
                      onChange={(ev) => set(p.id, { mergeInto: ev.target.value || undefined })}
                      className="border border-rule-strong bg-ink-1 px-2 py-1 text-paper-dim"
                    >
                      <option value="">Not merged</option>
                      {people
                        .filter((x) => x.id !== p.id && !edits[x.id].mergeInto)
                        .map((x) => (
                          <option key={x.id} value={x.id}>
                            Same as {nameOf(x.id)}
                          </option>
                        ))}
                    </select>
                    <label className="flex items-center gap-1.5 text-paper-dim">
                      <input type="checkbox" checked={e.included && !e.isSystem} disabled={e.isSystem || Boolean(e.mergeInto)} onChange={(ev) => set(p.id, { included: ev.target.checked })} className="accent-[var(--mark)]" />
                      Analyze
                    </label>
                    <label className="flex items-center gap-1.5 text-paper-faint">
                      <input type="checkbox" checked={e.isSystem} onChange={(ev) => set(p.id, { isSystem: ev.target.checked, included: !ev.target.checked })} className="accent-[var(--heat)]" />
                      Bot
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section>
          <Label>Preview</Label>
          <div className="mt-4 max-h-[460px] overflow-y-auto border border-rule bg-ink-1 p-4">
            {preview.map((m, i) =>
              m == null ? (
                <div key={`gap${i}`} className="py-2 text-center font-mono text-[11px] text-paper-ghost">
                  · · · {fmtInt(chat.messages.length - 35)} more · · ·
                </div>
              ) : (
                <MessageLine key={m.id} author={nameOf(m.authorId)} colorIndex={chat.participants.find((p) => p.id === m.authorId)?.colorIndex ?? 0} time={m.ts ? `${fmtDate(m.ts, { month: "short", day: "numeric" })} ${fmtTime(m.ts)}` : undefined}>
                  {m.kind === "text" || m.kind === "link" ? m.text : <span className="font-mono text-[12px] text-paper-faint">[{m.kind}]</span>}
                </MessageLine>
              ),
            )}
          </div>
        </section>
      </div>

      <div className="mt-10 flex flex-col gap-4 border-t border-rule pt-6 sm:flex-row sm:items-end">
        <label className="flex-1">
          <Label>Case name</Label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 block w-full border-b border-rule-strong bg-transparent py-2 font-display text-2xl focus:border-mark focus:outline-none" />
        </label>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={onCancel}>
            <IconClose size={16} /> Start over
          </Button>
          <Button size="lg" disabled={humans.length < 1 || !title.trim()} onClick={() => onConfirm(applyMapping(chat, edits), title.trim())}>
            Open the case <IconArrowRight size={18} />
          </Button>
        </div>
      </div>
      {error && <p className="mt-3 text-[14px] text-heat">{error}</p>}
    </div>
  );
}
