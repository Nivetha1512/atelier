"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useState } from "react";
import {
  addColorToPalette,
  addPalette,
  db,
  ensureSeeded,
  removeColorFromPalette,
  resetCotmanFactory,
  updateColor,
} from "@/lib/db/schema";
import { COTMAN_PALETTE_ID } from "@/lib/palettes/cotman-travel-tin-12";
import type {
  Staining,
  StoredColor,
  StoredPalette,
  Temperature,
  Transparency,
} from "@/lib/types";

const FAMILIES = ["PY", "PR", "PB", "PG", "PV", "PBr", "PBk", "PW"];

export function LibraryView() {
  const [ready, setReady] = useState(false);
  const [openId, setOpenId] = useState<string | null>(COTMAN_PALETTE_ID);
  const [showPaletteForm, setShowPaletteForm] = useState(false);
  const [showColorForm, setShowColorForm] = useState(false);
  const [editing, setEditing] = useState<StoredColor | null>(null);

  useEffect(() => {
    void ensureSeeded().then(() => setReady(true));
  }, []);

  const palettes = useLiveQuery(() => db.palettes.toArray(), [ready]) ?? [];
  const colors = useLiveQuery(() => db.colors.toArray(), [ready]) ?? [];
  const colorMap = new Map(colors.map((c) => [c.id, c]));
  const open = palettes.find((p) => p.id === openId) ?? palettes[0];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl italic">Color Library</h1>
          <p className="text-sm text-ink-muted">
            Lives on this phone. The travel tin can take extra pans.
          </p>
        </div>
        <button
          type="button"
          className="rounded-2xl bg-ultramarine px-3 text-sm font-semibold text-card"
          onClick={() => setShowPaletteForm((v) => !v)}
        >
          + Add Palette
        </button>
      </div>

      {showPaletteForm ? (
        <PaletteForm
          onCancel={() => setShowPaletteForm(false)}
          onSave={async (name, brand) => {
            const id = await addPalette(name, brand);
            setOpenId(id);
            setShowPaletteForm(false);
          }}
        />
      ) : null}

      <ul className="flex flex-col gap-2">
        {palettes.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => setOpenId(p.id)}
              className={`w-full rounded-2xl border px-3 py-3 text-left ${
                open?.id === p.id
                  ? "border-sienna bg-card"
                  : "border-rule bg-card/70"
              }`}
            >
              <p className="font-semibold">{p.name}</p>
              <p className="text-xs text-ink-muted">
                {p.brand} · {p.colorIds.length} pans
                {p.extraSlots
                  ? ` · room for ${p.extraSlots} extra`
                  : ""}
              </p>
            </button>
          </li>
        ))}
      </ul>

      {open ? (
        <PaletteDetail
          palette={open}
          colors={open.colorIds
            .map((id) => colorMap.get(id))
            .filter((c): c is StoredColor => Boolean(c))}
          onAdd={() => {
            setEditing(null);
            setShowColorForm(true);
          }}
          onEdit={(c) => {
            setEditing(c);
            setShowColorForm(true);
          }}
          onRemove={(id) => void removeColorFromPalette(open.id, id)}
          onReset={
            open.id === COTMAN_PALETTE_ID
              ? () => void resetCotmanFactory()
              : undefined
          }
        />
      ) : null}

      {showColorForm && open ? (
        <ColorForm
          initial={editing}
          onCancel={() => {
            setShowColorForm(false);
            setEditing(null);
          }}
          onSave={async (color) => {
            if (editing) {
              await updateColor({ ...editing, ...color });
            } else {
              await addColorToPalette(open.id, color);
            }
            setShowColorForm(false);
            setEditing(null);
          }}
        />
      ) : null}

      <p className="pb-4 text-center text-[11px] leading-relaxed text-ink-muted">
        Pigment mixing by Mixbox / Secret Weapons.
        <br />
        Mixbox is CC BY-NC 4.0 — personal / non-commercial studio use.
      </p>
    </div>
  );
}

function PaletteDetail({
  palette,
  colors,
  onAdd,
  onEdit,
  onRemove,
  onReset,
}: {
  palette: StoredPalette;
  colors: StoredColor[];
  onAdd: () => void;
  onEdit: (c: StoredColor) => void;
  onRemove: (id: string) => void;
  onReset?: () => void;
}) {
  return (
    <section className="rounded-2xl border border-rule bg-card p-3">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-display text-xl italic">{palette.name}</h2>
        <button
          type="button"
          className="rounded-2xl bg-sienna px-3 text-sm font-semibold text-card"
          onClick={onAdd}
        >
          + Add Color
        </button>
      </div>
      {onReset ? (
        <button
          type="button"
          className="mb-3 w-full rounded-2xl border border-rule px-3 text-sm"
          onClick={onReset}
        >
          Reset to factory 12
        </button>
      ) : null}
      <ul className="flex flex-col gap-2">
        {colors.map((c) => (
          <li
            key={c.id}
            className="flex items-center gap-3 rounded-xl border border-rule/70 p-2"
          >
            <span
              className="h-11 w-11 shrink-0 rounded-lg border border-rule"
              style={{ background: c.hex }}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{c.name}</p>
              <p className="pigment text-xs text-ink-muted">
                {c.pigmentCodes.join(" · ") || "no code"}
                {c.granulating ? " · granulating" : ""}
                {c.mixboxApproximate ? " · approx." : ""}
              </p>
            </div>
            <button
              type="button"
              className="text-sm text-ultramarine"
              onClick={() => onEdit(c)}
            >
              Edit
            </button>
            <button
              type="button"
              className="text-sm text-sienna"
              onClick={() => onRemove(c.id)}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PaletteForm({
  onSave,
  onCancel,
}: {
  onSave: (name: string, brand: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  return (
    <form
      className="flex flex-col gap-2 rounded-2xl border border-rule bg-card p-3"
      onSubmit={(e) => {
        e.preventDefault();
        void onSave(name, brand);
      }}
    >
      <input
        className="rounded-xl border border-rule bg-paper px-3"
        placeholder="Palette name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
      />
      <input
        className="rounded-xl border border-rule bg-paper px-3"
        placeholder="Brand"
        value={brand}
        onChange={(e) => setBrand(e.target.value)}
      />
      <div className="flex gap-2">
        <button className="flex-1 rounded-xl bg-ultramarine text-sm font-semibold text-card">
          Save palette
        </button>
        <button
          type="button"
          className="rounded-xl border border-rule px-3 text-sm"
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

function ColorForm({
  initial,
  onSave,
  onCancel,
}: {
  initial: StoredColor | null;
  onSave: (color: Omit<StoredColor, "id">) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [brand, setBrand] = useState(initial?.brand ?? "");
  const [codes, setCodes] = useState<string[]>(initial?.pigmentCodes ?? []);
  const [draft, setDraft] = useState("");
  const [hex, setHex] = useState(initial?.hex ?? "#808080");
  const [transparency, setTransparency] = useState<Transparency>(
    initial?.transparency ?? "transparent",
  );
  const [granulating, setGranulating] = useState(initial?.granulating ?? false);
  const [staining, setStaining] = useState<Staining>(initial?.staining ?? "none");
  const [temperature, setTemperature] = useState<Temperature>(
    initial?.temperature ?? "neutral",
  );

  function commitCode(raw: string) {
    const token = raw.trim().replace(/,$/, "").toUpperCase();
    if (!token) return;
    setCodes((c) => (c.includes(token) ? c : [...c, token]));
    setDraft("");
  }

  return (
    <form
      className="flex flex-col gap-3 rounded-2xl border border-rule bg-card p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (draft.trim()) commitCode(draft);
        void onSave({
          name: name.trim() || "Untitled",
          brand: brand.trim() || "Custom",
          pigmentCodes: codes,
          hex,
          transparency,
          granulating,
          staining,
          temperature,
          mixboxApproximate: initial?.mixboxApproximate ?? true,
          mixboxRgb: initial?.mixboxRgb,
        });
      }}
    >
      <p className="font-display text-lg italic">
        {initial ? "Edit color" : "Add color"}
      </p>
      <input
        className="rounded-xl border border-rule bg-paper px-3"
        placeholder="Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
      />
      <input
        className="rounded-xl border border-rule bg-paper px-3"
        placeholder="Brand"
        value={brand}
        onChange={(e) => setBrand(e.target.value)}
      />
      <div>
        <p className="mb-1 text-xs uppercase tracking-wider text-ink-muted">
          Pigment codes
        </p>
        <div className="mb-2 flex flex-wrap gap-1">
          {FAMILIES.map((f) => (
            <button
              key={f}
              type="button"
              className="chip pigment h-9 min-h-9 rounded-full border border-rule px-3 text-xs"
              onClick={() => setDraft((d) => (d.startsWith(f) ? d : f))}
            >
              {f}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1">
          {codes.map((c) => (
            <button
              key={c}
              type="button"
              className="pigment rounded-full bg-paper-2 px-2 py-1 text-xs"
              onClick={() => setCodes((list) => list.filter((x) => x !== c))}
            >
              {c} ×
            </button>
          ))}
        </div>
        <input
          className="mt-2 w-full rounded-xl border border-rule bg-paper px-3"
          placeholder="PB29, then Enter"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              commitCode(draft);
            }
          }}
          onBlur={() => commitCode(draft)}
        />
      </div>
      <label className="flex items-center gap-3">
        <input
          type="color"
          value={hex}
          onChange={(e) => setHex(e.target.value)}
          className="h-11 w-14 rounded border border-rule"
        />
        <input
          className="flex-1 rounded-xl border border-rule bg-paper px-3"
          value={hex}
          onChange={(e) => setHex(e.target.value)}
        />
      </label>
      <select
        className="rounded-xl border border-rule bg-paper px-3"
        value={transparency}
        onChange={(e) => setTransparency(e.target.value as Transparency)}
      >
        <option value="transparent">Transparent</option>
        <option value="semi-transparent">Semi-transparent</option>
        <option value="opaque">Opaque</option>
      </select>
      <select
        className="rounded-xl border border-rule bg-paper px-3"
        value={staining}
        onChange={(e) => setStaining(e.target.value as Staining)}
      >
        <option value="none">Staining: none</option>
        <option value="low">Staining: low</option>
        <option value="medium">Staining: medium</option>
        <option value="high">Staining: high</option>
      </select>
      <select
        className="rounded-xl border border-rule bg-paper px-3"
        value={temperature}
        onChange={(e) => setTemperature(e.target.value as Temperature)}
      >
        <option value="warm">Warm</option>
        <option value="cool">Cool</option>
        <option value="neutral">Neutral</option>
      </select>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={granulating}
          onChange={(e) => setGranulating(e.target.checked)}
        />
        Granulating
      </label>
      <div className="flex gap-2">
        <button className="flex-1 rounded-xl bg-sienna text-sm font-semibold text-card">
          Save color
        </button>
        <button
          type="button"
          className="rounded-xl border border-rule px-3 text-sm"
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
